import { isTypingTarget, shortcutFor, SHORTCUTS, stepIndex, type KeyLike } from "./shortcuts";

const k = (key: string, mods: Partial<KeyLike> = {}): KeyLike => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });
const body = { tagName: "BODY", closest: () => null };

test("each key maps to one action", () => {
  const keys = SHORTCUTS.flatMap((s) => s.keys);
  expect(new Set(keys).size).toBe(keys.length);
});

test("plain keys", () => {
  expect(shortcutFor(k("?"), body)).toBe("help");
  expect(shortcutFor(k("S"), body)).toBe("start");
  expect(shortcutFor(k("e"), body)).toBe("end");
  expect(shortcutFor(k("/"), body)).toBe("ask");
  expect(shortcutFor(k("x"), body)).toBeUndefined();
  expect(shortcutFor(k("Enter"), body)).toBeUndefined();
});

test("never with modifiers, repeats or handled events", () => {
  expect(shortcutFor(k("c", { ctrlKey: true }), body)).toBeUndefined();
  expect(shortcutFor(k("c", { metaKey: true }), body)).toBeUndefined();
  expect(shortcutFor(k("c", { altKey: true }), body)).toBeUndefined();
  expect(shortcutFor(k("j", { repeat: true }), body)).toBeUndefined();
  expect(shortcutFor(k("j", { defaultPrevented: true }), body)).toBeUndefined();
});

describe("disabled while typing", () => {
  test("text fields", () => {
    expect(isTypingTarget({ tagName: "INPUT", type: "text" })).toBe(true);
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "INPUT", type: "password" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(shortcutFor(k("s"), { tagName: "INPUT", type: "text" })).toBeUndefined();
  });

  test("not on buttons or checkboxes", () => {
    expect(isTypingTarget({ tagName: "INPUT", type: "checkbox" })).toBe(false);
    expect(isTypingTarget({ tagName: "BUTTON", closest: () => null })).toBe(false);
  });

  test("inside an open dialog", () => {
    expect(isTypingTarget({ tagName: "BUTTON", closest: (sel: string) => (sel === "dialog[open]" ? {} : null) })).toBe(true);
  });
});

test("stepIndex wraps", () => {
  expect(stepIndex(-1, 3, 1)).toBe(0);
  expect(stepIndex(-1, 3, -1)).toBe(2);
  expect(stepIndex(2, 3, 1)).toBe(0);
  expect(stepIndex(0, 3, -1)).toBe(2);
  expect(stepIndex(0, 0, 1)).toBe(-1);
});
