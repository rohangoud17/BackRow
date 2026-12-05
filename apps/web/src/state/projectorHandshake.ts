/**
 * The projector handshake messages, kept apart from the projector view's
 * logic because the console (main bundle) needs them and the view is a
 * lazy chunk. The handshake carries only the public session code.
 */
import { isValidSessionCode, normalizeSessionCode } from "@backrow/shared";

export const PROJECTOR_CHANNEL = "backrow.projector";

/** How long the projector waits for a console to answer before asking for the code. */
export const HANDSHAKE_WAIT_MS = 1000;

/** The projector asking "which session?". */
export interface HelloMessage {
  type: "hello";
}

/** The console's answer, and its announcement when the session changes. Never a token. */
export interface SessionMessage {
  type: "session";
  sessionCode: string;
}

export const HELLO: HelloMessage = { type: "hello" };

/** Built field by field, so nothing else from the presenter's state can ride along. */
export const sessionMessage = (sessionCode: string): SessionMessage => ({ type: "session", sessionCode });

export const isHello = (data: unknown): boolean =>
  typeof data === "object" && data !== null && (data as { type?: unknown }).type === "hello";

/**
 * The session code from a console message, or undefined for anything else.
 * Another tab on the same origin could post here, so the code is validated
 * like a typed one, and the screen still runs the same session check.
 */
export function codeFromMessage(data: unknown): string | undefined {
  if (typeof data !== "object" || data === null) return undefined;
  const m = data as { type?: unknown; sessionCode?: unknown };
  if (m.type !== "session" || typeof m.sessionCode !== "string") return undefined;
  const code = normalizeSessionCode(m.sessionCode);
  return isValidSessionCode(code) ? code : undefined;
}
