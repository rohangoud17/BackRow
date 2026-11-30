import type { BackrowClient } from "@backrow/client";
import type { RoomAction, RoomState } from "../state/room";
import { Card, Empty, NoticeLine } from "./common";

interface Props {
  state: RoomState;
  dispatch: (a: RoomAction) => void;
  client: React.RefObject<BackrowClient | null>;
  hasCourse: boolean;
}

/** Aggregates only: counts, and topics two or more students asked. Never who asked. */
export function Insights({ state, dispatch, client, hasCourse }: Props) {
  const i = state.insights;
  const refresh = () => client.current?.getAssistantInsights();

  return (
    <Card
      title="Assistant insights"
      actions={
        hasCourse && (
          <button className="ghost" onClick={refresh} disabled={!state.joined}>
            Refresh
          </button>
        )
      }
    >
      <NoticeLine state={state} area="assistant" onDismiss={() => dispatch({ type: "dismissNotice" })} />
      {!hasCourse || state.assistantUnavailable ? (
        <Empty>No course is attached to this session, so there's no assistant activity.</Empty>
      ) : !i ? (
        <Empty>Press Refresh to see what students have asked the assistant.</Empty>
      ) : (
        <>
          <div className="stats">
            <Stat n={i.asked} label="asked" />
            <Stat n={i.answered} label="answered" />
            <Stat n={i.notFound} label="not in material" />
            <Stat n={i.failed} label="failed" />
            {i.inProgress > 0 && <Stat n={i.inProgress} label="in progress" />}
          </div>
          <h3>Shared topics</h3>
          {i.topics.length === 0 ? (
            <Empty>No question has been asked by more than one student yet.</Empty>
          ) : (
            <ol className="topics">
              {i.topics.map((t) => (
                <li key={t.question}>
                  <span className="grow">{t.question}</span>
                  <span className="count">×{t.count}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </Card>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <div className="stat">
    <strong>{n}</strong>
    <span>{label}</span>
  </div>
);
