import {
  checkConfusion,
  CONFUSED_ALERT_TAPS,
  CONFUSED_REARM_MS,
  CONFUSED_WINDOW_MS,
  confusionText,
  dismissConfusion,
  quietAlert,
} from "./confusion";

test("constants", () => {
  expect(CONFUSED_WINDOW_MS).toBe(60_000);
  expect(CONFUSED_ALERT_TAPS).toBe(5);
  expect(CONFUSED_REARM_MS).toBe(300_000);
});

describe("confusion alert", () => {
  test("fires at the threshold, not below", () => {
    expect(checkConfusion(quietAlert, 1000, CONFUSED_ALERT_TAPS - 1)).toBe(quietAlert);
    expect(checkConfusion(quietAlert, 1000, CONFUSED_ALERT_TAPS)).toEqual({ open: true, firedAt: 1000, taps: 5 });
  });

  test("while open, the count only climbs", () => {
    let a = checkConfusion(quietAlert, 0, 5);
    a = checkConfusion(a, 1000, 8);
    expect(a.taps).toBe(8);
    expect(checkConfusion(a, 2000, 3)).toBe(a);
    expect(a.firedAt).toBe(0);
  });

  test("dismissed, it stays quiet until 5 minutes after it fired", () => {
    let a = dismissConfusion(checkConfusion(quietAlert, 0, 6));
    expect(a.open).toBe(false);
    a = checkConfusion(a, CONFUSED_REARM_MS - 1, 50);
    expect(a.open).toBe(false);
    a = checkConfusion(a, CONFUSED_REARM_MS, 5);
    expect(a).toEqual({ open: true, firedAt: CONFUSED_REARM_MS, taps: 5 });
  });

  test("re-armed, it still needs a fresh spike", () => {
    const a = dismissConfusion(checkConfusion(quietAlert, 0, 6));
    expect(checkConfusion(a, CONFUSED_REARM_MS + 1, 2).open).toBe(false);
  });

  test("dismissing a closed alert changes nothing", () => {
    expect(dismissConfusion(quietAlert)).toBe(quietAlert);
  });
});

test("text says taps, and a topic only when there is one", () => {
  expect(confusionText(6)).toEqual({ title: '6 "Confused" taps in the last minute.' });
  expect(confusionText(1, "Base case")).toEqual({
    title: '1 "Confused" tap in the last minute.',
    detail: "Most asked about: Base case",
  });
});
