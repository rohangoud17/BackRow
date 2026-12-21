/**
 * A handful of routes doesn't need a router library. Path-based (with the
 * Pages `_redirects` SPA fallback), so a join link is a plain /join/ABCDEF URL.
 *
 * `/dev/styleguide` is a route only when `dev` is true. main.tsx passes
 * `import.meta.env.DEV`, which Vite replaces with `false` in a production
 * build, so there the path is simply "not found" and the style guide's code
 * is never bundled.
 */
import { useEffect, useState } from "react";

export type Route =
  | { name: "home" }
  | { name: "about" }
  | { name: "join"; code: string }
  | { name: "present" }
  | { name: "projector" }
  | { name: "styleguide" }
  | { name: "notFound" };

export function parseRoute(pathname: string, dev = false): Route {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return { name: "home" };
  if (path === "/about") return { name: "about" };
  if (path === "/present") return { name: "present" };
  if (path === "/present/screen") return { name: "projector" };
  if (dev && path === "/dev/styleguide") return { name: "styleguide" };
  const join = /^\/join\/([^/]+)$/.exec(path);
  if (join) return { name: "join", code: decodeURIComponent(join[1]).toUpperCase() };
  return { name: "notFound" };
}

export function navigate(path: string): void {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useRoute(dev = false): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname, dev));
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname, dev));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [dev]);
  return route;
}

export interface ClickLike {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
}

/**
 * Should an in-app link handle this click itself? Only a plain left click:
 * Ctrl/⌘/Shift/Alt-clicks and middle clicks keep the browser's behavior
 * (new tab, new window, download).
 */
export const isPlainClick = (e: ClickLike): boolean =>
  !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
