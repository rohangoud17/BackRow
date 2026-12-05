/**
 * All live session state, as one pure reducer over server frames.
 *
 * Every screen feeds the same actions in: server messages from the client's
 * `message` event, connection changes from its `state` event, reaction totals
 * from its `reactions` event, and a few local actions (a question was asked, a
 * button was pressed). Nothing here touches the network, so it is tested
 * without React or a socket.
 *
 * Error frames mostly carry no requestId (the client's send helpers don't set
 * one), so they are routed by code. The one exception is the assistant, which
 * always sends a requestId so its RATE_LIMITED can't be confused with Q&A's.
 */
import type {
  AssistantInsightsMessage,
  AssistantOutcome,
  AssistantSource,
  ErrorCode,
  QuestionState,
  Role,
  ServerMessage,
  SessionState,
} from "@backrow/shared";
import type { ConnectionState } from "@backrow/client";

// --- state shapes ---------------------------------------------------------

export interface Question {
  questionId: string;
  text: string;
  displayName?: string;
  upvotes: number;
  state: QuestionState;
  askedAt: number;
}

export interface Poll {
  pollId: string;
  question: string;
  options: string[];
  state: "draft" | "open" | "closed";
}

export interface PollResults {
  counts: number[];
  totalVotes: number;
  final: boolean;
}

export type AskStatus = "sending" | "accepted" | "streaming" | "done" | "failed";

export interface Ask {
  /** Our requestId; the key until the server assigns a queryId. */
  requestId: string;
  queryId?: string;
  question: string;
  status: AskStatus;
  sources: AssistantSource[];
  cached: boolean;
  /** Deltas by seq, so an out-of-order frame lands in the right place. */
  parts: string[];
  outcome?: AssistantOutcome;
  citations: number[];
  /** Set when fewer deltas arrived than assistantDone said were sent. */
  incomplete?: boolean;
  /** Why it failed before any answer: an error code, or "TIMEOUT". */
  failure?: ErrorCode | "TIMEOUT";
}

export type NoticeArea = "qa" | "poll" | "assistant" | "presenter" | "general";

export interface Notice {
  area: NoticeArea;
  code: ErrorCode;
  message: string;
  /** Monotonic, so the same error twice still re-renders. */
  id: number;
}

export interface RoomState {
  connection: ConnectionState;
  joined: boolean;
  /** True after a reconnect re-joined successfully, until the next drop. */
  resynced: boolean;
  /** Internal: a drop happened since the last join. */
  dropped: boolean;
  role?: Role;
  sessionCode?: string;
  sessionState?: SessionState;
  memberCount: number;
  /** A session-level error the screen can't recover from. */
  fatal?: "SESSION_NOT_FOUND" | "SESSION_CLOSED";

  questions: Question[];
  upvoted: string[];
  /**
   * The question list is known. The server sends a full list after each join,
   * but skips it when there are no questions, so an empty session is marked
   * loaded by `questionsSettled` (a timer after joining) instead.
   */
  questionsLoaded: boolean;
  /** Bumped by every full list: a snapshot, which views treat as a new baseline rather than as activity. */
  questionsEpoch: number;

  poll?: Poll;
  results?: PollResults;
  myVote?: number;

  reactionTotals: number[];
  /** Emoji to float up, from the client's capped deltas. */
  bursts: { id: number; index: number }[];

  asks: Ask[];
  /** The session has no course, so the assistant can't be used. */
  assistantUnavailable: boolean;

  insights?: Omit<AssistantInsightsMessage, "type" | "requestId">;

  notice?: Notice;
  seq: number;
}

export const initialRoom = (reactionCount: number): RoomState => ({
  connection: "idle",
  joined: false,
  resynced: false,
  dropped: false,
  memberCount: 0,
  questions: [],
  upvoted: [],
  questionsLoaded: false,
  questionsEpoch: 0,
  reactionTotals: new Array(reactionCount).fill(0),
  bursts: [],
  asks: [],
  assistantUnavailable: false,
  seq: 0,
});

// --- actions --------------------------------------------------------------

export type RoomAction =
  | { type: "server"; message: ServerMessage }
  | { type: "connection"; state: ConnectionState }
  | { type: "reactions"; totals: number[]; deltas: number[] }
  | { type: "asked"; requestId: string; question: string }
  | { type: "askTimedOut"; requestId: string }
  | { type: "upvoted"; questionId: string }
  | { type: "burstDone"; id: number }
  /** No question list arrived soon after joining: the session has no visible questions. */
  | { type: "questionsSettled" }
  | { type: "assistantUnavailable" }
  | { type: "dismissNotice" };

/** How long after joining an absent question list means "no questions". */
export const QUESTIONS_SETTLE_MS = 1500;

