import { countsSince, emptyWindow, observe, reactionBars, REACTION_WINDOW_MS } from "./reactionWindow";

const MIN = 60_000;

describe("reaction window", () => {
  test("the first totals are a baseline, not recent taps", () => {
    const w = observe(emptyWindow, 0, [10, 4, 0]);
    expect(countsSince(w, 0)).toEqual([0, 0, 0]);
  });

  test("counts taps since the baseline within the window", () => {
    let w = observe(emptyWindow, 0, [10, 4, 0]);
    w = observe(w, 1 * MIN, [12, 4, 1]);
    w = observe(w, 2 * MIN, [13, 6, 1]);
    expect(countsSince(w, 2 * MIN)).toEqual([3, 2, 1]);
  });

  test("taps older than the window drop out as time passes", () => {
    let w = observe(emptyWindow, 0, [0, 0]);
    w = observe(w, 1 * MIN, [5, 0]);
    w = observe(w, 3 * MIN, [5, 2]);
    expect(countsSince(w, 5 * MIN)).toEqual([5, 2]);
    // At 6 min the window starts at 1 min: the 5 taps made by then are out.
    expect(countsSince(w, 6 * MIN)).toEqual([0, 2]);
    expect(countsSince(w, 9 * MIN)).toEqual([0, 0]);
  });

  test("a shorter window (the confusion alert's minute)", () => {
    let w = observe(emptyWindow, 0, [0]);
    w = observe(w, 30_000, [3]);
    w = observe(w, 90_000, [7]);
    expect(countsSince(w, 100_000, MIN)).toEqual([4]);
  });

  test("unchanged totals add no sample", () => {
    const w = observe(emptyWindow, 0, [1, 2]);
    expect(observe(w, 1000, [1, 2])).toBe(w);
  });

  test("old samples are pruned but the window's base is kept", () => {
    let w = emptyWindow;
    for (let i = 0; i <= 20; i++) w = observe(w, i * MIN, [i]);
    expect(w.samples.length).toBeLessThanOrEqual(REACTION_WINDOW_MS / MIN + 1);
    expect(countsSince(w, 20 * MIN)).toEqual([5]);
  });

  test("empty before anything is seen", () => {
    expect(countsSince(emptyWindow, 0)).toEqual([]);
  });
});

test("bars are sized against the busiest reaction", () => {
  expect(reactionBars([2, 8, 0], 4)).toEqual([
    { index: 0, count: 2, share: 0.25 },
    { index: 1, count: 8, share: 1 },
    { index: 2, count: 0, share: 0 },
    { index: 3, count: 0, share: 0 },
  ]);
  expect(reactionBars([], 2).map((b) => b.share)).toEqual([0, 0]);
});
