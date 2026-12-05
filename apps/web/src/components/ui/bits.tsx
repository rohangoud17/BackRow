import { useId, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export type Tone = "accent" | "green" | "orange" | "neutral";

/** A small status label: "Answered in class", "NEW", "OPEN". */
export function Tag({ tone = "neutral", caps, children }: { tone?: Tone; caps?: boolean; children: ReactNode }) {
  return <span className={cx("tag", `tag-${tone}`, caps && "tag-caps")}>{children}</span>;
}

/** A status chip with a dot: "Connected", "12 connected". */
export function Pill({
  tone = "live",
  pulse,
  live,
  children,
}: {
  tone?: "live" | "warn" | "bad";
  pulse?: boolean;
  /** Announce changes (role="status"). */
  live?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={cx("pill", `pill-${tone}`)} role={live ? "status" : undefined}>
      <span className={cx("dot", pulse && "dot-pulse")} aria-hidden />
      {children}
    </span>
  );
}

export function Card({
  title,
  actions,
  className,
  label,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** aria-label for a card without a visible title. */
  label?: string;
  children: ReactNode;
}) {
  return (
    <section className={cx("card", className)} aria-label={label}>
      {(title || actions) && (
        <header className="card-head">
          {title && <h2 className="card-title">{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: ReactNode;
  error?: ReactNode;
  /** Keep the label for screen readers but don't show it. */
  hideLabel?: boolean;
}

/** Label, input, hint and error, wired together with ids. */
export function TextField({ label, hint, error, hideLabel, id, className, ...rest }: FieldProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return (
    <div className={cx("field", className)}>
      <label htmlFor={inputId} className={hideLabel ? "vh" : "field-label"}>
        {label}
      </label>
      <input
        id={inputId}
        className="input"
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={error ? true : undefined}
        {...rest}
      />
      {hint && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** "Searching the course material…" dots. Static under reduced motion. */
export function Dots() {
  return (
    <span className="dots" aria-hidden>
      <span />
      <span />
      <span />
    </span>
  );
}

/** The streaming caret at the end of an answer. */
export const Caret = () => <span className="caret" aria-hidden />;

/** A meter bar. Decorative: the number next to it carries the value. */
export function Bar({ value, color, size = "md" }: { value: number; color?: string; size?: "sm" | "md" | "lg" }) {
  const pct = `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
  const style = { "--w": pct, "--bar": color } as CSSProperties;
  return (
    <span className={cx("bar", `bar-${size}`)} aria-hidden>
      <span className="bar-fill" style={style} />
    </span>
  );
}

export const VisuallyHidden = ({ children }: { children: ReactNode }) => <span className="vh">{children}</span>;
