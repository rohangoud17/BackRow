import { CODE_ALPHABET, CODE_LENGTH } from "@backrow/shared";
import { AMBIENT_CHIPS, cleanCode, codeBoxes, isComplete, joinOutcome } from "./home";

describe("cleanCode", () => {
  test("uppercases and keeps alphabet characters", () => {
    expect(cleanCode("k7mxqp")).toEqual({ code: "K7MXQP", rejected: false });
  });

  test("caps at the code length", () => {
    expect(cleanCode("K7MXQPAC").code).toBe("K7MXQP");
  });

  test("ignores separators without flagging them", () => {
    expect(cleanCode(" k7m-xqp ")).toEqual({ code: "K7MXQP", rejected: false });
  });

  test.each(["O", "0", "I", "1", "L", "S", "5", "B", "8", "Z", "2"])("flags look-alike %s", (ch) => {
    expect(cleanCode(`K7${ch}`)).toEqual({ code: "K7", rejected: true });
  });

  test("lowercase look-alikes are flagged too", () => {
    expect(cleanCode("o").rejected).toBe(true);
  });

  test("every alphabet character survives", () => {
    expect(cleanCode(CODE_ALPHABET.toLowerCase()).code).toBe(CODE_ALPHABET.slice(0, CODE_LENGTH));
  });

  test("empty input", () => {
    expect(cleanCode("")).toEqual({ code: "", rejected: false });
  });
});

describe("codeBoxes", () => {
  test("empty code: first box active, none filled", () => {
    const boxes = codeBoxes("");
    expect(boxes).toHaveLength(CODE_LENGTH);
    expect(boxes.map((b) => b.active)).toEqual([true, false, false, false, false, false]);
    expect(boxes.some((b) => b.filled)).toBe(false);
  });

  test("partial code: next box active", () => {
    const boxes = codeBoxes("K7M");
    expect(boxes.map((b) => b.ch).join("")).toBe("K7M");
    expect(boxes.findIndex((b) => b.active)).toBe(3);
    expect(boxes.filter((b) => b.filled)).toHaveLength(3);
  });

  test("complete code: nothing active", () => {
    const boxes = codeBoxes("K7MXQP");
    expect(boxes.some((b) => b.active)).toBe(false);
    expect(boxes.every((b) => b.filled)).toBe(true);
  });
});

test("isComplete", () => {
  expect(isComplete("K7MXQ")).toBe(false);
  expect(isComplete("K7MXQP")).toBe(true);
});

describe("joinOutcome", () => {
  test("no session", () => {
    expect(joinOutcome("K7MXQP", undefined)).toEqual({ kind: "error", text: "There's no session with that code." });
  });

  test("closed session", () => {
    expect(joinOutcome("K7MXQP", { state: "closed" })).toEqual({ kind: "error", text: "That session has ended." });
  });

  test.each(["lobby", "active"])("%s session goes to the join page", (state) => {
    expect(joinOutcome("K7MXQP", { state })).toEqual({ kind: "go", path: "/join/K7MXQP" });
  });
});

test("ambient chips stay generic and on screen", () => {
  for (const chip of AMBIENT_CHIPS) {
    expect(chip.x).toBeGreaterThanOrEqual(0);
    expect(chip.x).toBeLessThanOrEqual(85);
    expect(chip.text.length).toBeLessThanOrEqual(28);
  }
});
