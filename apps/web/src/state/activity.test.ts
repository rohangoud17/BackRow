import { diffQuestions, NO_ACTIVITY } from "./activity";

const q = (questionId: string, upvotes = 0) => ({ questionId, upvotes });

describe("diffQuestions", () => {
  test("the first list has no before, so nothing is fresh", () => {
    expect(diffQuestions(undefined, [q("a"), q("b")])).toBe(NO_ACTIVITY);
  });

  test("a new id is fresh", () => {
    expect(diffQuestions([q("a")], [q("a"), q("b")])).toEqual({ fresh: ["b"], bumped: [] });
  });

  test("a changed count is bumped", () => {
    expect(diffQuestions([q("a", 1), q("b", 2)], [q("a", 2), q("b", 2)])).toEqual({ fresh: [], bumped: ["a"] });
  });

  test("both at once", () => {
    expect(diffQuestions([q("a", 1)], [q("a", 3), q("c")])).toEqual({ fresh: ["c"], bumped: ["a"] });
  });

  test("a removed question is no activity", () => {
    expect(diffQuestions([q("a"), q("b")], [q("a")])).toBe(NO_ACTIVITY);
  });

  test("no change returns the shared empty value, so effects can skip", () => {
    expect(diffQuestions([q("a", 1)], [q("a", 1)])).toBe(NO_ACTIVITY);
  });
});
