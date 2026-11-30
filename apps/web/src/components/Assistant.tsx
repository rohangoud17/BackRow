import { useState } from "react";
import { MAX_ASSISTANT_QUESTION } from "@backrow/shared";
import { askInFlight, askText, type Ask, type RoomState } from "../state/room";
import { askFailureText } from "../state/text";
import { Card, Empty } from "./common";

interface Props {
  state: RoomState;
  /** From GET /sessions/:code; false means no course is attached. */
  available: boolean;
  ask: (question: string) => boolean;
}

export function Assistant({ state, available, ask }: Props) {
  const [text, setText] = useState("");

  if (!available || state.assistantUnavailable) {
    return (
      <Card title="Course assistant">
        <Empty>This session has no course material attached, so the assistant isn't available here.</Empty>
      </Card>
    );
  }

  const busy = askInFlight(state);
  const canSend = state.joined && !busy && text.trim().length > 0;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSend && ask(text.trim())) setText("");
  };

  return (
    <Card title="Course assistant">
      <p className="meta">Answers come only from the course material, and only you see them.</p>
      <form className="row" onSubmit={submit}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_ASSISTANT_QUESTION}
          placeholder="Ask about the lecture material"
          aria-label="Question for the course assistant"
        />
        <button disabled={!canSend}>{busy ? "Answering…" : "Ask"}</button>
      </form>
      {state.asks.length === 0 ? (
        <Empty>Ask something about the course material.</Empty>
      ) : (
        <ol className="asks">
          {[...state.asks].reverse().map((a) => (
            <AskView key={a.requestId} ask={a} />
          ))}
        </ol>
      )}
    </Card>
  );
}

function AskView({ ask }: { ask: Ask }) {
  const answer = askText(ask);
  const cited = ask.sources.filter((s) => ask.citations.includes(s.n));
  return (
    <li className="ask" aria-live="polite">
      <p className="ask-q">{ask.question}</p>
      {ask.status === "failed" ? (
        <p className="answer answer-failed">{askFailureText(ask)}</p>
      ) : ask.status === "sending" || ask.status === "accepted" ? (
        <p className="answer typing">Thinking…</p>
      ) : (
        <div className={`answer answer-${ask.outcome ?? "streaming"}`}>
          <p>
            {answer}
            {ask.status === "streaming" && <span className="caret" aria-hidden />}
          </p>
          {ask.status === "done" && (
            <p className="meta">
              {ask.cached && <span className="tag">cached</span>}
              {ask.outcome === "error" && answer && " The answer was cut short. Try asking again."}
              {ask.incomplete && " Part of this answer was lost in transit; ask again for the full text."}
            </p>
          )}
          {cited.length > 0 && (
            <ul className="sources" aria-label="Sources">
              {cited.map((s) => (
                <li key={s.n}>
                  <span className="cite">[{s.n}]</span> {s.title}
                  {s.page !== undefined && `, p. ${s.page}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}
