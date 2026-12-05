/**
 * Reactions over a recent window, from the server's running totals.
 *
 * The server only sends cumulative totals per reaction (no timestamps, no
 * per-tap events), so the console samples the totals whenever they change and
 * answers "how many taps in the last N minutes" as the latest totals minus the
 * totals as they stood N minutes ago. The first totals this tab sees are a
 * baseline: taps from before the console was open never count as recent.
 *
 * Counts are taps, not people (gap 4): one person can tap many times.
 */

export const REACTION_WINDOW_MS = 5 * 60_000;

export interface Sample {
  t: number;
  totals: readonly number[];
}

export interface ReactionWindow {
  samples: readonly Sample[];
}

export const emptyWindow: ReactionWindow = { samples: [] };

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((n, i) => n === b[i]);

/**
 * Record the totals seen at `t`. Unchanged totals add nothing. Samples older
 * than `keepMs` are dropped, except the newest of them, which is what the
 * totals were at the start of the window.
 */
export function observe(w: ReactionWindow, t: number, totals: readonly number[], keepMs = REACTION_WINDOW_MS): ReactionWindow {
  const last = w.samples[w.samples.length - 1];
  const samples = last && same(last.totals, totals) ? w.samples : [...w.samples, { t, totals: [...totals] }];
  const cutoff = t - keepMs;
  let firstKept = 0;
  while (firstKept + 1 < samples.length && samples[firstKept + 1].t <= cutoff) firstKept++;
  return firstKept === 0 && samples === w.samples ? w : { samples: samples.slice(firstKept) };
}

/** Taps per reaction in the `windowMs` before `now`. All zero until something changes. */
export function countsSince(w: ReactionWindow, now: number, windowMs = REACTION_WINDOW_MS): number[] {
  const { samples } = w;
  if (samples.length === 0) return [];
  const latest = samples[samples.length - 1].totals;
  const cutoff = now - windowMs;
  let base = samples[0];
  for (const s of samples) {
    if (s.t <= cutoff) base = s;
    else break;
  }
  return latest.map((n, i) => Math.max(0, n - (base.totals[i] ?? 0)));
}

export interface ReactionBar {
  index: number;
  count: number;
  /** Bar length, 0–1, relative to the busiest reaction (the design's chart). */
  share: number;
}

/** One row per reaction, in the backend's order, sized against the busiest. */
export function reactionBars(counts: readonly number[], size: number): ReactionBar[] {
  const max = Math.max(0, ...counts);
  return Array.from({ length: size }, (_, index) => {
    const count = counts[index] ?? 0;
    return { index, count, share: max ? count / max : 0 };
  });
}
