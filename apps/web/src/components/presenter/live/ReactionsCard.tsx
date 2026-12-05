import { useEffect, useRef, useState } from "react";
import { REACTIONS } from "../../../theme/reactions";
import { reactionBars } from "../../../state/reactionWindow";
import { Icon } from "../../ui";

/**
 * Reactions in the last 5 minutes, as bars sized against the busiest one.
 * Taps, not people (gap 4). The numbers carry the value; bars are decoration.
 */
export function ReactionsCard({ counts, reduced }: { counts: readonly number[]; reduced: boolean }) {
  const bars = reactionBars(counts, REACTIONS.length);
  const total = bars.reduce((n, b) => n + b.count, 0);

  // Pop the number that just went up.
  const prev = useRef<readonly number[]>(counts);
  const [bumped, setBumped] = useState<number[]>([]);
  useEffect(() => {
    const up = counts.map((n, i) => (n > (prev.current[i] ?? 0) ? i : -1)).filter((i) => i >= 0);
    prev.current = counts;
    if (!up.length || reduced) return;
    setBumped(up);
    const t = setTimeout(() => setBumped([]), 400);
    return () => clearTimeout(t);
  }, [counts, reduced]);

  return (
    <section className="lv-card" aria-labelledby="lv-react-h">
      <header className="lv-head">
        <h2 id="lv-react-h" className="lv-title">
          Reactions, last 5 min
        </h2>
        <span className="lv-meta">{total === 1 ? "1 tap" : `${total} taps`}</span>
      </header>
      <ul className="lv-bars">
        {bars.map((b) => {
          const look = REACTIONS[b.index];
          return (
            <li key={b.index} className="lv-bar-row">
              <span className="lv-bar-label" style={{ color: look.color }}>
                <Icon name={look.icon} size={16} strokeWidth={2.2} />
                <span className="lv-bar-name">{look.label}</span>
              </span>
              <span className="lv-bar" aria-hidden="true">
                <span className="lv-bar-fill" style={{ width: `${Math.round(b.share * 100)}%`, background: look.color }} />
              </span>
              <span className={`lv-bar-n${bumped.includes(b.index) ? " is-bumped" : ""}`}>{b.count}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
