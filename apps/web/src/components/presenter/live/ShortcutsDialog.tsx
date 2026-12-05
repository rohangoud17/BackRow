import { useEffect, useRef } from "react";
import { SHORTCUTS, type Shortcut } from "../../../state/shortcuts";
import { Button } from "../../ui";

const GROUPS: Shortcut["group"][] = ["Session", "Questions", "Panels"];

/** The "?" help: every shortcut, grouped. Native <dialog>, so Escape closes it. */
export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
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
        {GROUPS.map((g) => (
          <section key={g} className="lv-keys-group" aria-label={g}>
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
