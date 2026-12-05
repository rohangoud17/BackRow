import { useEffect, useState } from "react";
import { MAX_POLL_OPTION, MAX_POLL_OPTIONS, MAX_POLL_QUESTION, MIN_POLL_OPTIONS } from "@backrow/shared";
import { draftProblem, type PresenterPollView } from "../../../state/moderation";
import { Tag } from "../../ui";

interface Props {
  view?: PresenterPollView;
  pollId?: string;
  joined: boolean;
  onCreate: (question: string, options: string[]) => boolean;
  onStep: () => void;
}

/**
 * Draft → Open → Closed → New poll. Bars update live while it's open; the
 * leader is drawn in the primary color.
 */
export function PollCard({ view, pollId, joined, onCreate, onStep }: Props) {
  const [composing, setComposing] = useState(false);
  // A new poll (the draft just created) replaces the composer.
  useEffect(() => setComposing(false), [pollId]);
  const showComposer = !view || composing;

  return (
    <section className="lv-card" aria-labelledby="lv-poll-h">
      <header className="lv-head">
        <h2 id="lv-poll-h" className="lv-title">
          Poll
        </h2>
        {view && !composing && (
          <Tag tone={view.status === "open" ? "green" : "neutral"} caps>
            {view.tag}
          </Tag>
        )}
      </header>

      {showComposer ? (
        <Composer joined={joined} onCreate={onCreate} onCancel={view ? () => setComposing(false) : undefined} />
      ) : (
        <>
          <p className="lv-poll-q">{view.question}</p>
          {view.showBars && <span className="lv-meta">{view.total === 1 ? "1 vote" : `${view.total} votes`}</span>}
          <ul className="lv-poll-opts">
            {view.options.map((o, i) => (
              <li key={i}>
                <div className="lv-poll-row">
                  <span>{o.label}</span>
                  {view.showBars && (
                    <span className="lv-poll-n">
                      {o.pct}% <span className="lv-meta">({o.count})</span>
                    </span>
                  )}
                </div>
                {view.showBars && (
                  <span className="lv-bar" aria-hidden="true">
                    <span className={`lv-bar-fill${o.leading ? " is-lead" : ""}`} style={{ width: `${o.pct}%` }} />
                  </span>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className={`lv-btn lv-btn-block${view.next.kind === "close" ? "" : " lv-btn-primary"}`}
            disabled={!joined && view.next.kind !== "new"}
            onClick={() => (view.next.kind === "new" ? setComposing(true) : onStep())}
          >
            {view.next.label}
          </button>
          {view.status === "closed" && <p className="lv-meta">Final results are on every phone.</p>}
        </>
      )}
    </section>
  );
}

function Composer({
  joined,
  onCreate,
  onCancel,
}: {
  joined: boolean;
  onCreate: (q: string, o: string[]) => boolean;
  onCancel?: () => void;
}) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [tried, setTried] = useState(false);
  const problem = draftProblem(question, options, MIN_POLL_OPTIONS);

  return (
    <form
      className="lv-compose"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (problem || !joined) return;
        const filled = options.map((o) => o.trim()).filter(Boolean);
        if (onCreate(question.trim(), filled)) {
          setQuestion("");
          setOptions(["", ""]);
          setTried(false);
        }
      }}
    >
      <label className="field-label" htmlFor="lv-poll-question">
        Question
      </label>
      <input
        id="lv-poll-question"
        className="input"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        maxLength={MAX_POLL_QUESTION}
        autoComplete="off"
      />
      <fieldset className="lv-compose-opts">
        <legend className="field-label">Options</legend>
        {options.map((o, i) => (
          <div key={i} className="lv-compose-row">
            <input
              className="input"
              value={o}
              aria-label={`Option ${i + 1}`}
              onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
              maxLength={MAX_POLL_OPTION}
              autoComplete="off"
            />
            {options.length > MIN_POLL_OPTIONS && (
              <button
                type="button"
                className="lv-btn lv-btn-sm"
                aria-label={`Remove option ${i + 1}`}
                onClick={() => setOptions(options.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </fieldset>
      {tried && problem && (
        <p className="lv-error" role="alert">
          {problem}
        </p>
      )}
      <div className="lv-compose-actions">
        <button
          type="button"
          className="lv-btn lv-btn-sm"
          disabled={options.length >= MAX_POLL_OPTIONS}
          onClick={() => setOptions([...options, ""])}
        >
          Add option
        </button>
        <span className="lv-grow" />
        {onCancel && (
          <button type="button" className="lv-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="lv-btn lv-btn-primary" disabled={!joined}>
          Create draft
        </button>
      </div>
      <p className="lv-meta">A draft isn't shown to students until you launch it.</p>
    </form>
  );
}
