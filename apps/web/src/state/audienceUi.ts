/**
 * The audience screen's own UI state: which tab is open, how questions are
 * sorted, and what's new since you last looked (the tab badges). Plus the
 * pure view helpers the audience components render from.
 *
 * Nothing here comes from the network directly: the screen feeds in what the
 * room reducer already holds, via `sync`.
 */
import { REACTION_COUNT } from "@backrow/client";
import { sortQuestions } from "@backrow/shared";
import type { Poll, PollResults, Question } from "./room";

export type Tab = "qa" | "poll" | "ai";
export type Sort = "top" | "new";

export const TABS: readonly { id: Tab; label: string }[] = [
  { id: "qa", label: "Questions" },
  { id: "poll", label: "Poll" },
  { id: "ai", label: "Ask AI" },
];

export interface AudienceUi {
  tab: Tab;
  sort: Sort;
  /** Visible question ids at the last sync. */
  known: string[];
  /** Ids seen with the Questions tab open. Undefined until the first full list. */
  seen?: string[];
  /** The open poll at the last sync. */
  openPoll?: string;
  /** The open poll last seen with the Poll tab open. */
  seenPoll?: string;
}

export type AudienceUiAction =
  | { type: "tab"; tab: Tab }
  | { type: "sort"; sort: Sort }
  /** Feed the room's current visible questions and open poll. Only once the full list has loaded. */
  | { type: "sync"; questionIds: string[]; openPoll?: string };

export const initialAudienceUi: AudienceUi = { tab: "qa", sort: "top", known: [] };

export function audienceUiReducer(s: AudienceUi, a: AudienceUiAction): AudienceUi {
  switch (a.type) {
    case "tab":
      return look({ ...s, tab: a.tab });
    case "sort":
      return { ...s, sort: a.sort };
    case "sync":
      return look({ ...s, known: a.questionIds, openPoll: a.openPoll, seen: s.seen ?? a.questionIds });
  }
}

/** Whatever is on the open tab counts as seen. */
function look(s: AudienceUi): AudienceUi {
  if (s.tab === "qa" && s.seen) return { ...s, seen: s.known };
  if (s.tab === "poll") return { ...s, seenPoll: s.openPoll };
  return s;
}

export function unseenQuestions(s: AudienceUi): number {
  if (!s.seen || s.tab === "qa") return 0;
  const seen = new Set(s.seen);
  return s.known.filter((id) => !seen.has(id)).length;
}

export const pollIsNew = (s: AudienceUi): boolean =>
  s.tab !== "poll" && s.openPoll !== undefined && s.openPoll !== s.seenPoll;

/** Badge text per tab, or undefined for none. */
export function tabBadge(s: AudienceUi, tab: Tab): { text: string; label: string } | undefined {
  if (tab === "qa") {
    const n = unseenQuestions(s);
    if (!n) return undefined;
    return { text: n > 99 ? "99+" : String(n), label: `${n} new` };
  }
  if (tab === "poll" && pollIsNew(s)) return { text: "New", label: "new poll" };
  return undefined;
}

// --- questions ------------------------------------------------------------

export function sortForAudience(questions: readonly Question[], sort: Sort): Question[] {
  return sort === "top" ? sortQuestions([...questions]) : [...questions].sort((a, b) => b.askedAt - a.askedAt);
}

export function questionAge(askedAt: number, now: number): string {
  const s = Math.max(0, Math.floor((now - askedAt) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

// --- poll -----------------------------------------------------------------

export interface PollOptionView {
  label: string;
  count: number;
  pct: number;
  mine: boolean;
}

export interface PollView {
  question: string;
  status: "open" | "closed";
  canVote: boolean;
  showResults: boolean;
  total: number;
  options: PollOptionView[];
  note: string;
}

/**
 * What the audience's poll card shows. Drafts are the presenter's business,
 * so a draft is "no poll". Results stay hidden until you've voted or the poll
 * has closed, so the early count doesn't sway anyone. A vote can't be changed
 * (the server answers ALREADY_VOTED).
 */
export function pollView(
  poll: Poll | undefined,
  results: PollResults | undefined,
  myVote: number | undefined,
  joined: boolean
): PollView | undefined {
  if (!poll || poll.state === "draft") return undefined;
  const open = poll.state === "open";
  const voted = myVote !== undefined;
  const total = results?.totalVotes ?? 0;
  const showResults = voted || !open;
  const options = poll.options.map((label, i) => {
    const count = results?.counts[i] ?? 0;
    return { label, count, pct: total ? Math.round((count / total) * 100) : 0, mine: myVote === i };
  });
  const note = !open
    ? voted
      ? "Poll closed. Your vote is in the final count."
      : "Poll closed. These are the final results."
    : voted
      ? "Your vote is in. Results update live as classmates vote."
      : "Tap an answer to vote. Results appear after you vote.";
  return { question: poll.question, status: open ? "open" : "closed", canVote: open && !voted && joined, showResults, total, options, note };
}

// --- reactions --------------------------------------------------------------

/**
 * Where a floating reaction starts, as a percentage of the width: above its
 * own button, nudged a little by its id so a burst of the same reaction
 * fans out instead of stacking.
 */
export function floatLeft(index: number, id: number, count: number = REACTION_COUNT): number {
  const slot = 100 / count;
  const jitter = (((id * 7919) % 7) - 3) * (slot / 12);
  return slot * (index + 0.5) + jitter;
}
