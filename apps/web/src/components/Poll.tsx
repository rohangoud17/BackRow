import { useState } from "react";
import type { BackrowClient } from "@backrow/client";
import { MAX_POLL_OPTIONS, MIN_POLL_OPTIONS, MAX_POLL_OPTION, MAX_POLL_QUESTION } from "@backrow/shared";
import type { RoomAction, RoomState } from "../state/room";
import { Card, Empty, NoticeLine } from "./common";

interface Props {
  state: RoomState;
  dispatch: (a: RoomAction) => void;
  client: React.RefObject<BackrowClient | null>;
  presenter?: boolean;
}

export function Poll({ state, dispatch, client, presenter }: Props) {
  const { poll, results, myVote } = state;
  const total = results?.totalVotes ?? 0;
  const showResults = presenter || myVote !== undefined || poll?.state === "closed";

  return (
    <Card title="Poll">
      <NoticeLine state={state} area="poll" onDismiss={() => dispatch({ type: "dismissNotice" })} />
      {presenter && <Composer client={client} disabled={!state.joined || poll?.state === "open"} />}
      {!poll ? (
        <Empty>{presenter ? "No poll yet. Draft one above." : "No poll running right now."}</Empty>
      ) : (
        <div className="poll">
          <p className="poll-q">
            {poll.question}
            <span className={`tag ${poll.state === "open" ? "tag-ok" : ""}`}>{poll.state}</span>
          </p>
          <ul className="options">
            {poll.options.map((opt, i) => {
              const n = results?.counts[i] ?? 0;
              const pct = total ? Math.round((n / total) * 100) : 0;
              const mine = myVote === i;
              return (
                <li key={i}>
                  <button
                    className={`option ${mine ? "on" : ""}`}
                    disabled={presenter || poll.state !== "open" || myVote !== undefined || !state.joined}
                    onClick={() => client.current?.vote(poll.pollId, i)}
                    aria-pressed={mine}
                  >
                    {showResults && <span className="bar" style={{ width: `${pct}%` }} aria-hidden />}
                    <span className="label">
                      {opt}
                      {mine && " ✓"}
                    </span>
                    {showResults && (
                      <span className="pct">
                        {pct}% <span className="muted">({n})</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="meta">
            {total} vote{total === 1 ? "" : "s"}
            {myVote !== undefined && !presenter && " · your vote is in"}
            {results?.final && " · final"}
          </p>
          {presenter && poll.state === "draft" && (
            <button onClick={() => client.current?.launchPoll(poll.pollId)}>Launch poll</button>
          )}
          {presenter && poll.state === "open" && (
            <button className="danger" onClick={() => client.current?.closePoll(poll.pollId)}>
              Close poll
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function Composer({ client, disabled }: { client: React.RefObject<BackrowClient | null>; disabled: boolean }) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const valid = question.trim() && filled.length >= MIN_POLL_OPTIONS;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || disabled) return;
    if (client.current?.createPoll(question.trim(), filled)) {
      setQuestion("");
      setOptions(["", ""]);
    }
  };

  return (
    <form className="composer" onSubmit={submit}>
      <input
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        maxLength={MAX_POLL_QUESTION}
        placeholder="Poll question"
        aria-label="Poll question"
      />
      {options.map((o, i) => (
        <input
          key={i}
          value={o}
          onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
          maxLength={MAX_POLL_OPTION}
          placeholder={`Option ${i + 1}`}
          aria-label={`Option ${i + 1}`}
        />
      ))}
      <div className="row">
        <button
          type="button"
          className="ghost"
          disabled={options.length >= MAX_POLL_OPTIONS}
          onClick={() => setOptions([...options, ""])}
        >
          + Option
        </button>
        <button disabled={!valid || disabled}>Create draft</button>
      </div>
      {disabled && <p className="meta">Close the current poll before drafting another.</p>}
    </form>
  );
}
