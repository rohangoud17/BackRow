import type { SessionState } from "@backrow/shared";
import { liveAction, liveNote } from "../../state/presenterFlow";
import { Icon } from "../ui";

interface Props {
  code: string;
  state?: SessionState;
  fatal?: string;
  joined: boolean;
  memberCount: number;
  withCourse: boolean;
  onCopy: () => void;
  /** Start right away; End asks first (the console owns the dialog). */
  onLifecycle: (to: SessionState, confirm: boolean) => void;
  onNewSession: () => void;
}

/** The big join code, Copy link, and the session's one lifecycle button. */
export function JoinCard({ code, state, fatal, joined, memberCount, withCourse, onCopy, onLifecycle, onNewSession }: Props) {
  const action = liveAction(state, joined);
  const over = state === "closed" || Boolean(fatal);

  return (
    <section className="pr-join" aria-label="Join details">
      <span className="pr-join-at">Join at {window.location.host}</span>
      {/* aria-label is ignored on a plain span, so the spelled-out code is hidden text instead. */}
      <span className="pr-join-code">
        <span aria-hidden="true">{code}</span>
        <span className="vh">Join code {code.split("").join(" ")}</span>
      </span>
      <div className="pr-join-actions">
        <button type="button" className="pr-join-btn" onClick={onCopy}>
          <Icon name="copy" size={16} />
          Copy link
        </button>
        {action && (
          <button
            type="button"
            className={`pr-join-btn ${action.to === "closed" ? "is-end" : "is-start"}`}
            onClick={() => onLifecycle(action.to, action.confirm)}
          >
            {action.label}
          </button>
        )}
        {over && (
          <button type="button" className="pr-join-btn" onClick={onNewSession}>
            Start a new session
          </button>
        )}
      </div>
      <span className="pr-join-note" role="status">
        {liveNote(state, fatal, joined, memberCount)}
        {!over && (withCourse ? " · Assistant on" : " · No assistant")}
      </span>
    </section>
  );
}
