import { useState } from "react";
import { createSession } from "@backrow/client";
import { canTransitionSession, type SessionState } from "@backrow/shared";
import { HTTP_URL } from "../lib/config";
import { loadSecrets, saveSecrets, type PresenterSecrets } from "../lib/presenterStore";
import { navigate } from "../lib/router";
import { useBackrow } from "../lib/useBackrow";
import { httpErrorText } from "../state/text";
import { Card, NoticeLine, StatusPill } from "../components/common";
import { CoursePanel } from "../components/Course";
import { Questions } from "../components/Questions";
import { Poll } from "../components/Poll";
import { Reactions } from "../components/Reactions";
import { Insights } from "../components/Insights";

export function Presenter() {
  const [secrets, setSecrets] = useState<PresenterSecrets>(() => loadSecrets());
  const update = (next: PresenterSecrets) => {
    setSecrets(next);
    saveSecrets(next);
  };

  const session = secrets.session;
  const { state, dispatch, client } = useBackrow(
    session ? { role: "presenter", sessionCode: session.sessionCode, presenterToken: session.presenterToken } : undefined
  );

  return (
    <main className="presenter">
      <header className="topbar">
        <button className="link" onClick={() => navigate("/")} aria-label="Home">
          ←
        </button>
        <strong>Presenter</strong>
        {session && <StatusPill state={state} />}
      </header>
      <p className="meta secrets-note">
        Your creator key, course token and presenter token stay in this tab only (session storage) and are never put in
        a URL. Closing the tab forgets them.
      </p>

      <div className="grid">
        <div className="col">
          <SessionCard secrets={secrets} update={update} state={state.sessionState} fatal={state.fatal} client={client} joined={state.joined} />
          <CoursePanel secrets={secrets} update={update} locked={Boolean(session?.withCourse)} />
        </div>
        {session && (
          <div className="col">
            <NoticeLine state={state} area={["presenter", "general"]} onDismiss={() => dispatch({ type: "dismissNotice" })} />
            <Card title="Reactions">
              <Reactions state={state} dispatch={dispatch} client={client} readOnly />
            </Card>
            <Poll state={state} dispatch={dispatch} client={client} presenter />
            <Questions state={state} dispatch={dispatch} client={client} presenter />
            <Insights state={state} dispatch={dispatch} client={client} hasCourse={session.withCourse} />
          </div>
        )}
      </div>
    </main>
  );
}

const NEXT_STATE: Partial<Record<SessionState, { to: SessionState; label: string }>> = {
  lobby: { to: "active", label: "Start session" },
  active: { to: "closed", label: "End session" },
};

function SessionCard({
  secrets,
  update,
  state,
  fatal,
  client,
  joined,
}: {
  secrets: PresenterSecrets;
  update: (s: PresenterSecrets) => void;
  state?: SessionState;
  fatal?: string;
  client: ReturnType<typeof useBackrow>["client"];
  joined: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const session = secrets.session;

  const create = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const s = await createSession(HTTP_URL, secrets.course);
      update({
        ...secrets,
        session: { sessionCode: s.sessionCode, presenterToken: s.presenterToken, withCourse: Boolean(s.courseId) },
      });
    } catch (err) {
      setError(httpErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (!session) {
    return (
      <Card title="Session">
        <p className="meta">
          {secrets.course
            ? "The session will use the attached course for the assistant."
            : "No course attached: the session will run without the assistant. You can attach one below first."}
        </p>
        <button className="big" onClick={create} disabled={busy}>
          {busy ? "Creating…" : "Create session"}
        </button>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
      </Card>
    );
  }

  const link = `${window.location.origin}/join/${session.sessionCode}`;
  const next = state && NEXT_STATE[state];
  return (
    <Card title="Session">
      {fatal === "SESSION_NOT_FOUND" && (
        <p className="notice">This session no longer exists (sessions expire after a day). Start a new one.</p>
      )}
      <p className="meta">Students join at {window.location.host} with</p>
      <p className="big-code" aria-label="Join code">
        {session.sessionCode}
      </p>
      <div className="row">
        <button
          className="ghost"
          onClick={() => {
            navigator.clipboard?.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copied" : "Copy join link"}
        </button>
        {next && joined && canTransitionSession(state!, next.to) && (
          <button className={next.to === "closed" ? "danger" : ""} onClick={() => client.current?.setSessionState(next.to)}>
            {next.label}
          </button>
        )}
      </div>
      <p className="meta">
        State: <strong>{state ?? "…"}</strong>
        {session.withCourse ? " · assistant on" : " · no assistant"}
      </p>
      {(state === "closed" || fatal) && (
        <button onClick={() => update({ ...secrets, session: undefined })}>Start a new session</button>
      )}
    </Card>
  );
}
