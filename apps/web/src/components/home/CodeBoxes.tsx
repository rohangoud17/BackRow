import type { CSSProperties } from "react";
import { CODE_LENGTH } from "@backrow/shared";
import { codeBoxes } from "../../state/home";

interface Props {
  id: string;
  code: string;
  onInput: (raw: string) => void;
  locked: boolean;
  invalid: boolean;
  describedBy: string;
}

/**
 * Six boxes drawn over one real, transparent <input>. The input keeps the
 * label, the description, paste and the mobile keyboard; the boxes are
 * aria-hidden and only show its value. The caret is kept at the end so what's
 * drawn always matches where the next character goes.
 */
export function CodeBoxes({ id, code, onInput, locked, invalid, describedBy }: Props) {
  const toEnd = (el: HTMLInputElement) => {
    const end = el.value.length;
    if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
  };

  return (
    <div className={`code-field${locked ? " is-locked" : ""}${invalid ? " is-invalid" : ""}`}>
      <input
        id={id}
        className="code-in"
        value={code}
        onChange={(e) => onInput(e.target.value)}
        onSelect={(e) => toEnd(e.currentTarget)}
        onFocus={(e) => toEnd(e.currentTarget)}
        // Room for a pasted "K7M-XQP"; cleaning trims it to CODE_LENGTH.
        maxLength={CODE_LENGTH + 4}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        enterKeyHint="go"
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      />
      <div className="code-boxes" aria-hidden="true">
        {codeBoxes(code).map((b, i) => (
          <span
            key={i}
            className={`code-box${b.filled ? " is-filled" : ""}${b.active ? " is-active" : ""}`}
            style={{ "--i": i } as CSSProperties}
          >
            {b.ch}
            {b.active && <span className="code-caret" />}
          </span>
        ))}
      </div>
    </div>
  );
}
