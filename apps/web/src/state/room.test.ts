import type { ServerMessage } from "@backrow/shared";
import {
  roomReducer,
  initialRoom,
  askText,
  askInFlight,
  connectionLabel,
  MAX_BURSTS,
  type RoomAction,
  type RoomState,
} from "./room";
import { askFailureText, httpErrorText, ERROR_TEXT } from "./text";

const server = (message: ServerMessage): RoomAction => ({ type: "server", message });
const run = (actions: RoomAction[], from: RoomState = initialRoom(6)) => actions.reduce(roomReducer, from);

const joined = (over: Partial<Extract<ServerMessage, { type: "joined" }>> = {}): RoomAction =>
  server({ type: "joined", sessionCode: "ACDEFG", state: "active", role: "audience", memberCount: 3, ...over });

describe("connection", () => {
  test("connecting -> open -> joined reads as connected", () => {
    const s = run([{ type: "connection", state: "connecting" }, { type: "connection", state: "open" }, joined()]);
    expect(s).toMatchObject({ joined: true, resynced: false, memberCount: 3, role: "audience", sessionState: "active" });
    expect(connectionLabel(s)).toEqual({ tone: "ok", text: "Connected" });
  });

  test("a drop clears membership, and the rejoin reads as resynced", () => {
    let s = run([{ type: "connection", state: "open" }, joined()]);
    s = roomReducer(s, { type: "connection", state: "reconnecting" });
    expect(s.joined).toBe(false);
    expect(connectionLabel(s)).toEqual({ tone: "warn", text: "Reconnecting…" });
    s = run([{ type: "connection", state: "open" }], s);
    expect(connectionLabel(s).text).toBe("Joining…");
    s = run([joined({ memberCount: 5 })], s);
    expect(s).toMatchObject({ joined: true, resynced: true, memberCount: 5 });
    expect(connectionLabel(s)).toEqual({ tone: "ok", text: "Resynced" });
  });

  test("presence updates the member count", () => {
    const s = run([joined(), server({ type: "presence", sessionCode: "ACDEFG", memberCount: 9 })]);
    expect(s.memberCount).toBe(9);
  });

  test("unknown or closed sessions are fatal for the audience", () => {
    expect(run([server({ type: "error", code: "SESSION_NOT_FOUND", message: "x" })]).fatal).toBe("SESSION_NOT_FOUND");
    expect(run([joined({ state: "closed" })]).fatal).toBe("SESSION_CLOSED");
    expect(run([joined(), server({ type: "sessionState", sessionCode: "ACDEFG", state: "closed" })]).fatal).toBe(
      "SESSION_CLOSED"
    );
  });

  test("the presenter keeps the console when they close the session", () => {
    const s = run([joined({ role: "presenter" }), server({ type: "sessionState", sessionCode: "ACDEFG", state: "closed" })]);
    expect(s.fatal).toBeUndefined();
    expect(s.sessionState).toBe("closed");
  });

  test("NOT_JOINED is silent: the client resyncs on its own", () => {
    const s = run([server({ type: "error", code: "NOT_JOINED", message: "join first" })]);
    expect(s.notice).toBeUndefined();
  });
});

