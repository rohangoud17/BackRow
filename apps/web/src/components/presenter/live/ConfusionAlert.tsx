import { confusionText } from "../../../state/confusion";
import { Icon } from "../../ui";

/** The spike alert. Announced once as an alert; dismissing doesn't re-arm it early. */
export function ConfusionAlert({ taps, topic, onDismiss }: { taps: number; topic?: string; onDismiss: () => void }) {
  const { title, detail } = confusionText(taps, topic);
  return (
    <div className="lv-alert" role="alert">
      <span className="lv-alert-icon" aria-hidden="true">
        <Icon name="question" size={18} strokeWidth={2.4} />
      </span>
      <span className="lv-alert-text">
        <b>{title}</b>
        {detail && <span> {detail}</span>}
      </span>
      <button type="button" className="lv-alert-btn" onClick={onDismiss}>
        Got it
      </button>
    </div>
  );
}
