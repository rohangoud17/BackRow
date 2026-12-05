import { useState } from "react";
import { loadSecrets, saveSecrets, type PresenterSecrets } from "../lib/presenterStore";
import { useBackrow } from "../lib/useBackrow";
import { useCourseDocs } from "../lib/useCourseDocs";
import { useProjectorBeacon } from "../lib/projectorChannel";
import { canVisit, courseLocked, defaultStep, type Step } from "../state/presenterFlow";
import { Button, IconButton, Link, ThemeToggle } from "../components/ui";
import { Stepper } from "../components/presenter/Stepper";
import { CourseStep } from "../components/presenter/CourseStep";
import { SessionStep } from "../components/presenter/SessionStep";
import { LiveConsole } from "../components/presenter/live/LiveConsole";
import "../styles/presenter.css";
import "../styles/live.css";
import "../styles/assistant.css";

export function Presenter() {
  const [secrets, setSecrets] = useState<PresenterSecrets>(() => loadSecrets());
  const [step, setStep] = useState<Step>(() => defaultStep(secrets));
  const [helpOpen, setHelpOpen] = useState(false);
  const update = (next: PresenterSecrets) => {
    setSecrets(next);
    saveSecrets(next);
  };
  const go = (s: Step) => {
    if (canVisit(s, secrets)) setStep(s);
  };

  const session = secrets.session;
  const docs = useCourseDocs(secrets.course);
  // Answers a projector tab with the session code (only the code: it's public).
  useProjectorBeacon(session?.sessionCode);
  const backrow = useBackrow(
    session ? { role: "presenter", sessionCode: session.sessionCode, presenterToken: session.presenterToken } : undefined
  );

  return (
    <div className="pr">
      <header className="pr-head">
        <div className="pr-head-in">
          <Link to="/" className="pr-brand">
            Backrow
          </Link>
          <Stepper step={step} secrets={secrets} onStep={go} />
          {step === "live" && session && (
            <>
              <Button
                variant="outline"
                size="sm"
                icon="screen"
                className="pr-projector"
                onClick={() => window.open("/present/screen", "_blank", "noopener")}
              >
                Open projector view
              </Button>
              <IconButton icon="keyboard" label="Keyboard shortcuts" onClick={() => setHelpOpen(true)} />
            </>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className={`pr-main${step === "live" ? " is-live" : ""}`}>
        {step === "course" && (
          <CourseStep
            secrets={secrets}
            update={update}
            docs={docs}
            locked={courseLocked(secrets)}
            onContinue={() => setStep("session")}
          />
        )}

        {step === "session" && (
          <SessionStep
            secrets={secrets}
            update={update}
            docs={docs.docs}
            onCreated={() => setStep("live")}
            onBack={() => setStep("course")}
            onLive={() => go("live")}
          />
        )}

        {step === "live" && session && (
          <LiveConsole
            {...backrow}
            session={session}
            courseName={docs.name ?? secrets.course?.name}
            readyDocs={docs.docs?.filter((d) => d.status === "ready").length}
            helpOpen={helpOpen}
            setHelpOpen={setHelpOpen}
            onNewSession={() => {
              update({ ...secrets, session: undefined });
              setStep("session");
            }}
          />
        )}
      </main>
    </div>
  );
}