describe("Q&A", () => {
  const q = (id: string, over: Record<string, unknown> = {}) => ({
    questionId: id,
    text: `question ${id}`,
    upvotes: 0,
    state: "open" as const,
    askedAt: 1,
    ...over,
  });

  test("the snapshot replaces the list and the upvoted set", () => {
    const s = run([server({ type: "questionList", questions: [q("a"), q("b")], upvoted: ["a"] })]);
    expect(s.questions.map((x) => x.questionId)).toEqual(["a", "b"]);
    expect(s.upvoted).toEqual(["a"]);
  });

  test("questionsLoaded is set only by the full list", () => {
    expect(run([server({ type: "question", ...q("a") })]).questionsLoaded).toBe(false);
    expect(run([server({ type: "questionList", questions: [], upvoted: [] })]).questionsLoaded).toBe(true);
  });

  test("each full list bumps the snapshot epoch", () => {
    const list = server({ type: "questionList", questions: [q("a")], upvoted: [] });
    expect(run([list]).questionsEpoch).toBe(1);
    expect(run([list, list]).questionsEpoch).toBe(2);
    expect(run([server({ type: "question", ...q("b") })]).questionsEpoch).toBe(0);
  });

  test("questionsSettled marks an empty session loaded, only once joined", () => {
    const joined = server({ type: "joined", sessionCode: "ACDEFG", state: "active", role: "audience", memberCount: 1 });
    expect(run([{ type: "questionsSettled" }]).questionsLoaded).toBe(false);
    const settled = run([joined, { type: "questionsSettled" }]);
    expect(settled.questionsLoaded).toBe(true);
    expect(settled.questionsEpoch).toBe(0);
  });

  test("a question frame inserts new and replaces existing", () => {
    const s = run([
      server({ type: "question", ...q("a") }),
      server({ type: "question", ...q("b") }),
      server({ type: "question", ...q("a", { upvotes: 4, state: "answered" }) }),
    ]);
    expect(s.questions).toHaveLength(2);
    expect(s.questions[0]).toMatchObject({ questionId: "a", upvotes: 4, state: "answered" });
  });

  test("a local upvote is remembered once", () => {
    const s = run([{ type: "upvoted", questionId: "a" }, { type: "upvoted", questionId: "a" }]);
    expect(s.upvoted).toEqual(["a"]);
  });

  test("Q&A errors become a Q&A notice", () => {
    for (const code of ["RATE_LIMITED", "ALREADY_UPVOTED", "QUESTION_NOT_FOUND"] as const) {
      expect(run([server({ type: "error", code, message: "m" })]).notice).toMatchObject({ area: "qa", code });
    }
  });

  test("each notice gets a new id, so a repeat still shows", () => {
    const e = server({ type: "error", code: "RATE_LIMITED", message: "m" });
    const a = run([e]);
    const b = run([e], a);
    expect(b.notice!.id).not.toBe(a.notice!.id);
    expect(roomReducer(b, { type: "dismissNotice" }).notice).toBeUndefined();
  });
});

describe("polls", () => {
  const poll = (pollId: string, state: "draft" | "open" | "closed" = "open"): RoomAction =>
    server({ type: "poll", pollId, question: "Best sort?", options: ["Merge", "Quick"], state });

  test("vote ack and live results for the current poll", () => {
    const s = run([
      poll("p1"),
      server({ type: "voteAccepted", pollId: "p1", optionIndex: 1 }),
      server({ type: "pollResults", pollId: "p1", counts: [2, 5], totalVotes: 7, state: "open", final: false }),
    ]);
    expect(s.myVote).toBe(1);
    expect(s.results).toEqual({ counts: [2, 5], totalVotes: 7, final: false });
  });

  test("the final tally closes the poll", () => {
    const s = run([
      poll("p1"),
      server({ type: "pollResults", pollId: "p1", counts: [3, 4], totalVotes: 7, state: "closed", final: true }),
    ]);
    expect(s.poll?.state).toBe("closed");
    expect(s.results?.final).toBe(true);
  });

  test("a new poll resets results and my vote", () => {
    const s = run([
      poll("p1"),
      server({ type: "voteAccepted", pollId: "p1", optionIndex: 0 }),
      server({ type: "pollResults", pollId: "p1", counts: [1, 0], totalVotes: 1, state: "open", final: false }),
      poll("p2"),
    ]);
    expect(s.poll?.pollId).toBe("p2");
    expect(s.myVote).toBeUndefined();
    expect(s.results).toBeUndefined();
  });

  test("frames for another poll are ignored", () => {
    const s = run([
      poll("p2"),
      server({ type: "voteAccepted", pollId: "p1", optionIndex: 0 }),
      server({ type: "pollResults", pollId: "p1", counts: [9, 9], totalVotes: 18, state: "open", final: false }),
    ]);
    expect(s.myVote).toBeUndefined();
    expect(s.results).toBeUndefined();
  });

  test("an out-of-order results frame can't shrink a count", () => {
    const s = run([
      poll("p1"),
      server({ type: "pollResults", pollId: "p1", counts: [1, 1], totalVotes: 2, state: "open", final: false }),
      server({ type: "pollResults", pollId: "p1", counts: [0, 1], totalVotes: 1, state: "open", final: false }),
    ]);
    expect(s.results).toEqual({ counts: [1, 1], totalVotes: 2, final: false });
  });

  test("a stale open frame after the final tally doesn't reopen the poll", () => {
    const s = run([
      poll("p1"),
      server({ type: "pollResults", pollId: "p1", counts: [3, 4], totalVotes: 7, state: "closed", final: true }),
      server({ type: "pollResults", pollId: "p1", counts: [3, 3], totalVotes: 6, state: "open", final: false }),
    ]);
    expect(s.poll?.state).toBe("closed");
    expect(s.results).toEqual({ counts: [3, 4], totalVotes: 7, final: true });
  });

  test("the launch of a draft keeps its id and opens it", () => {
    const s = run([poll("p1", "draft"), poll("p1", "open")]);
    expect(s.poll?.state).toBe("open");
  });

  test("poll errors become a poll notice", () => {
    for (const code of ["ALREADY_VOTED", "POLL_NOT_OPEN", "POLL_NOT_FOUND"] as const) {
      expect(run([server({ type: "error", code, message: "m" })]).notice).toMatchObject({ area: "poll", code });
    }
  });
});

