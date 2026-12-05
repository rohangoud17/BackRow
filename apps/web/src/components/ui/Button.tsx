import type { ButtonHTMLAttributes, Ref } from "react";
import type { IconName } from "../../theme/icons";
import { Icon } from "./Icon";

export type ButtonVariant = "primary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconEnd?: IconName;
  /** Caps and tracking, as the design's buttons. Off for free-text chips. */
  caps?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

/** Defaults to type="button", so a button in a form never submits by accident. */
export function Button({
  variant = "primary",
  size = "md",
  icon,
  iconEnd,
  caps = true,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx("btn", `btn-${variant}`, `btn-${size}`, caps && "btn-caps", className)}
      {...rest}
    >
      {icon && <Icon name={icon} />}
      {children}
      {iconEnd && <Icon name={iconEnd} />}
    </button>
  );
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: IconName;
  /** Required: the button's accessible name and its tooltip. */
  label: string;
  size?: "sm" | "md";
}

export function IconButton({ icon, label, size = "md", type = "button", className, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={cx("icon-btn", `icon-btn-${size}`, className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={size === "sm" ? 16 : 20} />
    </button>
  );
}
