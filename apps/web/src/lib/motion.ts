import { useEffect, useState } from "react";

/** Tracks a CSS media query. False where matchMedia doesn't exist. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof matchMedia === "function" && matchMedia(query).matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const mq = matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/**
 * Tracks the reduced-motion preference. CSS already switches animations off
 * (base.css); components use this to skip motion that's driven from script,
 * such as parallax, click bursts and smooth scrolling.
 */
export const useReducedMotion = (): boolean => useMediaQuery("(prefers-reduced-motion: reduce)");
