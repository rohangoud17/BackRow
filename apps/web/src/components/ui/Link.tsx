import type { AnchorHTMLAttributes } from "react";
import { isPlainClick, navigate } from "../../lib/router";

interface Props extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  /** An in-app path, e.g. "/present". */
  to: string;
}

/** A real link (open in new tab works) that navigates in-app on a plain click. */
export function Link({ to, onClick, ...rest }: Props) {
  return (
    <a
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (!isPlainClick(e)) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    />
  );
}