describe("reactions", () => {
  test("totals come from the server; deltas become floating bursts", () => {
    const s = run([{ type: "reactions", totals: [3, 1, 0, 0, 0, 0], deltas: [2, 1, 0, 0, 0, 0] }]);
    expect(s.reactionTotals).toEqual([3, 1, 0, 0, 0, 0]);
    expect(s.bursts.map((b) => b.index)).toEqual([0, 0, 1]);
    const after = roomReducer(s, { type: "burstDone", id: s.bursts[0].id });
    expect(after.bursts).toHaveLength(2);
  });

  test("bursts are capped", () => {
    const s = run([{ type: "reactions", totals: [99, 0, 0, 0, 0, 0], deltas: [MAX_BURSTS + 10, 0, 0, 0, 0, 0] }]);
    expect(s.bursts).toHaveLength(MAX_BURSTS);
  });
});

describe("assistant", () => {
  const ask = (requestId = "r1", question = "What is DP?"): RoomAction => ({ type: "asked", requestId, question });
  const accepted = (requestId = "r1", queryId = "q1") => server({ type: "assistantAccepted", queryId, requestId });

  test("accepted -> start -> deltas -> done builds a cited answer", () => {
    const s = run([
      ask(),
      accepted(),
      server({
        type: "assistantStart",
        queryId: "q1",
        cached: false,
        sources: [{ n: 1, docId: "d1", title: "lecture-04", page: 3 }],
      }),
      server({ type: "assistantDelta", queryId: "q1", seq: 0, text: "Dynamic programming " }),
      server({ type: "assistantDelta", queryId: "q1", seq: 1, text: "stores subproblems [1]." }),
      server({ type: "assistantDone", queryId: "q1", seq: 2, outcome: "answered", citations: [1] }),
    ]);
    const a = s.asks[0];
    expect(a).toMatchObject({ status: "done", outcome: "answered", citations: [1], incomplete: false, queryId: "q1" });
    expect(askText(a)).toBe("Dynamic programming stores subproblems [1].");
    expect(askInFlight(s)).toBe(false);
  });

  test("an out-of-order delta lands in its place", () => {
    const s = run([
      ask(),
      accepted(),
      server({ type: "assistantStart", queryId: "q1", cached: true, sources: [] }),
      server({ type: "assistantDelta", queryId: "q1", seq: 1, text: "world" }),
      server({ type: "assistantDelta", queryId: "q1", seq: 0, text: "hello " }),
    ]);
    expect(askText(s.asks[0])).toBe("hello world");
    expect(s.asks[0].cached).toBe(true);
    expect(askInFlight(s)).toBe(true);
  });

  test("a missing delta marks the answer incomplete", () => {
    const s = run([
      ask(),
      accepted(),
      server({ type: "assistantDelta", queryId: "q1", seq: 0, text: "a" }),
      server({ type: "assistantDone", queryId: "q1", seq: 2, outcome: "answered", citations: [] }),
    ]);
    expect(s.asks[0].incomplete).toBe(true);
  });

  test("not found arrives as a normal done with no sources", () => {
    const s = run([
      ask(),
      accepted(),
      server({ type: "assistantStart", queryId: "q1", cached: false, sources: [] }),
      server({ type: "assistantDelta", queryId: "q1", seq: 0, text: "I couldn't find that." }),
      server({ type: "assistantDone", queryId: "q1", seq: 1, outcome: "not_found", citations: [] }),
    ]);
    expect(s.asks[0]).toMatchObject({ outcome: "not_found", sources: [] });
  });

  test("the cooldown error attaches to the ask by requestId, not to Q&A", () => {
    const s = run([ask("r2"), server({ type: "error", code: "RATE_LIMITED", message: "m", requestId: "r2" })]);
    expect(s.asks[0]).toMatchObject({ status: "failed", failure: "RATE_LIMITED" });
    expect(s.notice).toBeUndefined();
    expect(askFailureText(s.asks[0])).toMatch(/10 seconds/);
  });

  test("ASSISTANT_BUSY fails the ask with the daily-limit message", () => {
    const s = run([ask(), server({ type: "error", code: "ASSISTANT_BUSY", message: "m", requestId: "r1" })]);
    expect(askFailureText(s.asks[0])).toBe(ERROR_TEXT.ASSISTANT_BUSY);
  });

  test("ASSISTANT_UNAVAILABLE fails the ask and disables the assistant", () => {
    const s = run([ask(), server({ type: "error", code: "ASSISTANT_UNAVAILABLE", message: "m", requestId: "r1" })]);
    expect(s.asks[0].status).toBe("failed");
    expect(s.assistantUnavailable).toBe(true);
  });

  test("a timeout fails an unanswered ask but never a finished one", () => {
    let s = run([ask("r1"), { type: "askTimedOut", requestId: "r1" }]);
    expect(s.asks[0]).toMatchObject({ status: "failed", failure: "TIMEOUT" });
    s = run([
      ask("r2"),
      accepted("r2", "q2"),
      server({ type: "assistantDone", queryId: "q2", seq: 0, outcome: "error", citations: [] }),
      { type: "askTimedOut", requestId: "r2" },
    ]);
    expect(s.asks[0].status).toBe("done");
  });

  test("frames for an unknown query change nothing", () => {
    const before = run([ask()]);
    const after = roomReducer(before, server({ type: "assistantDelta", queryId: "nope", seq: 0, text: "x" }));
    expect(after).toBe(before);
  });
});

