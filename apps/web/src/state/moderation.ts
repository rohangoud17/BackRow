/**
 * The presenter's live console: question moderation, the NEW tag, and the
 * poll card. Pure, from room state.
 */
import { sortQuestions } from "@backrow/shared";
import type { Poll, PollResults, Question } from "./room";

/** A question that arrived live keeps its NEW tag this long. */
export const NEW_TAG_MS = 60_000;

/**
 * When each question was first seen. 0 means it came in a full list (a
 * snapshot: the console opening, or a reconnect), which never counts as new,
 * the same baseline rule as the audience (gap 15).
 */
export interface Arrivals {
  epoch: number;
  seen: Readonly<Record<string, number>>;
}

export const noArrivals: Arrivals = { epoch: -1, seen: {} };

export function trackArrivals(a: Arrivals, questions: readonly Question[], epoch: number, now: number): Arrivals {
  const snapshot = epoch !== a.epoch;
  let seen: Record<string, number> | undefined;
  for (const q of questions) {
    if (q.questionId in a.seen) continue;
    seen ??= { ...a.seen };
    seen[q.questionId] = snapshot ? 0 : now;
  }
  if (!seen && !snapshot) return a;
  return { epoch, seen: seen ?? a.seen };
}

export const isNew = (a: Arrivals, id: string, now: number): boolean => {
  const t = a.seen[id];
  return t !== undefined && t > 0 && now - t < NEW_TAG_MS;
};

/** Open first, then answered, then hidden (dimmed); by votes within each. */
export const moderationOrder = (questions: readonly Question[]): Question[] => sortQuestions([...questions]);

export function questionsSummary(questions: readonly Question[]): string {
  const hidden = questions.filter((q) => q.state === "hidden").length;
  const shown = questions.length - hidden;
  const base = `${shown} ${shown === 1 ? "question" : "questions"} · by votes`;
  return hidden ? `${base} · ${hidden} hidden` : base;
}

export type ModAction = "answer" | "hide" | "restore";

/**
 * The two buttons on a question. "Answered" toggles back with restore (the
 * backend has no "unanswer"), and Hide toggles back with restore too.
 */
export function questionActions(q: Question): {
  answer: { label: string; pressed: boolean; action: ModAction; disabled: boolean };
  hide: { label: string; action: ModAction };
} {
  const answered = q.state === "answered";
  const hidden = q.state === "hidden";
  return {
    answer: { label: answered ? "Answered" : "Mark answered", pressed: answered, action: answered ? "restore" : "answer", disabled: hidden },
    hide: { label: hidden ? "Restore" : "Hide", action: hidden ? "restore" : "hide" },
  };
}

export const MOD_TOAST: Record<string, string> = {
  answer: "Marked answered. Students see it on their phones",
  hide: "Question hidden from students",
  restoreHidden: "Question restored",
  restoreAnswered: "No longer marked answered",
};

export function modToast(q: Question, action: ModAction): string {
  if (action !== "restore") return MOD_TOAST[action];
  return q.state === "hidden" ? MOD_TOAST.restoreHidden : MOD_TOAST.restoreAnswered;
}

// --- poll -------------------------------------------------------------------

export interface PollOptionView {
  label: string;
  count: number;
  /** Share of all votes, 0–100, rounded. */
  pct: number;
  leading: boolean;
}

export interface PresenterPollView {
  status: "draft" | "open" | "closed";
  tag: string;
  question: string;
  total: number;
  /** Bars and counts: not for a draft, which has no votes yet. */
  showBars: boolean;
  options: PollOptionView[];
  next: { label: string; kind: "launch" | "close" | "new" };
}

export function presenterPollView(poll: Poll | undefined, results: PollResults | undefined): PresenterPollView | undefined {
  if (!poll) return undefined;
  const counts = poll.options.map((_, i) => results?.counts[i] ?? 0);
  const total = poll.state === "draft" ? 0 : (results?.totalVotes ?? 0);
  const max = Math.max(0, ...counts);
  return {
    status: poll.state,
    tag: poll.state.toUpperCase(),
    question: poll.question,
    total,
    showBars: poll.state !== "draft",
    options: poll.options.map((label, i) => ({
      label,
      count: counts[i],
      pct: total ? Math.round((counts[i] / total) * 100) : 0,
      leading: poll.state !== "draft" && max > 0 && counts[i] === max,
    })),
    next:
      poll.state === "draft"
        ? { label: "Launch poll", kind: "launch" }
        : poll.state === "open"
          ? { label: "Close poll", kind: "close" }
          : { label: "New poll", kind: "new" },
  };
}

/** Why the draft can't be created yet, or undefined if it can. */
export function draftProblem(question: string, options: readonly string[], min: number): string | undefined {
  if (!question.trim()) return "Add a question.";
  const filled = options.filter((o) => o.trim());
  if (filled.length < min) return `Add at least ${min} options.`;
  const lower = filled.map((o) => o.trim().toLowerCase());
  if (new Set(lower).size !== lower.length) return "Two options are the same.";
  return undefined;
}

/** The state the server sends back once a moderation action has gone through. */
export const expectedState = (action: ModAction): Question["state"] =>
  action === "answer" ? "answered" : action === "hide" ? "hidden" : "open";

/** Toasts for transitions the server confirmed, never for a mere send. */
export function sessionToast(prev: string | undefined, next: string | undefined): string | undefined {
  if (!prev || prev === next) return undefined;
  if (next === "active") return "Session started. Students can take part now";
  if (next === "closed") return "Session ended for all students";
  return undefined;
}

/**
 * `prev` is undefined before the console has seen the room (so a reload's
 * snapshot never toasts) and null when it has seen that there's no poll.
 */
export function pollToast(
  prev: { pollId: string; state: string } | null | undefined,
  next: { pollId: string; state: string } | undefined
): string | undefined {
  if (prev === undefined || !next) return undefined;
  if (!prev || prev.pollId !== next.pollId) return next.state === "draft" ? "Draft ready. Launch it when you're ready" : undefined;
  if (prev.state === "draft" && next.state === "open") return "Poll launched on every phone";
  if (prev.state === "open" && next.state === "closed") return "Poll closed. Final results shown";
  return undefined;
}
