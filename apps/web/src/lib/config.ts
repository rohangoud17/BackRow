/**
 * Endpoints, from the Vite env (the Backrow stack outputs). Missing values are
 * reported on screen rather than failing with an opaque network error.
 */
export const HTTP_URL = (import.meta.env.VITE_HTTP_URL ?? "").replace(/\/$/, "");
export const WS_URL = import.meta.env.VITE_WS_URL ?? "";

export const configError = (): string | undefined => {
  const missing = [!HTTP_URL && "VITE_HTTP_URL", !WS_URL && "VITE_WS_URL"].filter(Boolean);
  return missing.length
    ? `Missing ${missing.join(" and ")}. Copy apps/web/.env.example to .env.local and fill in the stack outputs.`
    : undefined;
};
