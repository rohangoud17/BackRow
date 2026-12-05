import { useEffect, useRef } from "react";
import type { BackrowClient } from "@backrow/client";
import type { RoomAction, RoomState } from "../../state/room";
import { pollView } from "../../state/audienceUi";
import { ERROR_TEXT } from "../../state/text";
import { Icon, Notice, useToast } from "../ui";

interface Props {
  state: RoomState;
  dispatch: (a: RoomAction) => void;
  client: React.RefObject<BackrowClient | null>;
  /** Render nothing when there's no poll (desktop, where the poll sits above the questions). */
  hideEmpty?: boolean;
}

export function PollPanel({ state, dispatch, client, hideEmpty }: Props) {
  const toast = useToast();
  const view = pollView(state.poll, state.results, state.myVote, state.joined);
  const notice = state.notice?.area === "poll" ? state.notice : undefined;

  // "Vote counted" only once the server has accepted it (voteAccepted).
  const prevVote = useRef(state.myVote);
  const pollId = state.poll?.pollId;
  const prevPoll = useRef(pollId);
  useEffect(() => {
    if (prevPoll.current === pollId && prevVote.current === undefined && state.myVote !== undefined) {
      toast("Vote counted");
    }
    prevVote.current = state.myVote;
    prevPoll.current = pollId;
  }, [state.myVote, pollId, toast]);

  if (!view && !notice && hideEmpty) return null;

  return (
    <div className="aud-panel">
      {notice && (
        <Notice id={notice.id} text={ERROR_TEXT[notice.code] ?? notice.message} onDismiss={() => dispatch({ type: "dismissNotice" })} />
      )}
      {!view ? (
        hideEmpty ? null : <div className="aud-empty-card">
          <Icon name="poll" size={28} />
          <p className="aud-empty-title">No poll running right now</p>
          <p className="aud-empty">When the presenter launches one, it shows up here.</p>
        </div>
      ) : (
        <section className="card aud-poll" aria-labelledby="poll-q">
          <div className="aud-poll-head">
            <span className={`aud-poll-state${view.status === "open" ? " is-open" : ""}`}>
              {view.status === "open" ? "Live poll" : "Poll closed"}
            </span>
            <span className="aud-poll-total">
              {view.total} {view.total === 1 ? "vote" : "votes"}
            </span>
          </div>
          <h2 id="poll-q" className="aud-poll-q">
            {view.question}
          </h2>
          <div className="aud-options" role="group" aria-labelledby="poll-q" aria-describedby="poll-note">
            {view.options.map((o, i) => (
              <button
                key={i}
                type="button"
                className={`aud-option${o.mine ? " is-mine" : ""}${view.canVote ? "" : " is-locked"}`}
                aria-pressed={o.mine}
                aria-disabled={!view.canVote || undefined}
                aria-label={view.showResults ? `${o.label}: ${o.pct}%, ${o.count} ${o.count === 1 ? "vote" : "votes"}` : undefined}
                onClick={() => {
                  if (view.canVote && state.poll) client.current?.vote(state.poll.pollId, i);
                }}
              >
                <span className="aud-option-fill" style={{ "--w": view.showResults ? `${o.pct}%` : "0%" } as React.CSSProperties} aria-hidden="true" />
                <span className="aud-option-label">
                  {o.label}
                  {o.mine && <Icon name="check" size={16} strokeWidth={3} />}
                </span>
                {view.showResults && <span className="aud-option-pct">{o.pct}%</span>}
              </button>
            ))}
          </div>
          <p id="poll-note" className="aud-poll-note">
            {view.note}
          </p>
        </section>
      )}
    </div>
  );
}
