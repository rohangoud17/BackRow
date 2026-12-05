/**
 * How each reaction looks, keyed by the backend's index.
 *
 * The backend's `REACTION_EMOJI` (👍 ❤️ 😂 😮 🎉 🤔) is append-only and its
 * index is the reaction's identity, so this list must stay in the same order
 * and the same length. The UI never shows the emoji; it shows a stroke icon,
 * a label and a semantic color (tokens.css `--react-*`).
 *
 * Confused stays amber because it drives the presenter's confusion alert.
 */
import { REACTION_EMOJI } from "@backrow/shared";
import type { IconName } from "./icons";

export interface ReactionLook {
  /** The backend emoji at this index; kept only so a mismatch is a test failure. */
  emoji: (typeof REACTION_EMOJI)[number];
  label: string;
  icon: IconName;
  /** CSS custom property holding the color, per theme. */
  color: string;
}

export const REACTIONS: readonly ReactionLook[] = [
  { emoji: "👍", label: "Got it", icon: "check", color: "var(--react-got)" },
  { emoji: "❤️", label: "Love it", icon: "heart", color: "var(--react-love)" },
  { emoji: "😂", label: "Funny", icon: "laugh", color: "var(--react-funny)" },
  { emoji: "😮", label: "Interesting", icon: "bulb", color: "var(--react-interesting)" },
  { emoji: "🎉", label: "Nice one", icon: "star", color: "var(--react-nice)" },
  { emoji: "🤔", label: "Confused", icon: "question", color: "var(--react-confused)" },
];

/** The reaction the presenter's confusion alert watches. */
export const CONFUSED_INDEX = REACTIONS.findIndex((r) => r.label === "Confused");
