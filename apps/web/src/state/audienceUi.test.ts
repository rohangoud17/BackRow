import {
  audienceUiReducer,
  floatLeft,
  initialAudienceUi,
  pollIsNew,
  pollView,
  questionAge,
  sortForAudience,
  tabBadge,
  unseenAnswers,
  unseenQuestions,
  type AudienceUi,
  type AudienceUiAction,
} from "./audienceUi";
import type { Poll, Question } from "./room";

const run = (actions: AudienceUiAction[], from: AudienceUi = initialAudienceUi) => actions.reduce(audienceUiReducer, from);
const sync = (questionIds: string[], openPoll?: string): AudienceUiAction => ({ type: "sync", questionIds, openPoll });
const tab = (t: AudienceUi["tab"]): AudienceUiAction => ({ type: "tab", tab: t });

describe("unseen questions", () => {
  test("the first full list is all seen", () => {
    const s = run([tab("poll"), sync(["a", "b"])]);
    expect(unseenQuestions(s)).toBe(0);
  });

  test("questions arriving on another tab are unseen", () => {
    const s = run([sync(["a"]), tab("poll"), sync(["a", "b", "c"])]);
    expect(unseenQuestions(s)).toBe(2);
    expect(tabBadge(s, "qa")).toEqual({ text: "2", label: "2 new" });
  });

  test("opening the Questions tab marks them seen", () => {
    const s = run([sync(["a"]), tab("ai"), sync(["a", "b"]), tab("qa")]);
    expect(unseenQuestions(s)).toBe(0);
    expect(run([tab("poll")], s).seen).toEqual(["a", "b"]);
  });

  test("arrivals while on the Questions tab are seen", () => {
    const s = run([sync(["a"]), sync(["a", "b"]), tab("poll")]);
    expect(unseenQuestions(s)).toBe(0);
  });

  test("a question hidden before you looked stops counting", () => {
    const s = run([sync(["a"]), tab("poll"), sync(["a", "b"]), sync(["a"])]);
    expect(unseenQuestions(s)).toBe(0);
  });

  test("the badge caps at 99+", () => {
    const ids = Array.from({ length: 120 }, (_, i) => `q${i}`);
    const s = run([sync([]), tab("poll"), sync(ids)]);
    expect(tabBadge(s, "qa")?.text).toBe("99+");
  });
});

describe("snapshot baselines", () => {
  const base = (ids: string[]): AudienceUiAction => ({ type: "sync", questionIds: ids, baseline: true });

  test("a list that arrives after the empty settle isn't all new", () => {
    const s = run([sync([]), tab("poll"), base(["a", "b"])]);
    expect(unseenQuestions(s)).toBe(0);
  });

  test("a reconnect snapshot counts as seen; later arrivals don't", () => {
    const s = run([sync(["a"]), tab("poll"), base(["a", "b"]), sync(["a", "b", "c"])]);
    expect(unseenQuestions(s)).toBe(1);
  });
});

describe("new poll badge", () => {
  test("an open poll you haven't looked at is new", () => {
    const s = run([sync([], "p1")]);
    expect(pollIsNew(s)).toBe(true);
    expect(tabBadge(s, "poll")).toEqual({ text: "New", label: "new poll" });
  });

  test("viewing the Poll tab clears it, until the next poll", () => {
    const viewed = run([sync([], "p1"), tab("poll"), tab("qa")]);
    expect(pollIsNew(viewed)).toBe(false);
    expect(pollIsNew(run([sync([], "p2")], viewed))).toBe(true);
  });

  test("a poll that opens while you're on the Poll tab is seen", () => {
    expect(pollIsNew(run([tab("poll"), sync([], "p1"), tab("qa")]))).toBe(false);
  });

  test("no open poll, no badge", () => {
    expect(tabBadge(run([sync([])]), "poll")).toBeUndefined();
  });
});

describe("new answers badge", () => {
  const answers = (n: number, openPoll?: string): AudienceUiAction => ({ type: "sync", questionIds: [], openPoll, answers: n });

  test("an answer finishing on another tab is new", () => {
    const s = run([answers(0), answers(1)]);
    expect(unseenAnswers(s)).toBe(1);
    expect(tabBadge(s, "ai")).toEqual({ text: "1", label: "1 new answer" });
  });

  test("opening Ask AI clears it", () => {
    const s = run([answers(0), answers(2), tab("ai"), tab("qa")]);
    expect(unseenAnswers(s)).toBe(0);
  });

  test("plural label", () => {
    expect(tabBadge(run([answers(2)]), "ai")?.label).toBe("2 new answers");
  });
});

