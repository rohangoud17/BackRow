import type { RoomState } from "../../../state/room";

interface Props {
  insights: RoomState["insights"];
  hasCourse: boolean;
  joined: boolean;
  updatedAt?: number;
  onRefresh: () => void;
}

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Counts and shared topics only, never who asked. Refreshes every 30 s while visible (gap 12). */
export function InsightsCard({ insights: i, hasCourse, joined, updatedAt, onRefresh }: Props) {
  return (
    <section className="lv-card" aria-labelledby="lv-ins-h">
      <header className="lv-head">
        <h2 id="lv-ins-h" className="lv-title">
          Assistant insights
        </h2>
        {hasCourse && (
          <button type="button" className="lv-btn lv-btn-sm" onClick={onRefresh} disabled={!joined}>
            Refresh
          </button>
        )}
      </header>
      {!hasCourse ? (
        <p className="lv-empty">No course material in this session, so there's no assistant activity.</p>
      ) : !i ? (
        <p className="lv-empty">Loading…</p>
      ) : (
        <>
          <div className="lv-stats">
            <Stat n={i.asked} label="asked" />
            <Stat n={i.answered} label="answered" />
            <Stat n={i.notFound} label="not in material" />
          </div>
          {(i.failed > 0 || i.inProgress > 0) && (
            <p className="lv-meta">
              {[i.inProgress > 0 && `${i.inProgress} in progress`, i.failed > 0 && `${i.failed} failed`].filter(Boolean).join(" · ")}
            </p>
          )}
          <span className="lv-kicker">Asked by several students</span>
          {i.topics.length === 0 ? (
            <p className="lv-empty">Nothing yet. A question shows here once two or more students ask it.</p>
          ) : (
            <ol className="lv-topics">
              {i.topics.map((t, n) => (
                <li key={t.question} className={n === 0 ? "is-top" : undefined}>
                  <span>{t.question}</span>
                  <b>×{t.count}</b>
                </li>
              ))}
            </ol>
          )}
          {updatedAt !== undefined && <p className="lv-meta">Updated {time(updatedAt)}</p>}
        </>
      )}
    </section>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <div className="lv-stat">
    <span className="lv-stat-n">{n}</span>
    <span className="lv-stat-label">{label}</span>
  </div>
);
