/**
 * Three routes don't need a router library. Path-based (with the Pages
 * `_redirects` SPA fallback), so a join link is a plain /join/ABCDEF URL.
 */
import { useEffect, useState } from "react";

export type Route =
  | { name: "home" }
  | { name: "join"; code: string }
  | { name: "present" }
  | { name: "notFound" };

export function parseRoute(pathname: string): Route {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return { name: "home" };
  if (path === "/present") return { name: "present" };
  const join = /^\/join\/([^/]+)$/.exec(path);
  if (join) return { name: "join", code: decodeURIComponent(join[1]).toUpperCase() };
  return { name: "notFound" };
}

export function navigate(path: string): void {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  return route;
}
