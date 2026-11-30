import { useEffect } from "react";
import { connectionLabel, type NoticeArea, type RoomState } from "../state/room";
import { ERROR_TEXT } from "../state/text";

export function StatusPill({ state }: { state: RoomState }) {
  const { tone, text } = connectionLabel(state);
  return (
    <span className={`pill pill-${tone}`} role="status" aria-live="polite">
      <span className="dot" aria-hidden />
      {text}
      {state.joined && state.memberCount > 0 && <span className="muted"> · {state.memberCount} here</span>}
    </span>
  );
}

/** Shows the room's current notice if it belongs to this area, and clears it after a while. */
export function NoticeLine({
  state,
  area,
  onDismiss,
}: {
  state: RoomState;
  area: NoticeArea | NoticeArea[];
  onDismiss: () => void;
}) {
  const n = state.notice;
  const mine = n && ([] as NoticeArea[]).concat(area).includes(n.area);
  useEffect(() => {
    if (!mine) return;
    const t = setTimeout(onDismiss, 6000);
    return () => clearTimeout(t);
  }, [mine, n?.id, onDismiss]);
  if (!mine) return null;
  return (
    <p className="notice" role="alert">
      {ERROR_TEXT[n.code] ?? n.message}
      <button className="link" onClick={onDismiss} aria-label="Dismiss">
        ×
      </button>
    </p>
  );
}

export function Card({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="card">
      <header className="card-head">
        <h2>{title}</h2>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="empty">{children}</p>;
}
