/**
 * View model for the course assistant thread, shared by the audience's Ask AI
 * tab, the audience's desktop side panel and (in session 7) the presenter's
 * panel. Pure: built from the room reducer's `asks`, tested without React.
 *
 * Citations show only what the server sends: a source's document title and
 * page. There is no passage text (plan gap 7), so nothing is quoted.
 */
import { MAX_ASSISTANT_QUESTION, type AssistantSource } from "@backrow/shared";
import { askInFlight, askText, type Ask, type RoomState } from "./room";
import { askFailureText } from "./text";

export type AskPhase = "searching" | "streaming" | "done" | "failed";

export interface CitationView {
  n: number;
  /** Short chip text: "[1] Lecture 04 · p. 3". */
  label: string;
  /** Full document title, shown when the chip is expanded. */
  title: string;
  page?: number;
  /** Spoken name for the chip. */
  aria: string;
}

export type Segment = { kind: "text"; text: string } | { kind: "cite"; n: number };

export interface AskView {
  key: string;
  question: string;
  phase: AskPhase;
  /** The answer so far, split so [n] markers can be styled. */
  segments: Segment[];
  /** What a screen reader hears: whole sentences only while streaming. */
  spoken: string;
  /** not_found / refused: a canned reply, not an answer from the material. */
  tone: "answer" | "notice" | "error";
  citations: CitationView[];
  /** Small print under the answer. */
  notes: string[];
  failure?: string;
}

/** Chip titles longer than this are cut with an ellipsis; the full title shows when expanded. */
export const CHIP_TITLE_MAX = 28;

export function citationView(s: AssistantSource): CitationView {
  const short = s.title.length > CHIP_TITLE_MAX ? `${s.title.slice(0, CHIP_TITLE_MAX - 1).trimEnd()}…` : s.title;
  const page = s.page !== undefined ? ` · p. ${s.page}` : "";
  return {
    n: s.n,
    label: `[${s.n}] ${short}${page}`,
    title: s.title,
    page: s.page,
    aria: `Source ${s.n}: ${s.title}${s.page !== undefined ? `, page ${s.page}` : ""}`,
  };
}

/** Split "text [1] more [2]." into text and citation segments. Only numbers that match a source count. */
export function splitCitations(text: string, sourceNumbers: readonly number[]): Segment[] {
  const out: Segment[] = [];
  const re = /\[(\d{1,2})\]/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const n = Number(m[1]);
    if (!sourceNumbers.includes(n)) continue;
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    out.push({ kind: "cite", n });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

/**
 * The part of a streaming answer a screen reader should hear: up to the last
 * finished sentence. Announcing every delta would read fragments of words.
 */
export function spokenSoFar(text: string, streaming: boolean): string {
  if (!streaming) return text;
  const m = /^[\s\S]*[.!?…](?=\s|$)/.exec(text);
  return m ? m[0] : "";
}

export function askView(a: Ask): AskView {
  const text = askText(a);
  const phase: AskPhase =
    a.status === "failed" ? "failed" : a.status === "done" ? "done" : a.status === "streaming" ? "streaming" : "searching";
  const numbers = a.sources.map((s) => s.n);
  const cited = phase === "done" ? a.sources.filter((s) => a.citations.includes(s.n)) : [];
  const failedEmpty = phase === "done" && a.outcome === "error" && !text;
  const notes: string[] = [];
  if (failedEmpty) notes.push("Something went wrong before an answer started. Try asking again.");
  else if (phase === "done") {
    if (a.outcome === "error") notes.push("The answer was cut short. Try asking again.");
    if (a.incomplete) notes.push("Part of this answer was lost in transit. Ask again for the full text.");
    // The cache matches exact and very similar questions; it doesn't say which.
    if (a.cached && a.outcome === "answered") notes.push("Served from a saved answer to the same or a very similar question.");
  }
  const tone: AskView["tone"] =
    phase === "failed" || failedEmpty ? "error" : a.outcome === "not_found" || a.outcome === "refused" ? "notice" : "answer";
  return {
    key: a.requestId,
    question: a.question,
    phase,
    segments: phase === "failed" ? [] : splitCitations(text, numbers),
    spoken: phase === "failed" ? askFailureText(a) : spokenSoFar(text, phase === "streaming"),
    tone,
    citations: cited.map(citationView),
    notes,
    failure: phase === "failed" ? askFailureText(a) : undefined,
  };
}

export type ComposerBlock = "unavailable" | "connecting" | "busy" | undefined;

/** Why asking is blocked right now, if it is. Empty text just disables the button. */
export function composerBlock(state: RoomState, available: boolean): ComposerBlock {
  if (!available || state.assistantUnavailable) return "unavailable";
  if (!state.joined) return "connecting";
  if (askInFlight(state)) return "busy";
  return undefined;
}

export const COMPOSER_HINT: Record<Exclude<ComposerBlock, undefined>, string> = {
  unavailable: "This session has no course material attached.",
  connecting: "Connecting to the session…",
  busy: "Wait for this answer to finish before asking another.",
};

export const canAsk = (state: RoomState, available: boolean, text: string): boolean =>
  composerBlock(state, available) === undefined && text.trim().length > 0 && text.length <= MAX_ASSISTANT_QUESTION;

/**
 * Starter prompts for an audience member. The audience gets no data to
 * suggest from (topics are presenter-only, plan gap 9), so these are generic
 * and work for any course; they never claim to be what the class is asking.
 */
export const STARTER_PROMPTS: readonly string[] = [
  "What are the main ideas covered so far?",
  "Which terms should I know for the exam?",
  "Can you give me an example from the material?",
];

/** Answers that finished (or failed) — for the Ask AI tab's "new answer" badge. */
export const finishedAsks = (asks: readonly Ask[]): number =>
  asks.filter((a) => a.status === "done" || a.status === "failed").length;
