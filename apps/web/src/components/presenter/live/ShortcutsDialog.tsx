import { useEffect, useRef } from "react";
import { SHORTCUTS, type Shortcut } from "../../../state/shortcuts";
import { Button } from "../../ui";

const GROUPS: Shortcut["group"][] = ["Session", "Questions", "Panels"];

/** The "?" help: every shortcut, grouped. Native <dialog>, so Escape closes it. */
interface Props {
  open: boolean;
  onClose: () => void;
  /** WCAG 2.1.4: single-key shortcuts can be turned off. */
  enabled: boolean;
  onEnabled: (on: boolean) => void;
}

export function ShortcutsDialog({ open, onClose, enabled, onEnabled }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog lv-keys"
      aria-labelledby="lv-keys-h"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-body">
        <h2 id="lv-keys-h" className="dialog-title">
          Keyboard shortcuts
        </h2>
        <p className="dialog-text">Single keys. They're off while you're typing in a field.</p>
        <label className="lv-switch">
          <input type="checkbox" role="switch" checked={enabled} onChange={(e) => onEnabled(e.target.checked)} />
          <span className="lv-switch-track" aria-hidden="true">
            <span className="lv-switch-thumb" />
          </span>
          <span className="lv-switch-text">
            <b>Keyboard shortcuts</b>
            <span>{enabled ? "On. Turn off if you use speech input or press keys by accident." : "Off. No single-key shortcut fires. This button opens this list."}</span>
          </span>
        </label>
        {GROUPS.map((g) => (
          <section key={g} className={`lv-keys-group${enabled ? "" : " is-off"}`} aria-label={g}>
            <h3 className="lv-kicker">{g}</h3>
            <dl>
              {SHORTCUTS.filter((s) => s.group === g).map((s) => (
                <div key={s.action} className="lv-keys-row">
                  <dt>
                    {s.keys.map((k) => (
                      <kbd key={k}>{k.toUpperCase()}</kbd>
                    ))}
                  </dt>
                  <dd>{s.label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <div className="dialog-actions">
          <Button variant="primary" caps={false} onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </dialog>
  );
}
