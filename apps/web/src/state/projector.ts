/**
 * The projector view (`/present/screen`), as pure logic: the handshake with
 * the console tab, Questions / Poll / Auto, which questions make the screen,
 * FLIP offsets for re-sorting, and the cap on rising bubbles.
 *
 * The projector joins as an audience connection and never sends anything.
 * The handshake carries only the session code, which is public (it's printed
 * huge on the screen). Presenter secrets never cross the channel.
 */
import { sortQuestions, visibleToAudience } from "@backrow/shared";
import type { Question } from "./room";

export * from "./projectorHandshake";

// --- Questions / Poll / Auto ------------------------------------------------

/** Auto alternates the two views this often. */
export const AUTO_MS = 8000;

export type ProjectorMode = "qa" | "poll";

export interface ModeState {
  mode: ProjectorMode;
  auto: boolean;
  /** The pointer is over the view: Auto holds still so nobody loses their place. */
  paused: boolean;
}

export const initialMode: ModeState = { mode: "qa", auto: false, paused: false };

export type ModeAction =
  | { type: "pick"; mode: ProjectorMode }
  | { type: "auto"; on: boolean }
  | { type: "hover"; over: boolean }
  /** AUTO_MS passed. `hasPoll`: with no poll, Auto stays on Questions rather than show an empty view. */
  | { type: "tick"; hasPoll: boolean };

export function modeReducer(s: ModeState, a: ModeAction): ModeState {
  switch (a.type) {
    case "pick":
      // Any manual pick turns Auto off, as in the design.
      return { ...s, mode: a.mode, auto: false };
    case "auto":
      return { ...s, auto: a.on };
    case "hover":
      return s.paused === a.over ? s : { ...s, paused: a.over };
    case "tick": {
      if (!s.auto || s.paused) return s;
      const mode = s.mode === "qa" && a.hasPoll ? "poll" : "qa";
      return mode === s.mode ? s : { ...s, mode };
    }
  }
}

// --- questions --------------------------------------------------------------

/** Questions on the screen at once. */
export const TOP_QUESTIONS = 4;

/**
 * The open questions with the most votes. Hidden ones never reach an
 * audience connection; answered ones leave the screen, since the presenter
 * has dealt with them.
 */
export function topQuestions(questions: readonly Question[], n = TOP_QUESTIONS): Question[] {
  return sortQuestions(visibleToAudience([...questions]).filter((q) => q.state === "open")).slice(0, n);
}

/**
 * FLIP: how far each row must be shifted back to where it was drawn last
 * frame, so it can then glide to its new place. Rows that are new, or
 * haven't moved, get nothing.
 */
export function flipOffsets(
  before: ReadonlyMap<string, number>,
  after: ReadonlyMap<string, number>
): Map<string, number> {
  const out = new Map<string, number>();
  for (const [id, top] of after) {
    const was = before.get(id);
    if (was !== undefined && Math.abs(was - top) >= 1) out.set(id, was - top);
  }
  return out;
}

// --- reactions --------------------------------------------------------------

/** Rising bubbles on screen at once. Bursts past this are dropped, oldest first. */
export const MAX_BUBBLES = 12;

export const capBubbles = <T>(bursts: readonly T[], max = MAX_BUBBLES): readonly T[] =>
  bursts.length > max ? bursts.slice(-max) : bursts;

/** Where a bubble rises, 0–100 % across its lane: spread by reaction, jittered by id. */
export const bubbleLeft = (index: number, id: number): number => ((index * 37 + id * 53) % 90) + 5;

// --- text -------------------------------------------------------------------

export function pollStatus(state: "draft" | "open" | "closed", total: number): string {
  const votes = `${total} ${total === 1 ? "vote" : "votes"}`;
  return state === "open" ? `${votes} · poll open · updating live` : `${votes} · poll closed · final results`;
}

/** Everyone connected: students, plus the presenter's and this screen's connections (gap 3). */
export const connectedText = (n: number): string => `${n} connected`;

/** A host for the "Join at" line: no scheme, no trailing slash. */
export const joinHost = (origin: string): string => origin.replace(/^https?:\/\//, "").replace(/\/+$/, "");
