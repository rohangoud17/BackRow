import { useRef, useState } from "react";
import { Icon } from "../ui";

const ACCEPT = ".pdf,.txt,.md,application/pdf,text/plain,text/markdown";

/**
 * Drop files here, or browse. The drop is a convenience: the "browse" button
 * (a real button, keyboard reachable) opens the same picker.
 */
export function DropZone({ onFiles, disabled }: { onFiles: (files: File[]) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      className={`pr-drop${over ? " is-over" : ""}${disabled ? " is-disabled" : ""}`}
      onDragOver={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled && e.dataTransfer.files.length) onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <Icon name="upload" size={28} />
      <span className="pr-drop-title">
        Drop PDFs here or{" "}
        <button type="button" className="pr-drop-browse" onClick={() => input.current?.click()} disabled={disabled}>
          browse
        </button>
      </span>
      <span className="pr-drop-hint">PDF up to 25 MB and 300 pages · .txt or .md up to 2 MB · Slides: export to PDF first</span>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="vh"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          if (e.target.files?.length) onFiles(Array.from(e.target.files));
          e.target.value = "";
        }}
      />
    </div>
  );
}
