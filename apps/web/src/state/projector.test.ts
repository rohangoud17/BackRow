import type { Question } from "./room";
import {
  bubbleLeft,
  capBubbles,
  codeFromMessage,
  connectedText,
  flipOffsets,
  HELLO,
  initialMode,
  isHello,
  joinHost,
  MAX_BUBBLES,
  modeReducer,
  pollStatus,
  sessionMessage,
  TOP_QUESTIONS,
  topQuestions,
  type ModeState,
} from "./projector";

const q = (questionId: string, upvotes: number, state: Question["state"] = "open", askedAt = 1): Question => ({
  questionId,
  text: questionId,
  upvotes,
  state,
  askedAt,
});

describe("handshake", () => {
  test("the console's message carries the session code and nothing else", () => {
    expect(sessionMessage("F4JQJM")).toEqual({ type: "session", sessionCode: "F4JQJM" });
    expect(Object.keys(sessionMessage("F4JQJM")).sort()).toEqual(["sessionCode", "type"]);
  });

  test("reads a valid code, normalizing case and spacing", () => {
    expect(codeFromMessage(sessionMessage("F4JQJM"))).toBe("F4JQJM");
    expect(codeFromMessage({ type: "session", sessionCode: "f4j-qjm" })).toBe("F4JQJM");
  });

  test("ignores anything that isn't a well-formed session message", () => {
    for (const bad of [
      undefined,
      null,
      "F4JQJM",
      HELLO,
      { type: "session" },
      { type: "session", sessionCode: 42 },
      { type: "session", sessionCode: "TOOLONG1" },
      { type: "session", sessionCode: "O0I1AB" },
      { type: "other", sessionCode: "F4JQJM" },
    ]) {
      expect(codeFromMessage(bad)).toBeUndefined();
    }
  });

  test("recognizes the projector's hello only", () => {
    expect(isHello(HELLO)).toBe(true);
    expect(isHello({ type: "session", sessionCode: "F4JQJM" })).toBe(false);
    expect(isHello(null)).toBe(false);
    expect(isHello("hello")).toBe(false);
  });
});

describe("Questions / Poll / Auto", () => {
  const auto: ModeState = { mode: "qa", auto: true, paused: false };

  test("starts on Questions with Auto off", () => {
    expect(initialMode).toEqual({ mode: "qa", auto: false, paused: false });
  });

  test("Auto alternates the views on each tick", () => {
    const a = modeReducer(auto, { type: "tick", hasPoll: true });
    expect(a.mode).toBe("poll");
    expect(modeReducer(a, { type: "tick", hasPoll: true }).mode).toBe("qa");
  });

  test("a tick does nothing while Auto is off", () => {
    expect(modeReducer(initialMode, { type: "tick", hasPoll: true })).toBe(initialMode);
  });

  test("hovering pauses Auto, and leaving resumes it", () => {
    const over = modeReducer(auto, { type: "hover", over: true });
    expect(modeReducer(over, { type: "tick", hasPoll: true })).toBe(over);
    const out = modeReducer(over, { type: "hover", over: false });
    expect(modeReducer(out, { type: "tick", hasPoll: true }).mode).toBe("poll");
  });

  test("with no poll, Auto stays on Questions and comes back from Poll", () => {
    expect(modeReducer(auto, { type: "tick", hasPoll: false })).toBe(auto);
    const onPoll = { ...auto, mode: "poll" as const };
    expect(modeReducer(onPoll, { type: "tick", hasPoll: false }).mode).toBe("qa");
  });

  test("any manual pick turns Auto off", () => {
    const s = modeReducer(auto, { type: "pick", mode: "poll" });
    expect(s).toEqual({ mode: "poll", auto: false, paused: false });
    expect(modeReducer(s, { type: "auto", on: true }).auto).toBe(true);
  });
});

describe("top questions", () => {
  test("the four open questions with the most votes, highest first", () => {
    const list = [q("a", 1), q("b", 9), q("c", 4), q("d", 7), q("e", 2), q("f", 0)];
    expect(topQuestions(list).map((x) => x.questionId)).toEqual(["b", "d", "c", "e"]);
    expect(TOP_QUESTIONS).toBe(4);
  });

  test("hidden and answered questions leave the screen", () => {
    const list = [q("hidden", 99, "hidden"), q("answered", 50, "answered"), q("open", 1)];
    expect(topQuestions(list).map((x) => x.questionId)).toEqual(["open"]);
  });

  test("ties keep the older question first", () => {
    expect(topQuestions([q("new", 3, "open", 20), q("old", 3, "open", 10)]).map((x) => x.questionId)).toEqual([
      "old",
      "new",
    ]);
  });
});

describe("FLIP offsets", () => {
  test("a row that moved is shifted back by the distance it moved", () => {
    const before = new Map([
      ["a", 0],
      ["b", 100],
    ]);
    const after = new Map([
      ["b", 0],
      ["a", 100],
    ]);
    expect(flipOffsets(before, after)).toEqual(
      new Map([
        ["b", 100],
        ["a", -100],
      ])
    );
  });

  test("new rows and rows that stayed put get nothing", () => {
    const out = flipOffsets(new Map([["a", 0]]), new Map([["a", 0.4], ["n", 100]]));
    expect(out.size).toBe(0);
  });
});

describe("rising bubbles", () => {
  test("at most MAX_BUBBLES at once, keeping the newest", () => {
    const many = Array.from({ length: 30 }, (_, i) => i);
    const capped = capBubbles(many);
    expect(capped).toHaveLength(MAX_BUBBLES);
    expect(capped[capped.length - 1]).toBe(29);
    const few = [1, 2];
    expect(capBubbles(few)).toBe(few);
  });

  test("bubbles stay inside their lane", () => {
    for (let i = 0; i < 6; i++) {
      for (let id = 0; id < 50; id++) {
        const x = bubbleLeft(i, id);
        expect(x).toBeGreaterThanOrEqual(5);
        expect(x).toBeLessThan(95);
      }
    }
  });
});

describe("text", () => {
  test("poll status", () => {
    expect(pollStatus("open", 1)).toBe("1 vote · poll open · updating live");
    expect(pollStatus("closed", 12)).toBe("12 votes · poll closed · final results");
  });

  test("connected count and join host", () => {
    expect(connectedText(3)).toBe("3 connected");
    expect(joinHost("https://backrow.example.pages.dev/")).toBe("backrow.example.pages.dev");
    expect(joinHost("http://localhost:4173")).toBe("localhost:4173");
  });
});