/** At most this many floating emoji at once, so a busy room can't flood the DOM. */
export const MAX_BURSTS = 24;

/** Asks kept on screen; older ones scroll off. */
export const MAX_ASKS = 20;

// --- reducer --------------------------------------------------------------

export function roomReducer(state: RoomState, action: RoomAction): RoomState {
  switch (action.type) {
    case "connection":
      return onConnection(state, action.state);

    case "reactions": {
      let seq = state.seq;
      const fresh: { id: number; index: number }[] = [];
      action.deltas.forEach((n, index) => {
        for (let i = 0; i < n; i++) fresh.push({ id: ++seq, index });
      });
      return {
        ...state,
        seq,
        reactionTotals: action.totals,
        bursts: [...state.bursts, ...fresh].slice(-MAX_BURSTS),
      };
    }

    case "burstDone":
      return { ...state, bursts: state.bursts.filter((b) => b.id !== action.id) };

    case "asked":
      return {
        ...state,
        asks: [
          ...state.asks,
          {
            requestId: action.requestId,
            question: action.question,
            status: "sending" as const,
            sources: [],
            cached: false,
            parts: [],
            citations: [],
          },
        ].slice(-MAX_ASKS),
      };

    case "askTimedOut":
      return updateAsk(state, (a) => a.requestId === action.requestId, (a) =>
        a.status === "done" || a.status === "failed" ? a : { ...a, status: "failed", failure: "TIMEOUT" }
      );

    case "upvoted":
      return state.upvoted.includes(action.questionId)
        ? state
        : { ...state, upvoted: [...state.upvoted, action.questionId] };

    case "assistantUnavailable":
      return { ...state, assistantUnavailable: true };

    case "questionsSettled":
      return state.joined && !state.questionsLoaded ? { ...state, questionsLoaded: true } : state;

    case "dismissNotice":
      return { ...state, notice: undefined };

    case "server":
      return onServer(state, action.message);
  }
}

function onConnection(state: RoomState, next: ConnectionState): RoomState {
  if (next === "reconnecting" || next === "closed") {
    // Membership is gone with the socket; the client replays the join.
    return { ...state, connection: next, joined: false, resynced: false, dropped: state.joined || state.dropped };
  }
  return { ...state, connection: next };
}

function onServer(state: RoomState, m: ServerMessage): RoomState {
  switch (m.type) {
    case "joined":
      return {
        ...state,
        joined: true,
        resynced: state.dropped,
        dropped: false,
        role: m.role,
        sessionCode: m.sessionCode,
        sessionState: m.state,
        memberCount: m.memberCount,
        fatal: m.state === "closed" ? "SESSION_CLOSED" : state.fatal,
      };

    case "presence":
      return { ...state, memberCount: m.memberCount };

    case "sessionState":
      return {
        ...state,
        sessionState: m.state,
        // The presenter keeps their console after closing; the audience is done.
        fatal: m.state === "closed" && state.role !== "presenter" ? "SESSION_CLOSED" : state.fatal,
      };

    case "questionList":
      return {
        ...state,
        questions: m.questions,
        upvoted: m.upvoted,
        questionsLoaded: true,
        questionsEpoch: state.questionsEpoch + 1,
      };

    case "question": {
      const q: Question = {
        questionId: m.questionId,
        text: m.text,
        displayName: m.displayName,
        upvotes: m.upvotes,
        state: m.state,
        askedAt: m.askedAt,
      };
      const exists = state.questions.some((x) => x.questionId === q.questionId);
      return {
        ...state,
        questions: exists
          ? state.questions.map((x) => (x.questionId === q.questionId ? q : x))
          : [...state.questions, q],
      };
    }

    case "poll": {
      const isNew = state.poll?.pollId !== m.pollId;
      return {
        ...state,
        poll: { pollId: m.pollId, question: m.question, options: m.options, state: m.state },
        results: isNew ? undefined : state.results,
        myVote: isNew ? undefined : state.myVote,
      };
    }

    case "pollResults": {
      if (state.poll && state.poll.pollId !== m.pollId) return state;
      // Results broadcasts are debounced across invocations and can arrive out
      // of order, with no timestamp. Votes can't be changed or withdrawn, so
      // each count only grows: keep the per-option maximum, so a stale frame
      // can't make a bar shrink, and never let a stale "open" reopen a closed poll.
      const prev = state.results;
      const counts = prev ? m.counts.map((n, i) => Math.max(n, prev.counts[i] ?? 0)) : m.counts;
      const closed = state.poll?.state === "closed" || prev?.final;
      return {
        ...state,
        results: { counts, totalVotes: counts.reduce((a, b) => a + b, 0), final: Boolean(prev?.final || m.final) },
        poll: state.poll ? { ...state.poll, state: closed ? "closed" : m.state } : state.poll,
      };
    }

    case "voteAccepted":
      return state.poll?.pollId === m.pollId ? { ...state, myVote: m.optionIndex } : state;

    case "assistantAccepted":
      return updateAsk(state, (a) => a.requestId === m.requestId, (a) => ({
        ...a,
        queryId: m.queryId,
        status: a.status === "sending" ? "accepted" : a.status,
      }));

    case "assistantStart":
      return updateAsk(state, (a) => a.queryId === m.queryId, (a) => ({
        ...a,
        status: "streaming",
        sources: m.sources,
        cached: m.cached,
      }));

    case "assistantDelta":
      return updateAsk(state, (a) => a.queryId === m.queryId, (a) => {
        const parts = [...a.parts];
        parts[m.seq] = m.text;
        return { ...a, status: a.status === "done" ? a.status : "streaming", parts };
      });

    case "assistantDone":
      return updateAsk(state, (a) => a.queryId === m.queryId, (a) => {
        const received = a.parts.filter((p) => p !== undefined).length;
        return {
          ...a,
          status: "done",
          outcome: m.outcome,
          citations: m.citations,
          incomplete: received < m.seq,
        };
      });

    case "assistantInsights":
      return {
        ...state,
        insights: {
          sessionCode: m.sessionCode,
          asked: m.asked,
          answered: m.answered,
          notFound: m.notFound,
          failed: m.failed,
          inProgress: m.inProgress,
          topics: m.topics,
        },
      };

    case "error":
      return onError(state, m.code, m.message, m.requestId);

    default:
      // pong, message (Phase 1 broadcast) and reactions (handled via the
      // client's reactions event) need nothing here.
      return state;
  }
}

