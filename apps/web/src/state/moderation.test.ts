import type { Poll, Question } from "./room";
import {
  draftProblem,
  expectedState,
  pollToast,
  sessionToast,
  isNew,
  modToast,
  moderationOrder,
  NEW_TAG_MS,
  noArrivals,
  presenterPollView,
  questionActions,
  questionsSummary,
  trackArrivals,
} from "./moderation";

const q = (id: string, upvotes: number, state: Question["state"] = "open", askedAt = 0): Question => ({
  questionId: id,
  text: id,
  upvotes,
  state,
  askedAt,
});

describe("arrivals and the NEW tag", () => {
  test("a snapshot is never new; live arrivals are, for a minute", () => {
    let a = trackArrivals(noArrivals, [q("a", 1)], 1, 1000);
    expect(isNew(a, "a", 1000)).toBe(false);
    a = trackArrivals(a, [q("a", 1), q("b", 0)], 1, 2000);
    expect(isNew(a, "b", 2000)).toBe(true);
    expect(isNew(a, "b", 2000 + NEW_TAG_MS - 1)).toBe(true);
    expect(isNew(a, "b", 2000 + NEW_TAG_MS)).toBe(false);
  });

  test("a new snapshot (reconnect) is a fresh baseline", () => {
    let a = trackArrivals(noArrivals, [], 1, 0);
    a = trackArrivals(a, [q("c", 0)], 2, 500);
    expect(isNew(a, "c", 500)).toBe(false);
  });

  test("first seen time sticks", () => {
    let a = trackArrivals(trackArrivals(noArrivals, [], 1, 0), [q("d", 0)], 1, 100);
    const same = trackArrivals(a, [q("d", 3)], 1, 5000);
    expect(same).toBe(a);
    a = same;
    expect(a.seen.d).toBe(100);
  });
});

test("order: open, answered, hidden; votes within", () => {
  const order = moderationOrder([q("h", 9, "hidden"), q("a1", 1), q("ans", 5, "answered"), q("a2", 4)]);
  expect(order.map((x) => x.questionId)).toEqual(["a2", "a1", "ans", "h"]);
});

test("summary", () => {
  expect(questionsSummary([])).toBe("0 questions · by votes");
  expect(questionsSummary([q("a", 0)])).toBe("1 question · by votes");
  expect(questionsSummary([q("a", 0), q("b", 0, "hidden")])).toBe("1 question · by votes · 1 hidden");
});

describe("question actions", () => {
  test("open", () => {
    expect(questionActions(q("a", 0))).toEqual({
      answer: { label: "Mark answered", pressed: false, action: "answer", disabled: false },
      hide: { label: "Hide", action: "hide" },
    });
  });
  test("answered toggles back with restore", () => {
    expect(questionActions(q("a", 0, "answered")).answer).toMatchObject({ label: "Answered", pressed: true, action: "restore" });
  });
  test("hidden: Restore, and can't be marked answered", () => {
    const x = questionActions(q("a", 0, "hidden"));
    expect(x.hide).toEqual({ label: "Restore", action: "restore" });
    expect(x.answer.disabled).toBe(true);
  });
  test("toasts", () => {
    expect(modToast(q("a", 0), "answer")).toMatch(/Marked answered/);
    expect(modToast(q("a", 0), "hide")).toBe("Question hidden from students");
    expect(modToast(q("a", 0, "hidden"), "restore")).toBe("Question restored");
    expect(modToast(q("a", 0, "answered"), "restore")).toBe("No longer marked answered");
  });
});

describe("presenter poll view", () => {
  const poll = (state: Poll["state"]): Poll => ({ pollId: "p", question: "Q?", options: ["A", "B", "C"], state });

  test("none", () => {
    expect(presenterPollView(undefined, undefined)).toBeUndefined();
  });

  test("draft: no bars, launch", () => {
    const v = presenterPollView(poll("draft"), undefined)!;
    expect(v).toMatchObject({ tag: "DRAFT", total: 0, showBars: false, next: { label: "Launch poll", kind: "launch" } });
    expect(v.options.every((o) => !o.leading && o.pct === 0)).toBe(true);
  });

  test("open: live shares and the leader", () => {
    const v = presenterPollView(poll("open"), { counts: [1, 3, 0], totalVotes: 4, final: false })!;
    expect(v.tag).toBe("OPEN");
    expect(v.next.kind).toBe("close");
    expect(v.options.map((o) => [o.count, o.pct, o.leading])).toEqual([
      [1, 25, false],
      [3, 75, true],
      [0, 0, false],
    ]);
  });

  test("open with no votes yet: no leader", () => {
    const v = presenterPollView(poll("open"), undefined)!;
    expect(v.options.some((o) => o.leading)).toBe(false);
  });

  test("closed: new poll", () => {
    expect(presenterPollView(poll("closed"), { counts: [2, 2, 0], totalVotes: 4, final: true })!.next).toEqual({
      label: "New poll",
      kind: "new",
    });
  });
});

test("draftProblem", () => {
  expect(draftProblem(" ", ["a", "b"], 2)).toBe("Add a question.");
  expect(draftProblem("Q", ["a", " "], 2)).toBe("Add at least 2 options.");
  expect(draftProblem("Q", ["Yes", "yes "], 2)).toBe("Two options are the same.");
  expect(draftProblem("Q", ["a", "b", ""], 2)).toBeUndefined();
});

test("expectedState", () => {
  expect(expectedState("answer")).toBe("answered");
  expect(expectedState("hide")).toBe("hidden");
  expect(expectedState("restore")).toBe("open");
});

test("session toasts only for confirmed transitions", () => {
  expect(sessionToast(undefined, "active")).toBeUndefined();
  expect(sessionToast("lobby", "lobby")).toBeUndefined();
  expect(sessionToast("lobby", "active")).toMatch(/started/);
  expect(sessionToast("active", "closed")).toBe("Session ended for all students");
});

test("poll toasts", () => {
  const p = (pollId: string, state: string) => ({ pollId, state });
  expect(pollToast(undefined, p("a", "open"))).toBeUndefined();
  expect(pollToast(undefined, p("a", "draft"))).toBeUndefined();
  expect(pollToast(null, p("a", "draft"))).toMatch(/Draft ready/);
  expect(pollToast(p("a", "draft"), p("a", "open"))).toBe("Poll launched on every phone");
  expect(pollToast(p("a", "open"), p("a", "closed"))).toBe("Poll closed. Final results shown");
  expect(pollToast(p("a", "closed"), p("b", "draft"))).toMatch(/Draft ready/);
  expect(pollToast(p("a", "open"), p("a", "open"))).toBeUndefined();
});