describe("wide (desktop) layout", () => {
  const wide = (w: boolean): AudienceUiAction => ({ type: "wide", wide: w });

  test("everything on screen counts as seen", () => {
    const s = run([wide(true), sync(["a"], "p1"), sync(["a", "b"], "p1"), { type: "sync", questionIds: ["a", "b"], openPoll: "p1", answers: 3 }]);
    expect(unseenQuestions(s)).toBe(0);
    expect(pollIsNew(s)).toBe(false);
    expect(unseenAnswers(s)).toBe(0);
  });

  test("narrowing the window doesn't flag what was already seen wide", () => {
    const s = run([wide(true), sync(["a", "b"], "p1"), { type: "sync", questionIds: ["a", "b"], openPoll: "p1", answers: 2 }, wide(false), tab("poll")]);
    expect(tabBadge(s, "qa")).toBeUndefined();
    expect(tabBadge(s, "ai")).toBeUndefined();
  });

  test("arrivals after narrowing count again", () => {
    const s = run([wide(true), sync(["a"]), wide(false), tab("ai"), sync(["a", "b"])]);
    expect(unseenQuestions(s)).toBe(1);
  });
});

describe("sortForAudience", () => {
  const q = (questionId: string, upvotes: number, askedAt: number, state: Question["state"] = "open"): Question => ({
    questionId,
    text: questionId,
    upvotes,
    askedAt,
    state,
  });
  const list = [q("old-top", 9, 1), q("new-low", 1, 3), q("mid", 4, 2), q("answered", 20, 0, "answered")];

  test("top: most upvoted, answered after open", () => {
    expect(sortForAudience(list, "top").map((x) => x.questionId)).toEqual(["old-top", "mid", "new-low", "answered"]);
  });

  test("newest: by time only", () => {
    expect(sortForAudience(list, "new").map((x) => x.questionId)).toEqual(["new-low", "mid", "old-top", "answered"]);
  });

  test("does not mutate its input", () => {
    const copy = [...list];
    sortForAudience(list, "new");
    expect(list).toEqual(copy);
  });
});

test.each([
  [0, "just now"],
  [59_000, "just now"],
  [60_000, "1 min ago"],
  [59 * 60_000, "59 min ago"],
  [2 * 3_600_000, "2 h ago"],
  [50 * 3_600_000, "2 d ago"],
  [-5_000, "just now"],
])("questionAge %p ms", (ago, text) => {
  expect(questionAge(1_000_000_000 - ago, 1_000_000_000)).toBe(text);
});

describe("pollView", () => {
  const poll = (state: Poll["state"]): Poll => ({ pollId: "p", question: "Q?", options: ["A", "B", "C"], state });
  const results = { counts: [1, 2, 1], totalVotes: 4, final: false };

  test("no poll and drafts show nothing", () => {
    expect(pollView(undefined, undefined, undefined, true)).toBeUndefined();
    expect(pollView(poll("draft"), undefined, undefined, true)).toBeUndefined();
  });

  test("open, not voted: can vote, results hidden", () => {
    const v = pollView(poll("open"), results, undefined, true)!;
    expect(v.canVote).toBe(true);
    expect(v.showResults).toBe(false);
    expect(v.note).toMatch(/Tap an answer/);
  });

  test("can't vote while not joined", () => {
    expect(pollView(poll("open"), results, undefined, false)!.canVote).toBe(false);
  });

  test("voted: locked, results shown, mine marked", () => {
    const v = pollView(poll("open"), results, 1, true)!;
    expect(v.canVote).toBe(false);
    expect(v.showResults).toBe(true);
    expect(v.options.map((o) => [o.pct, o.mine])).toEqual([
      [25, false],
      [50, true],
      [25, false],
    ]);
    expect(v.note).toMatch(/Your vote is in/);
  });

  test("closed without voting: final results, no voting", () => {
    const v = pollView(poll("closed"), { ...results, final: true }, undefined, true)!;
    expect(v.status).toBe("closed");
    expect(v.canVote).toBe(false);
    expect(v.showResults).toBe(true);
    expect(v.note).toMatch(/final results/);
  });

  test("zero votes: 0%, not NaN", () => {
    const v = pollView(poll("closed"), undefined, undefined, true)!;
    expect(v.options.every((o) => o.pct === 0)).toBe(true);
    expect(v.total).toBe(0);
  });
});

describe("floatLeft", () => {
  test("stays within its reaction's slot", () => {
    for (let index = 0; index < 6; index++) {
      for (let id = 0; id < 50; id++) {
        const x = floatLeft(index, id, 6);
        expect(x).toBeGreaterThan((100 / 6) * index);
        expect(x).toBeLessThan((100 / 6) * (index + 1));
      }
    }
  });
});
