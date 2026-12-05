/**
 * Small hooks for the presenter's live console. The logic they feed is pure
 * and tested in state/ (reactionWindow, confusion); these only wire it to
 * time, the room state, and page visibility.
 */
import { useEffect, useRef, useState } from "react";
import type { BackrowClient } from "@backrow/client";
import { QUESTIONS_SETTLE_MS } from "../state/room";
import { emptyWindow, observe, type ReactionWindow } from "../state/reactionWindow";

/** The current time, updated every `ms`. */
export function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/**
 * Samples the reaction totals into a window. The first totals after joining
 * are the baseline: either the server's snapshot, or, if none comes (the
 * server skips it when there are no reactions yet), the totals as they stand
 * a moment after joining. Same settle rule as the question list (gap 15).
 */
export function useReactionWindow(totals: readonly number[], joined: boolean): ReactionWindow {
  const [win, setWin] = useState<ReactionWindow>(emptyWindow);
  const latest = useRef(totals);
  latest.current = totals;

  useEffect(() => {
    if (!joined) return;
    const t = setTimeout(() => setWin((w) => (w.samples.length ? w : observe(w, Date.now(), latest.current))), QUESTIONS_SETTLE_MS);
    return () => clearTimeout(t);
  }, [joined]);

  // Only a new totals frame is a sample. Joining alone isn't: at that moment
  // the totals are still the empty initial ones, and taking them as the
  // baseline would count the server's snapshot (sent just after) as fresh taps.
  const seen = useRef(totals);
  useEffect(() => {
    const changed = totals !== seen.current;
    seen.current = totals;
    if (!joined || !changed) return;
    setWin((w) => observe(w, Date.now(), totals));
  }, [totals, joined]);

  return win;
}

/** Re-ask for insights this often while the console is visible (gap 12). */
export const INSIGHTS_REFRESH_MS = 30_000;

/**
 * Insights are pull-only. Ask once on joining, then every 30 s, but only
 * while the tab is visible; coming back to the tab asks at once.
 */
export function useInsightsRefresh(client: React.RefObject<BackrowClient | null>, enabled: boolean): () => void {
  const refresh = () => {
    client.current?.getAssistantInsights();
  };
  const ref = useRef(refresh);
  ref.current = refresh;

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      ref.current();
      clearInterval(timer);
      timer = setInterval(() => ref.current(), INSIGHTS_REFRESH_MS);
    };
    const onVisibility = () => {
      if (document.hidden) clearInterval(timer);
      else start();
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  return refresh;
}

/** A boolean kept in sessionStorage (UI state only; nothing secret). */
export function useSessionFlag(key: string, initial: boolean): [boolean, (v: boolean) => void] {
  const [v, setV] = useState(() => {
    try {
      const s = sessionStorage.getItem(key);
      return s === null ? initial : s === "1";
    } catch {
      return initial;
    }
  });
  const set = (next: boolean) => {
    setV(next);
    try {
      sessionStorage.setItem(key, next ? "1" : "0");
    } catch {
      // Storage blocked: the choice lasts until reload.
    }
  };
  return [v, set];
}
