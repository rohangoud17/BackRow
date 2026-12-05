import type { Question } from "../../../state/room";
import type { Activity } from "../../../state/activity";
import { questionAge } from "../../../state/audienceUi";
import { isNew, questionActions, questionsSummary, type Arrivals, type ModAction } from "../../../state/moderation";
import { Tag } from "../../ui";

interface Props {
  ordered: Question[];
  all: Question[];
  arrivals: Arrivals;
  activity: Activity;
  now: number;
  joined: boolean;
  selected?: string;
  onSelect: (id: string) => void;
  onModerate: (q: Question, action: ModAction) => void;
}

/**
 * Moderation list. A question that arrived while the console was open slides
 * in with a NEW tag for a minute; a count that changes ticks. Hidden questions
 * sink to the bottom, dimmed. J/K move the selection, M and H act on it.
 */
export function QuestionsCard({ ordered, all, arrivals, activity, now, joined, selected, onSelect, onModerate }: Props) {
  return (
    <section className="lv-card lv-questions" aria-labelledby="lv-q-h">
      <header className="lv-head">
        <h2 id="lv-q-h" className="lv-title">
          Questions
        </h2>
        <span className="lv-meta">{questionsSummary(all)}</span>
      </header>
      {ordered.length === 0 ? (
        <p className="lv-empty">No questions yet. Students ask from their phones, anonymously.</p>
      ) : (
        <ol className="lv-qlist" aria-label="Questions, most votes first">
          {ordered.map((q) => {
            const a = questionActions(q);
            const fresh = isNew(arrivals, q.questionId, now);
            const votes = `${q.upvotes} ${q.upvotes === 1 ? "vote" : "votes"}`;
            return (
              <li
                key={q.questionId}
                data-qid={q.questionId}
                tabIndex={-1}
                className={[
                  "lv-q",
                  `is-${q.state}`,
                  activity.fresh.includes(q.questionId) && "is-fresh",
                  selected === q.questionId && "is-selected",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onFocus={(e) => {
                  if (e.target === e.currentTarget) onSelect(q.questionId);
                }}
              >
                <div className="lv-q-top">
                  <span className={`lv-q-votes${activity.bumped.includes(q.questionId) ? " is-bumped" : ""}`} aria-hidden="true">
                    {q.upvotes}
                  </span>
                  <p className="lv-q-text">
                    <span className="vh">{votes}: </span>
                    {q.text}
                    {fresh && (
                      <>
                        {" "}
                        <Tag tone="accent" caps>
                          New
                        </Tag>
                      </>
                    )}
                  </p>
                </div>
                <div className="lv-q-actions">
                  <button
                    type="button"
                    className={`lv-btn lv-btn-sm${a.answer.pressed ? " is-answered" : ""}`}
                    aria-pressed={a.answer.pressed}
                    disabled={!joined || a.answer.disabled}
                    onClick={() => onModerate(q, a.answer.action)}
                  >
                    {a.answer.label}
                  </button>
                  <button type="button" className="lv-btn lv-btn-sm" disabled={!joined} onClick={() => onModerate(q, a.hide.action)}>
                    {a.hide.label}
                  </button>
                  {q.state === "hidden" && <span className="lv-meta">Hidden from students</span>}
                  <span className="lv-q-age">{questionAge(q.askedAt, now)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
