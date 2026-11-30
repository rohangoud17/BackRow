import { useState } from "react";
import type { BackrowClient } from "@backrow/client";
import { sortQuestions, visibleToAudience, MAX_QUESTION_LENGTH } from "@backrow/shared";
import type { RoomAction, RoomState } from "../state/room";
import { Card, Empty, NoticeLine } from "./common";

interface Props {
  state: RoomState;
  dispatch: (a: RoomAction) => void;
  client: React.RefObject<BackrowClient | null>;
  presenter?: boolean;
}

export function Questions({ state, dispatch, client, presenter }: Props) {
  const [text, setText] = useState("");
  const scoped = presenter ? state.questions : visibleToAudience(state.questions);
  const ordered = sortQuestions(scoped);
  const canSend = state.joined && text.trim().length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    if (client.current?.askQuestion(text.trim())) setText("");
  };

  return (
    <Card title={presenter ? "Q&A moderation" : "Questions"}>
      {!presenter && (
        <form className="row" onSubmit={submit}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_QUESTION_LENGTH}
            placeholder="Ask the room a question"
            aria-label="Your question"
          />
          <button disabled={!canSend}>Post</button>
        </form>
      )}
      <NoticeLine state={state} area="qa" onDismiss={() => dispatch({ type: "dismissNotice" })} />
      {ordered.length === 0 ? (
        <Empty>No questions yet.</Empty>
      ) : (
        <ul className="list">
          {ordered.map((q) => {
            const upvoted = state.upvoted.includes(q.questionId);
            return (
              <li key={q.questionId} className={`question q-${q.state}`}>
                <div className="grow">
                  <p>{q.text}</p>
                  <p className="meta">
                    {q.displayName ?? "Anonymous"}
                    {q.state === "answered" && <span className="tag tag-ok">Answered</span>}
                    {q.state === "hidden" && <span className="tag">Hidden</span>}
                  </p>
                </div>
                {presenter ? (
                  <div className="actions">
                    <span className="count">▲ {q.upvotes}</span>
                    {q.state === "open" && (
                      <button onClick={() => client.current?.moderateQuestion(q.questionId, "answer")}>Answered</button>
                    )}
                    {q.state !== "hidden" ? (
                      <button className="ghost" onClick={() => client.current?.moderateQuestion(q.questionId, "hide")}>
                        Hide
                      </button>
                    ) : (
                      <button className="ghost" onClick={() => client.current?.moderateQuestion(q.questionId, "restore")}>
                        Restore
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    className={`vote ${upvoted ? "on" : ""}`}
                    disabled={upvoted || !state.joined}
                    aria-pressed={upvoted}
                    aria-label={`Upvote (${q.upvotes})`}
                    onClick={() => {
                      if (client.current?.upvoteQuestion(q.questionId)) dispatch({ type: "upvoted", questionId: q.questionId });
                    }}
                  >
                    ▲ {q.upvotes}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