describe("insights and presenter errors", () => {
  test("insights replace the previous snapshot", () => {
    const s = run([
      server({
        type: "assistantInsights",
        sessionCode: "ACDEFG",
        asked: 5,
        answered: 3,
        notFound: 1,
        failed: 1,
        inProgress: 0,
        topics: [{ question: "What is DP?", count: 2 }],
        requestId: "r9",
      }),
    ]);
    expect(s.insights).toMatchObject({ asked: 5, topics: [{ question: "What is DP?", count: 2 }] });
    expect(s.insights).not.toHaveProperty("requestId");
  });

  test("ASSISTANT_UNAVAILABLE without a request id marks the assistant off", () => {
    const s = run([server({ type: "error", code: "ASSISTANT_UNAVAILABLE", message: "m" })]);
    expect(s.assistantUnavailable).toBe(true);
    expect(s.notice?.area).toBe("assistant");
  });

  test("presenter-only errors become a presenter notice; others are general", () => {
    expect(run([server({ type: "error", code: "INVALID_TRANSITION", message: "m" })]).notice?.area).toBe("presenter");
    expect(run([server({ type: "error", code: "FORBIDDEN", message: "m" })]).notice?.area).toBe("presenter");
    expect(run([server({ type: "error", code: "INTERNAL", message: "m" })]).notice?.area).toBe("general");
  });
});

describe("HTTP error text", () => {
  test("known codes map to sentences; others fall back sensibly", () => {
    expect(httpErrorText({ code: "EXPORT_TO_PDF", status: 415 })).toMatch(/Export to PDF/);
    expect(httpErrorText({ code: "INVALID_COURSE_TOKEN", status: 403 })).toMatch(/course token/);
    expect(httpErrorText({ status: 502, message: "Bad gateway" })).toBe(ERROR_TEXT.INTERNAL);
    expect(httpErrorText(new TypeError("Failed to fetch"))).toMatch(/Couldn't reach/);
    expect(httpErrorText({ status: 400, message: "name: required" })).toBe("name: required");
  });
});
