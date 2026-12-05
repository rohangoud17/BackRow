import { useMemo } from "react";
import { qrMatrix, qrPath } from "../../state/qr";

/**
 * The join link as a QR code, generated in the browser. Always black on
 * white with its quiet zone, in both themes, so every phone camera reads it.
 */
export function QrCode({ text, label, className }: { text: string; label: string; className?: string }) {
  const { size, d } = useMemo(() => {
    const m = qrMatrix(text);
    return { size: m.size, d: qrPath(m) };
  }, [text]);
  return (
    <svg
      className={className}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={d} fill="#000000" />
    </svg>
  );
}
