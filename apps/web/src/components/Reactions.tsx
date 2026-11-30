import type { BackrowClient } from "@backrow/client";
import { REACTION_EMOJI } from "@backrow/client";
import type { RoomAction, RoomState } from "../state/room";

interface Props {
  state: RoomState;
  dispatch: (a: RoomAction) => void;
  client: React.RefObject<BackrowClient | null>;
  /** Presenter view: totals only, no buttons. */
  readOnly?: boolean;
}

export function Reactions({ state, dispatch, client, readOnly }: Props) {
  return (
    <div className="reactions">
      <div className="bursts" aria-hidden>
        {state.bursts.map((b) => (
          <span
            key={b.id}
            className="burst"
            style={{ left: `${(b.index + 0.5) * (100 / REACTION_EMOJI.length)}%` }}
            onAnimationEnd={() => dispatch({ type: "burstDone", id: b.id })}
          >
            {REACTION_EMOJI[b.index]}
          </span>
        ))}
      </div>
      <div className="reaction-bar" role="group" aria-label="Reactions">
        {REACTION_EMOJI.map((emoji, i) =>
          readOnly ? (
            <span key={i} className="reaction static">
              <span className="emoji">{emoji}</span>
              <span className="n">{state.reactionTotals[i] ?? 0}</span>
            </span>
          ) : (
            <button
              key={i}
              className="reaction"
              disabled={!state.joined}
              // The client throttles to the server cooldown; totals only ever
              // come from the server.
              onClick={() => client.current?.react(i)}
              aria-label={`React ${emoji}`}
            >
              <span className="emoji">{emoji}</span>
              <span className="n">{state.reactionTotals[i] ?? 0}</span>
            </button>
          )
        )}
      </div>
    </div>
  );
}
