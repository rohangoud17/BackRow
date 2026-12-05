import { useEffect, useRef } from "react";
import type { BackrowClient } from "@backrow/client";
import type { RoomAction, RoomState } from "../../state/room";
import { floatLeft } from "../../state/audienceUi";
import { REACTIONS } from "../../theme/reactions";
import { Icon } from "../ui";

const FLOAT_MS = 1700;

interface DockProps {
  state: RoomState;
  client: React.RefObject<BackrowClient | null>;
}

/**
 * One button per backend reaction. The client throttles taps to the server's
 * cooldown, and the counts shown are always the server's totals.
 */
export function ReactionDock({ state, client }: DockProps) {
  return (
    <section className="aud-dock" aria-label="Reactions">
      {REACTIONS.map((r, i) => {
        const n = state.reactionTotals[i] ?? 0;
        return (
          <button
            key={i}
            type="button"
            className="aud-react"
            style={{ "--react": r.color } as React.CSSProperties}
            disabled={!state.joined}
            title={r.label}
            onClick={() => client.current?.react(i)}
          >
            <Icon name={r.icon} size={18} strokeWidth={2.2} />
            {/* The name is the label then the visible count ("Got it 12"), so it contains what's on screen (WCAG 2.5.3). */}
            <span className="vh">{r.label} </span>
            <span className="aud-react-n">{n > 999 ? `${Math.floor(n / 1000)}k` : n}</span>
          </button>
        );
      })}
    </section>
  );
}

interface FloatsProps {
  bursts: RoomState["bursts"];
  dispatch: (a: RoomAction) => void;
  reduced: boolean;
}

/**
 * Reactions from the whole room floating up over the dock. Each is removed on
 * a timer, not on animationend, so none get stuck under reduced motion (when
 * nothing is drawn at all).
 */
export function ReactionFloats({ bursts, dispatch, reduced }: FloatsProps) {
  const scheduled = useRef(new Map<number, number>());
  useEffect(() => {
    for (const b of bursts) {
      if (scheduled.current.has(b.id)) continue;
      const t = window.setTimeout(() => {
        scheduled.current.delete(b.id);
        dispatch({ type: "burstDone", id: b.id });
      }, reduced ? 0 : FLOAT_MS);
      scheduled.current.set(b.id, t);
    }
  }, [bursts, dispatch, reduced]);
  useEffect(() => {
    const pending = scheduled.current;
    return () => pending.forEach((t) => clearTimeout(t));
  }, []);

  if (reduced) return null;
  return (
    <div className="aud-floats" aria-hidden="true">
      {bursts.map((b) => {
        const r = REACTIONS[b.index];
        if (!r) return null;
        return (
          <span key={b.id} className="aud-float" style={{ left: `${floatLeft(b.index, b.id)}%`, background: r.color }}>
            <Icon name={r.icon} size={18} strokeWidth={2.4} />
          </span>
        );
      })}
    </div>
  );
}
