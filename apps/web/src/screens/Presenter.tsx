import { useState } from "react";
import { loadSecrets, saveSecrets, type PresenterSecrets } from "../lib/presenterStore";
import { useBackrow } from "../lib/useBackrow";
import { useCourseDocs } from "../lib/useCourseDocs";
import { canVisit, courseLocked, defaultStep, type Step } from "../state/presenterFlow";
import { Link, ThemeToggle } from "../components/ui";
import { Stepper } from "../components/presenter/Stepper";
import { CourseStep } from "../components/presenter/CourseStep";
import { SessionStep } from "../components/presenter/SessionStep";
import { JoinCard } from "../components/presenter/JoinCard";
// The live console below the join card is still the pre-redesign one; it's
// redesigned in session 7.
import { Card, NoticeLine } from "../components/common";
import { Questions } from "../components/Questions";
import { Poll } from "../components/Poll";
import { Reactions } from "../components/Reactions";
import { Insights } from "../components/Insights";
import "../styles/presenter.css";

export function Presenter() {
  const [secrets, setSecrets] = useState<PresenterSecrets>(() => loadSecrets());
  const [step, setStep] = useState<Step>(() => defaultStep(secrets));
  const update = (next: PresenterSecrets) => {
    setSecrets(next);
    saveSecrets(next);
  };
  const go = (s: Step) => {
    if (canVisit(s, secrets)) setStep(s);
  };

  const session = secrets.session;
  const docs = useCourseDocs(secrets.course);
  const { state, dispatch, client } = useBackrow(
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
          <ThemeToggle />
        </div>
      </header>

      <main className="pr-main">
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
          <div className="pr-live">
            <div className="pr-live-side">
              <JoinCard
                code={session.sessionCode}
                state={state.sessionState}
                fatal={state.fatal}
                joined={state.joined}
                memberCount={state.memberCount}
                withCourse={session.withCourse}
                client={client}
                onNewSession={() => {
                  update({ ...secrets, session: undefined });
                  setStep("session");
                }}
              />
              <Card title="Reactions">
                <Reactions state={state} dispatch={dispatch} client={client} readOnly />
              </Card>
            </div>
            <div className="pr-live-main legacy">
              <NoticeLine state={state} area={["presenter", "general"]} onDismiss={() => dispatch({ type: "dismissNotice" })} />
              <Poll state={state} dispatch={dispatch} client={client} presenter />
              <Questions state={state} dispatch={dispatch} client={client} presenter />
              <Insights state={state} dispatch={dispatch} client={client} hasCourse={session.withCourse} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