function onError(
  state: RoomState,
  code: ErrorCode,
  message: string,
  requestId: string | undefined
): RoomState {
  // An assistant ask is identified by its requestId.
  const ask = requestId ? state.asks.find((a) => a.requestId === requestId) : undefined;
  if (ask) {
    const next = updateAsk(state, (a) => a.requestId === requestId, (a) => ({
      ...a,
      status: "failed",
      failure: code,
    }));
    return code === "ASSISTANT_UNAVAILABLE" ? { ...next, assistantUnavailable: true } : next;
  }

  switch (code) {
    case "NOT_JOINED":
      // The client already replays the join; nothing to show.
      return state;
    case "SESSION_NOT_FOUND":
    case "SESSION_CLOSED":
      return { ...state, fatal: code };
    case "ASSISTANT_UNAVAILABLE":
      return { ...state, assistantUnavailable: true, ...notice(state, "assistant", code, message) };
    case "RATE_LIMITED":
    case "ALREADY_UPVOTED":
    case "QUESTION_NOT_FOUND":
      return { ...state, ...notice(state, "qa", code, message) };
    case "ALREADY_VOTED":
    case "POLL_NOT_OPEN":
    case "POLL_NOT_FOUND":
      return { ...state, ...notice(state, "poll", code, message) };
    case "FORBIDDEN":
    case "INVALID_TRANSITION":
      return { ...state, ...notice(state, "presenter", code, message) };
    default:
      return { ...state, ...notice(state, "general", code, message) };
  }
}

function notice(state: RoomState, area: NoticeArea, code: ErrorCode, message: string) {
  const seq = state.seq + 1;
  return { seq, notice: { area, code, message, id: seq } };
}

function updateAsk(
  state: RoomState,
  match: (a: Ask) => boolean,
  change: (a: Ask) => Ask
): RoomState {
  let hit = false;
  const asks = state.asks.map((a) => {
    if (hit || !match(a)) return a;
    hit = true;
    return change(a);
  });
  return hit ? { ...state, asks } : state;
}

// --- selectors ------------------------------------------------------------

/** The answer text so far, in seq order. */
export const askText = (a: Ask): string => a.parts.filter((p) => p !== undefined).join("");

/** What the connection pill shows. */
export function connectionLabel(s: Pick<RoomState, "connection" | "joined" | "resynced">): {
  tone: "ok" | "warn" | "bad";
  text: string;
} {
  if (s.connection === "open" && s.joined) {
    return { tone: "ok", text: s.resynced ? "Resynced" : "Connected" };
  }
  if (s.connection === "open") return { tone: "warn", text: "Joining…" };
  if (s.connection === "reconnecting") return { tone: "warn", text: "Reconnecting…" };
  if (s.connection === "closed") return { tone: "bad", text: "Disconnected" };
  return { tone: "warn", text: "Connecting…" };
}

/** Whether a new assistant question may be sent right now. */
export const askInFlight = (s: RoomState): boolean =>
  s.asks.some((a) => a.status === "sending" || a.status === "accepted" || a.status === "streaming");
