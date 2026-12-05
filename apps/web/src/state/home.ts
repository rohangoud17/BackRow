/**
 * Home screen logic, kept free of React so it can be unit-tested: cleaning
 * what's typed into the code boxes, the boxes' view model, and what a session
 * lookup means for the join button.
 */
import { CODE_ALPHABET, CODE_LENGTH } from "@backrow/shared";
import { ERROR_TEXT } from "./text";

export interface CleanedCode {
  /** Uppercased, alphabet-only, at most CODE_LENGTH characters. */
  code: string;
  /**
   * True when the input held a letter or digit the code alphabet leaves out
   * (O/0, I/1/L, S/5, B/8, Z/2). Spaces, dashes and punctuation don't count:
   * people paste "K7M-XQP" and expect it to work.
   */
  rejected: boolean;
}

export function cleanCode(raw: string): CleanedCode {
  let code = "";
  let rejected = false;
  for (const ch of raw.toUpperCase()) {
    if (CODE_ALPHABET.includes(ch)) {
      if (code.length < CODE_LENGTH) code += ch;
    } else if (/[A-Z0-9]/.test(ch)) {
      rejected = true;
    }
  }
  return { code, rejected };
}

/** Shown when a look-alike character was dropped. */
export const LOOKALIKE_HINT = "Codes never use O, 0, I, 1, L, S, 5, B, 8, Z or 2.";

export interface CodeBox {
  ch: string;
  filled: boolean;
  /** The box the next character goes into: it shows the caret and focus ring. */
  active: boolean;
}

export function codeBoxes(code: string, length: number = CODE_LENGTH): CodeBox[] {
  const complete = code.length >= length;
  return Array.from({ length }, (_, i) => ({
    ch: code[i] ?? "",
    filled: i < code.length,
    active: !complete && i === code.length,
  }));
}

export const isComplete = (code: string): boolean => code.length === CODE_LENGTH;

export type JoinOutcome = { kind: "go"; path: string } | { kind: "error"; text: string };

/** What a `lookupSession` result means for the code that was looked up. */
export function joinOutcome(code: string, session: { state: string } | undefined): JoinOutcome {
  if (!session) return { kind: "error", text: ERROR_TEXT.SESSION_NOT_FOUND };
  if (session.state === "closed") return { kind: "error", text: "That session has ended." };
  return { kind: "go", path: `/join/${code}` };
}

/**
 * The drifting chips behind the hero. Illustration only: generic questions,
 * aria-hidden, never presented as live, hidden under reduced motion.
 * x is the left edge as a percentage; dur and delay are seconds.
 */
export const AMBIENT_CHIPS: readonly { text: string; x: number; dur: number; delay: number }[] = [
  { text: "Can you repeat that?", x: 6, dur: 18, delay: 0 },
  { text: "Could you slow down?", x: 80, dur: 22, delay: 3 },
  { text: "Is this on the exam?", x: 12, dur: 20, delay: 9 },
  { text: "Great example", x: 72, dur: 19, delay: 12 },
  { text: "Slide 14 again?", x: 4, dur: 24, delay: 15 },
  { text: "What's the difference?", x: 78, dur: 21, delay: 7 },
];
