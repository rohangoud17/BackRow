import type { PresenterSecrets } from "../../lib/presenterStore";
import { canVisit, stepMark, STEPS, type Step } from "../../state/presenterFlow";
import { Icon } from "../ui";

/** Course material → Session → Live. Live stays disabled until a session exists. */
export function Stepper({ step, secrets, onStep }: { step: Step; secrets: PresenterSecrets; onStep: (s: Step) => void }) {
  return (
    <nav className="pr-steps" aria-label="Setup steps">
      <ol>
        {STEPS.map((s, i) => {
          const mark = stepMark(s.id, step, secrets);
          return (
            <li key={s.id}>
              <button
                type="button"
                className={`pr-step is-${mark}`}
                aria-current={mark === "current" ? "step" : undefined}
                disabled={!canVisit(s.id, secrets)}
                title={mark === "locked" ? "Create a session first" : undefined}
                onClick={() => onStep(s.id)}
              >
                <span className="pr-step-dot" aria-hidden="true">
                  {mark === "done" ? <Icon name="check" size={14} strokeWidth={3} /> : i + 1}
                </span>
                {s.label}
                {mark === "done" && <span className="vh"> (done)</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
