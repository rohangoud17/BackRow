import { useEffect, useRef, useState } from "react";
import type { BackrowClient } from "@backrow/client";
import { MAX_QUESTION_LENGTH } from "@backrow/shared";
import type { RoomAction, RoomState, Question } from "../../state/room";
import type { Activity } from "../../state/activity";
import { questionAge, sortForAudience, type Sort } from "../../state/audienceUi";
import { ERROR_TEXT } from "../../state/text";
import { Button, Icon, Notice, Tag, useToast } from "../ui";

interface Props {
  state: RoomState;
  questions: Question[];
  dispatch: (a: RoomAction) => void;
  client: React.RefObject<BackrowClient | null>;
  sort: Sort;
  onSort: (s: Sort) => void;
  activity: Activity;
  now: number;
}

/**
 * The server doesn't confirm a posted question to its sender (it broadcasts
 * the question to everyone, with no owner marker). So "Posted" waits this
 * long, and is dropped if a Q&A error (such as RATE_LIMITED) arrives first.
 */
const POST_CONFIRM_MS = 1200;

const SORTS: { id: Sort; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "new", label: "Newest" },
];

export function QuestionsPanel({ state, questions, dispatch, client, sort, onSort, activity, now }: Props) {
  const toast = useToast();
  const [draft, setDraft] = useState("");
  const pending = useRef<{ text: string; timer: number }>(undefined);
  const text = draft.trim();
  const canPost = state.joined && text.length > 0;

  // A Q&A error right after posting means it didn't go through: drop the
  // "Posted" toast and give the text back so it isn't lost.
  const notice = state.notice?.area === "qa" ? state.notice : undefined;
  useEffect(() => {
    const p = pending.current;
    if (!notice || !p) return;
    clearTimeout(p.timer);
    pending.current = undefined;
    setDraft((d) => d || p.text);
  }, [notice]);
  useEffect(() => () => clearTimeout(pending.current?.timer), []);

  const post = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost || !client.current?.askQuestion(text)) return;
    setDraft("");
    onSort("new");
    clearTimeout(pending.current?.timer);
    const timer = window.setTimeout(() => {
      pending.current = undefined;
      toast("Posted anonymously");
    }, POST_CONFIRM_MS);
    pending.current = { text, timer };
  };

  const ordered = sortForAudience(questions, sort);
  const left = MAX_QUESTION_LENGTH - draft.length;

  return (
    <div className="aud-panel">
      <form className="aud-composer" onSubmit={post}>
        <label htmlFor="q-input" className="vh">
          Ask a question
        </label>
        <div className="aud-composer-row">
          <input
            id="q-input"
            className="input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={MAX_QUESTION_LENGTH}
            placeholder="Ask anonymously…"
            autoComplete="off"
            enterKeyHint="send"
            aria-describedby={draft ? "q-left" : undefined}
          />
          <Button type="submit" disabled={!canPost} caps={false}>
            Post
          </Button>
        </div>
        {draft && (
          <span id="q-left" className={`aud-chars${left <= 50 ? " is-low" : ""}`}>
            {left} characters left
          </span>
        )}
      </form>

      {notice && (
        <Notice id={notice.id} text={ERROR_TEXT[notice.code] ?? notice.message} onDismiss={() => dispatch({ type: "dismissNotice" })} />
      )}

      <div className="aud-sort" role="group" aria-label="Sort questions">
        {SORTS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`aud-sort-btn${sort === s.id ? " is-on" : ""}`}
            aria-pressed={sort === s.id}
            onClick={() => onSort(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {ordered.length === 0 ? (
        <p className="aud-empty">No questions yet. Ask the first one: it's anonymous.</p>
      ) : (
        <ol className="aud-questions" aria-label="Questions">
          {ordered.map((q) => (
            <QuestionCard
              key={q.questionId}
              q={q}
              upvoted={state.upvoted.includes(q.questionId)}
              joined={state.joined}
              fresh={activity.fresh.includes(q.questionId)}
              bumped={activity.bumped.includes(q.questionId)}
              age={questionAge(q.askedAt, now)}
              onUpvote={() => {
                if (client.current?.upvoteQuestion(q.questionId)) {
                  dispatch({ type: "upvoted", questionId: q.questionId });
                  toast("Upvoted");
                }
              }}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

interface CardProps {
  q: Question;
  upvoted: boolean;
  joined: boolean;
  fresh: boolean;
  bumped: boolean;
  age: string;
  onUpvote: () => void;
}

function QuestionCard({ q, upvoted, joined, fresh, bumped, age, onUpvote }: CardProps) {
  const votes = `${q.upvotes} ${q.upvotes === 1 ? "vote" : "votes"}`;
  return (
    <li className={`aud-q${fresh ? " is-fresh" : ""}${q.state === "answered" ? " is-answered" : ""}`}>
      <button
        type="button"
        className={`aud-vote${upvoted ? " is-on" : ""}`}
        aria-pressed={upvoted}
        // Upvotes can't be taken back, so a pressed button stays focusable but inert.
        aria-disabled={upvoted || !joined || undefined}
        aria-label={`${upvoted ? "Upvoted" : "Upvote"}, ${votes}`}
        onClick={() => {
          if (!upvoted && joined) onUpvote();
        }}
      >
        <Icon name="up" size={16} strokeWidth={2.4} />
        <span className={bumped ? "is-bumped" : undefined}>{q.upvotes}</span>
      </button>
      <div className="aud-q-body">
        <p className="aud-q-text">{q.text}</p>
        <div className="aud-q-meta">
          {q.state === "answered" && <Tag tone="green">Answered in class</Tag>}
          <span className="aud-q-age">{age}</span>
        </div>
      </div>
    </li>
  );
}
