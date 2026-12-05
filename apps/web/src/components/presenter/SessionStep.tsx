import { useState } from "react";
import { createSession } from "@backrow/client";
import type { DocumentSummary } from "@backrow/shared";
import { HTTP_URL } from "../../lib/config";
import type { PresenterSecrets } from "../../lib/presenterStore";
import { assistantSummary } from "../../state/presenterFlow";
import { httpErrorText } from "../../state/text";
import { Button } from "../ui";

interface Props {
  secrets: PresenterSecrets;
  update: (next: PresenterSecrets) => void;
  docs?: DocumentSummary[];
  onCreated: () => void;
  onBack: () => void;
  onLive: () => void;
}

/**
 * Create the session. It starts in the lobby: students can join and wait,
 * and the presenter starts it from the Live step. There's no session title
 * field: the backend doesn't store one (plan gap 1).
 */
export function SessionStep({ secrets, update, docs, onCreated, onBack, onLive }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const session = secrets.session;
  const summary = assistantSummary(session && !session.withCourse ? undefined : secrets.course, docs);

  const create = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const s = await createSession(HTTP_URL, secrets.course);
      update({
        ...secrets,
        session: { sessionCode: s.sessionCode, presenterToken: s.presenterToken, withCourse: Boolean(s.courseId) },
      });
      onCreated();
    } catch (err) {
      setError(httpErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="pr-card" aria-labelledby="session-h">
      <h1 id="session-h" className="pr-h1">
        {session ? "Your session" : "Start a session"}
      </h1>
      <p className={summary.warn ? "pr-warn" : "pr-lead"}>{summary.text}</p>

      {session ? (
        <>
          <p className="pr-lead">
            Session <b className="pr-code-inline">{session.sessionCode}</b> is set up. Its join code, and the Start and
            End controls, are on the Live step.
          </p>
          <div className="pr-foot">
            <Button caps={false} onClick={onLive}>
              Go to live
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="pr-lead">
            Students can join as soon as it's created; they wait on a holding screen until you start it.
          </p>
          <div className="pr-foot">
            <Button caps={false} onClick={create} disabled={busy}>
              {busy ? "Creating…" : "Create session"}
            </Button>
            <Button variant="ghost" caps={false} onClick={onBack} disabled={busy}>
              Back to course material
            </Button>
          </div>
          {error && (
            <p className="pr-error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
