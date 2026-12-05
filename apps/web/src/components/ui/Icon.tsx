import { ICONS, type IconName } from "../../theme/icons";

interface Props {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/** A stroke icon. Always decorative: the control around it carries the name. */
export function Icon({ name, size = 18, strokeWidth = 2, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}
