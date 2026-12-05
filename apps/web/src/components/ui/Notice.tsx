import { useEffect } from "react";
import { IconButton } from "./Button";

interface Props {
  /** Changes when a new notice replaces the old one, restarting the timer. */
  id: number | string;
  text: string;
  onDismiss: () => void;
  /** Clear itself after this long; 0 keeps it until dismissed. */
  autoMs?: number;
}

/** An inline error or warning near what caused it. Announced as an alert. */
export function Notice({ id, text, onDismiss, autoMs = 6000 }: Props) {
  useEffect(() => {
    if (!autoMs) return;
    const t = setTimeout(onDismiss, autoMs);
    return () => clearTimeout(t);
  }, [id, autoMs, onDismiss]);
  return (
    <div className="notice-inline" role="alert">
      <span>{text}</span>
      <IconButton icon="close" label="Dismiss" size="sm" onClick={onDismiss} />
    </div>
  );
}
