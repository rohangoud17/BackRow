/**
 * The presenter's confusion alert: a spike detector over "Confused" taps.
 *
 * It fires when the room taps Confused at least `CONFUSED_ALERT_TAPS` times
 * within `CONFUSED_WINDOW_MS`. Once it has fired it stays quiet for
 * `CONFUSED_REARM_MS`, whether or not the presenter dismissed it, so a room
 * that stays confused doesn't nag. The counts are taps, not people (gap 4).
 * Pure: the console feeds it the tap count from the reaction window.
 */

export const CONFUSED_WINDOW_MS = 60_000;
export const CONFUSED_ALERT_TAPS = 5;
export const CONFUSED_REARM_MS = 5 * 60_000;

export interface ConfusionAlert {
  open: boolean;
  /** When it last fired. */
  firedAt?: number;
  /** Taps in the window, kept current while the alert is up. */
  taps: number;
}

export const quietAlert: ConfusionAlert = { open: false, taps: 0 };

export const armed = (a: ConfusionAlert, now: number): boolean =>
  a.firedAt === undefined || now - a.firedAt >= CONFUSED_REARM_MS;

export function checkConfusion(a: ConfusionAlert, now: number, taps: number): ConfusionAlert {
  if (a.open) return taps > a.taps ? { ...a, taps } : a;
  if (!armed(a, now) || taps < CONFUSED_ALERT_TAPS) return a;
  return { open: true, firedAt: now, taps };
}

export const dismissConfusion = (a: ConfusionAlert): ConfusionAlert => (a.open ? { ...a, open: false } : a);

/**
 * The alert's words. "Most asked about" appears only when the assistant's
 * insights have a shared topic (gap 4); nothing is guessed.
 */
export function confusionText(taps: number, topic?: string): { title: string; detail?: string } {
  const title = `${taps} "Confused" ${taps === 1 ? "tap" : "taps"} in the last minute.`;
  return topic ? { title, detail: `Most asked about: ${topic}` } : { title };
}
