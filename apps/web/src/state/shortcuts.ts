/**
 * Presenter keyboard shortcuts. Single keys, no modifiers, so they're ignored
 * while typing (any text field, or a dialog), and with Ctrl, Alt or ⌘ held,
 * so browser and screen reader shortcuts are never taken over.
 */

export type ShortcutAction =
  | "help"
  | "start"
  | "end"
  | "copy"
  | "poll"
  | "insights"
  | "assistant"
  | "ask"
  | "next"
  | "prev"
  | "answer"
  | "hide";

export interface Shortcut {
  keys: string[];
  action: ShortcutAction;
  label: string;
  group: "Session" | "Questions" | "Panels";
}

export const SHORTCUTS: readonly Shortcut[] = [
  { keys: ["s"], action: "start", label: "Start the session", group: "Session" },
  { keys: ["e"], action: "end", label: "End the session (asks first)", group: "Session" },
  { keys: ["c"], action: "copy", label: "Copy the join link", group: "Session" },
  { keys: ["p"], action: "poll", label: "Launch or close the poll", group: "Session" },
  { keys: ["j"], action: "next", label: "Next question", group: "Questions" },
  { keys: ["k"], action: "prev", label: "Previous question", group: "Questions" },
  { keys: ["m"], action: "answer", label: "Mark the selected question answered, or undo", group: "Questions" },
  { keys: ["h"], action: "hide", label: "Hide or restore the selected question", group: "Questions" },
  { keys: ["a"], action: "assistant", label: "Open or collapse the course assistant", group: "Panels" },
  { keys: ["/"], action: "ask", label: "Ask the course assistant", group: "Panels" },
  { keys: ["r"], action: "insights", label: "Refresh assistant insights", group: "Panels" },
  { keys: ["?"], action: "help", label: "Show these shortcuts", group: "Panels" },
];

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat?: boolean;
  defaultPrevented?: boolean;
}

export interface TargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  type?: string;
  closest?: (sel: string) => unknown;
}

const NON_TEXT_INPUTS = new Set(["button", "checkbox", "radio", "range", "submit", "reset", "file", "color"]);

/** Typing somewhere, or inside a modal dialog: shortcuts are off. */
export function isTypingTarget(t: TargetLike | null | undefined): boolean {
  if (!t) return false;
  const tag = t.tagName?.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable) return true;
  if (tag === "INPUT") return !NON_TEXT_INPUTS.has((t.type ?? "text").toLowerCase());
  return Boolean(t.closest?.("dialog[open]"));
}

export function shortcutFor(e: KeyLike, target: TargetLike | null | undefined): ShortcutAction | undefined {
  if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return undefined;
  if (isTypingTarget(target)) return undefined;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return SHORTCUTS.find((s) => s.keys.includes(key))?.action;
}

/** Moving the selection through the question list, wrapping at the ends. */
export function stepIndex(current: number, length: number, dir: 1 | -1): number {
  if (length === 0) return -1;
  if (current < 0) return dir === 1 ? 0 : length - 1;
  return (current + dir + length) % length;
}
