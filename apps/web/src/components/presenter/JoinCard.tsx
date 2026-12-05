import { useState } from "react";
import type { BackrowClient } from "@backrow/client";
import type { SessionState } from "@backrow/shared";
import { joinLink, liveAction, liveNote } from "../../state/presenterFlow";
import { ConfirmDialog, Icon, useToast } from "../ui";

interface Props {
  code: string;
  state?: SessionState;
  fatal?: string;
  joined: boolean;
  memberCount: number;
  withCourse: boolean;
  client: React.RefObject<BackrowClient | null>;
  onNewSession: () => void;
}

/** The big join code, Copy link, and the session's one lifecycle button. */
export function JoinCard({ code, state, fatal, joined, memberCount, withCourse, client, onNewSession }: Props) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const link = joinLink(window.location.origin, code);
  const action = liveAction(state, joined);
  const over = state === "closed" || Boolean(fatal);

  const copy = () =>
    navigator.clipboard?.writeText(link).then(
      () => toast("Join link copied"),
      () => toast(`Couldn't copy. The link is ${link}`)
    );

  return (
    <section className="pr-join" aria-label="Join details">
      <span className="pr-join-at">Join at {window.location.host}</span>
      <span className="pr-join-code" aria-label={`Join code ${code.split("").join(" ")}`}>
        {code}
      </span>
      <div className="pr-join-actions">
        <button type="button" className="pr-join-btn" onClick={copy}>
          <Icon name="copy" size={16} />
          Copy link
        </button>
        {action && (
          <button
            type="button"
            className={`pr-join-btn ${action.to === "closed" ? "is-end" : "is-start"}`}
            onClick={() => (action.confirm ? setConfirming(true) : client.current?.setSessionState(action.to))}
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

      <ConfirmDialog
        open={confirming}
        title="End this session?"
        confirmLabel="End session"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          client.current?.setSessionState("closed");
          setConfirming(false);
        }}
      >
        <p>
          Ending is final. Students can no longer ask, vote, react or use the assistant, and the session can't be
          restarted. You'd need a new session with a new code.
        </p>
      </ConfirmDialog>
    </section>
  );
}
