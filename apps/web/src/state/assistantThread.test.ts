import { REACTION_COUNT } from "@backrow/client";
import {
  askView,
  canAsk,
  citationView,
  composerBlock,
  finishedAsks,
  splitCitations,
  spokenSoFar,
  STARTER_PROMPTS,
} from "./assistantThread";
import { initialRoom, type Ask, type RoomState } from "./room";

const ask = (over: Partial<Ask> = {}): Ask => ({
  requestId: "r1",
  question: "What does the table hold?",
  status: "done",
  sources: [
    { n: 1, docId: "d", title: "Lecture 04", page: 3 },
    { n: 2, docId: "d", title: "Lecture 04", page: 4 },
    { n: 3, docId: "e", title: "Notes" },
  ],
  cached: false,
  parts: ["Each cell holds the best value [1]. ", "The answer is in K[n][W] [2]."],
  outcome: "answered",
  citations: [1, 2],
  ...over,
});

describe("citationView", () => {
  test("document and page, nothing else", () => {
    expect(citationView({ n: 1, docId: "d", title: "Lecture 04", page: 3 })).toEqual({
      n: 1,
      label: "[1] Lecture 04 · p. 3",
      title: "Lecture 04",
      page: 3,
      aria: "Source 1: Lecture 04, page 3",
    });
  });

  test("no page for text uploads", () => {
    expect(citationView({ n: 2, docId: "d", title: "Notes" }).label).toBe("[2] Notes");
  });

  test("long titles are cut on the chip, kept whole for expansion", () => {
    const v = citationView({ n: 1, docId: "d", title: "Introduction to Dynamic Programming and Memoization", page: 9 });
    expect(v.label).toBe("[1] Introduction to Dynamic Pro… · p. 9");
    expect(v.title).toBe("Introduction to Dynamic Programming and Memoization");
  });
});

describe("splitCitations", () => {
  test("splits [n] markers that match a source", () => {
    expect(splitCitations("A [1] and B [2].", [1, 2])).toEqual([
      { kind: "text", text: "A " },
      { kind: "cite", n: 1 },
      { kind: "text", text: " and B " },
      { kind: "cite", n: 2 },
      { kind: "text", text: "." },
    ]);
  });

  test("leaves brackets that aren't sources, like array indexes", () => {
    expect(splitCitations("K[n][W] and x[0] [7]", [1])).toEqual([{ kind: "text", text: "K[n][W] and x[0] [7]" }]);
  });

  test("empty text is no segments", () => {
    expect(splitCitations("", [1])).toEqual([]);
  });
});

describe("spokenSoFar", () => {
  test("whole sentences only while streaming", () => {
    expect(spokenSoFar("First one. Second is half", true)).toBe("First one.");
    expect(spokenSoFar("No sentence yet", true)).toBe("");
  });

  test("everything once done", () => {
    expect(spokenSoFar("First one. Second is half", false)).toBe("First one. Second is half");
  });

  test("a decimal point isn't a sentence end", () => {
    expect(spokenSoFar("It runs in 2.5 seconds", true)).toBe("");
  });
});

describe("askView", () => {
  test("sending and accepted are 'searching'", () => {
    expect(askView(ask({ status: "sending", parts: [] })).phase).toBe("searching");
    expect(askView(ask({ status: "accepted", parts: [] })).phase).toBe("searching");
  });

  test("streaming: no citations until done", () => {
    const v = askView(ask({ status: "streaming", outcome: undefined, citations: [] }));
    expect(v.phase).toBe("streaming");
    expect(v.citations).toEqual([]);
    expect(v.spoken).toBe("Each cell holds the best value [1]. The answer is in K[n][W] [2].");
  });

  test("done: only the cited sources become chips", () => {
    const v = askView(ask());
    expect(v.citations.map((c) => c.label)).toEqual(["[1] Lecture 04 · p. 3", "[2] Lecture 04 · p. 4"]);
    expect(v.tone).toBe("answer");
    expect(v.notes).toEqual([]);
    expect(v.segments.filter((s) => s.kind === "cite")).toHaveLength(2);
  });

  test("not_found and refused are notices, with no chips", () => {
    for (const outcome of ["not_found", "refused"] as const) {
      const v = askView(ask({ outcome, sources: [], citations: [], parts: ["I couldn't find that in the course material."] }));
      expect(v.tone).toBe("notice");
      expect(v.citations).toEqual([]);
    }
  });

  test("failed before answering: the failure text", () => {
    const v = askView(ask({ status: "failed", failure: "TIMEOUT", parts: [] }));
    expect(v.phase).toBe("failed");
    expect(v.tone).toBe("error");
    expect(v.failure).toBe("No reply from the assistant. Try asking again.");
    expect(v.spoken).toBe(v.failure);
  });

  test("rate limited and daily limit have their own text", () => {
    expect(askView(ask({ status: "failed", failure: "RATE_LIMITED", parts: [] })).failure).toMatch(/every 10 seconds/);
    expect(askView(ask({ status: "failed", failure: "ASSISTANT_BUSY", parts: [] })).failure).toMatch(/today's limit/);
  });

  test("error after some text: kept, with a cut-short note", () => {
    const v = askView(ask({ outcome: "error" }));
    expect(v.tone).toBe("answer");
    expect(v.notes).toEqual(["The answer was cut short. Try asking again."]);
  });

  test("error with no text: an error, explained", () => {
    const v = askView(ask({ outcome: "error", parts: [], citations: [] }));
    expect(v.tone).toBe("error");
    expect(v.notes[0]).toMatch(/before an answer started/);
  });

  test("lost deltas and cache replays are noted", () => {
    const v = askView(ask({ incomplete: true, cached: true }));
    expect(v.notes).toEqual([
      "Part of this answer was lost in transit. Ask again for the full text.",
      "Served from a saved answer to the same or a very similar question.",
    ]);
  });
});

describe("composer", () => {
  const room = (over: Partial<RoomState> = {}): RoomState => ({ ...initialRoom(REACTION_COUNT), joined: true, ...over });

  test("blocked without a course", () => {
    expect(composerBlock(room(), false)).toBe("unavailable");
    expect(composerBlock(room({ assistantUnavailable: true }), true)).toBe("unavailable");
  });

  test("blocked while connecting or answering", () => {
    expect(composerBlock(room({ joined: false }), true)).toBe("connecting");
    expect(composerBlock(room({ asks: [ask({ status: "streaming" })] }), true)).toBe("busy");
  });

  test("open otherwise, and needs text", () => {
    expect(composerBlock(room({ asks: [ask()] }), true)).toBeUndefined();
    expect(canAsk(room(), true, "   ")).toBe(false);
    expect(canAsk(room(), true, "Why?")).toBe(true);
    expect(canAsk(room(), true, "x".repeat(501))).toBe(false);
  });
});

test("finishedAsks counts done and failed", () => {
  expect(finishedAsks([ask(), ask({ status: "failed" }), ask({ status: "streaming" })])).toBe(2);
});

test("starter prompts are generic and short", () => {
  expect(STARTER_PROMPTS.length).toBeGreaterThan(0);
  for (const p of STARTER_PROMPTS) expect(p.length).toBeLessThanOrEqual(60);
});
