import type { RoomState } from "../../../state/room";
import { AssistantThread } from "../../assistant/AssistantThread";
import { Icon, IconButton } from "../../ui";

export const ASK_INPUT_ID = "lv-ask";

interface Props {
  open: boolean;
  onToggle: (open: boolean) => void;
  state: RoomState;
  available: boolean;
  ask: (q: string) => boolean;
  courseName?: string;
  readyDocs?: number;
}

/**
 * The presenter's course assistant: the same thread students get (session 5),
 * as a right-side panel. Collapses to a vertical tab; the choice is kept for
 * this tab in sessionStorage. Prompts are the class's shared topics from
 * insights, shown only when there are some (gap 9).
 */
export function AssistantPanel({ open, onToggle, state, available, ask, courseName, readyDocs }: Props) {
  if (!open) {
    return (
      <button type="button" className="lv-asst-tab" aria-label="Open course assistant" aria-expanded={false} onClick={() => onToggle(true)}>
        <Icon name="sparkle" size={20} />
        <span className="lv-asst-tab-text">Course assistant</span>
      </button>
    );
  }
  const topics = state.insights?.topics.map((t) => t.question).slice(0, 3) ?? [];
  const subtitle = !available
    ? "No course material"
    : `Answers from ${courseName ?? "this course"}${readyDocs !== undefined ? ` · ${readyDocs} ${readyDocs === 1 ? "document" : "documents"}` : ""}`;
  return (
    <aside className="lv-asst" aria-label="Course assistant">
      <AssistantThread
        state={state}
        available={available}
        ask={ask}
        variant="panel"
        who="presenter"
        prompts={{ label: "Asked by several students", items: topics }}
        subtitle={subtitle}
        inputId={ASK_INPUT_ID}
        headerActions={
          <IconButton icon="chevronRight" label="Collapse assistant" size="sm" aria-expanded={true} onClick={() => onToggle(false)} />
        }
      />
    </aside>
  );
}
