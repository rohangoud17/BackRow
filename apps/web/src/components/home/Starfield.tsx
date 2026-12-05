import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../../lib/motion";
import { AMBIENT_CHIPS } from "../../state/home";
import { REACTIONS } from "../../theme/reactions";
import { Icon } from "../ui";

interface Burst {
  id: number;
  x: number;
  y: number;
  reaction: number;
}

const BURST_MS = 1700;
const MAX_BURSTS = 15;

/**
 * The home page's backdrop: two parallax star layers, drifting example
 * questions and click bursts. All of it is decoration (aria-hidden, no
 * keyboard stops). Under reduced motion there is no parallax and no bursts,
 * and the chips are hidden by CSS rather than frozen mid-drift.
 */
export function Starfield() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [bursts, setBursts] = useState<Burst[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Set<number>());

  // Parallax writes two CSS variables straight to the element, once per
  // frame at most, so moving the mouse never re-renders React.
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    let frame = 0;
    let mx = 0;
    let my = 0;
    const onMove = (e: PointerEvent) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        el.style.setProperty("--px", mx.toFixed(3));
        el.style.setProperty("--py", my.toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
      el.style.removeProperty("--px");
      el.style.removeProperty("--py");
    };
  }, [reduced]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((t) => clearTimeout(t));
  }, []);

  const burst = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduced || e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    const id = nextId.current++;
    const b: Burst = {
      id,
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      reaction: Math.floor(Math.random() * REACTIONS.length),
    };
    setBursts((all) => [...all.slice(-(MAX_BURSTS - 1)), b]);
    // A timer, not animationend, so a burst can never get stuck on screen.
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      setBursts((all) => all.filter((x) => x.id !== id));
    }, BURST_MS);
    timers.current.add(t);
  };

  return (
    <div ref={ref} className="starfield" aria-hidden="true" onPointerDown={burst}>
      <div className="stars stars-a" />
      <div className="stars stars-b" />
      {AMBIENT_CHIPS.map((c) => (
        <span
          key={c.text}
          className="ambient-chip"
          style={{ left: `${c.x}%`, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}
        >
          {c.text}
        </span>
      ))}
      {bursts.map((b) => {
        const look = REACTIONS[b.reaction];
        return (
          <span key={b.id} className="burst" style={{ left: b.x, top: b.y, background: look.color }}>
            <Icon name={look.icon} size={20} strokeWidth={2.4} />
          </span>
        );
      })}
    </div>
  );
}
