/**
 * Hooks for a big shared screen: FLIP re-sorting, a cursor that gets out of
 * the way, and fullscreen.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flipOffsets } from "../state/projector";

const FLIP_MS = 450;

/**
 * Animate `[data-flip="id"]` children from where they were to where they are
 * now whenever `order` changes. offsetTop ignores transforms, so a row caught
 * mid-glide still measures its real place. Off under reduced motion.
 */
export function useFlip(ref: RefObject<HTMLElement | null>, order: string, reduced: boolean) {
  const last = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const now = new Map(nodes.map((n) => [n.dataset.flip!, n.offsetTop]));
    if (!reduced && typeof nodes[0]?.animate === "function") {
      const off = flipOffsets(last.current, now);
      for (const n of nodes) {
        const dy = off.get(n.dataset.flip!);
        if (dy) {
          n.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
            duration: FLIP_MS,
            easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          });
        }
      }
    }
    last.current = now;
  }, [ref, order, reduced]);
}

/** After this long without the mouse moving, the pointer hides. */
export const IDLE_CURSOR_MS = 2500;

/** True once the mouse has been still for IDLE_CURSOR_MS. Any movement wakes it. */
export function useIdleCursor(ms = IDLE_CURSOR_MS): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t = setTimeout(() => setIdle(true), ms);
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), ms);
    };
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, [ms]);
  return idle;
}

/** Fullscreen for the whole page, where the browser allows it. */
export function useFullscreen() {
  const supported = typeof document !== "undefined" && Boolean(document.fullscreenEnabled);
  const [on, setOn] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setOn(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggle = useCallback(() => {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    p?.catch(() => {
      // Refused (no user gesture, or blocked by policy): nothing to undo.
    });
  }, []);
  return { supported, on, toggle };
}
