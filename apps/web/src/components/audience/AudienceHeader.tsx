import { connectionLabel, type RoomState } from "../../state/room";
import { Pill, ThemeToggle } from "../ui";

/**
 * Title, theme toggle and connection pill. The backend sends no session
 * title or course name to the audience (plan gap 1), so the title is the
 * code. "connected" counts every connection, presenter and projector
 * included (gap 3), so it doesn't say "students".
 *
 * The visible count changes constantly, so it isn't a live region; only
 * changes in the connection itself are announced.
 */
export function AudienceHeader({ code, state }: { code: string; state: RoomState }) {
  const conn = connectionLabel(state);
  const ok = conn.tone === "ok";
  return (
    <header className="aud-head">
      <div className="aud-title">
        <span className="aud-kicker">Live session</span>
        <h1 className="aud-code">
          <span className="vh">Session code </span>
          {code}
        </h1>
      </div>
      <div className="aud-head-actions">
        <ThemeToggle />
        <Pill tone={ok ? "live" : conn.tone === "warn" ? "warn" : "bad"} pulse={ok}>
          {ok ? `${state.memberCount} connected` : conn.text}
        </Pill>
        <span className="vh" role="status">
          {conn.text}
        </span>
      </div>
    </header>
  );
}
