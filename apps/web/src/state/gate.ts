/**
 * Decide whether the audience screen may connect, from `GET /sessions/:code`.
 *
 * A typed code is checked on Home, but a /join/<code> link arrives directly,
 * so the audience screen checks again before opening a socket. Only a session
 * that exists and hasn't ended gets a connection.
 */
import { isValidSessionCode, normalizeSessionCode } from "@backrow/shared";

export type Gate =
  | { kind: "checking" }
  | { kind: "missing" }
  | { kind: "ended" }
  | { kind: "open"; assistant: boolean };

export type Lookup = (code: string) => Promise<{ state: string; assistant?: boolean } | undefined>;

export async function checkSession(rawCode: string, lookup: Lookup): Promise<Gate> {
  const code = normalizeSessionCode(rawCode);
  // A malformed code can't exist; don't spend a request on it.
  if (!isValidSessionCode(code)) return { kind: "missing" };
  try {
    const session = await lookup(code);
    if (!session) return { kind: "missing" };
    if (session.state === "closed") return { kind: "ended" };
    return { kind: "open", assistant: Boolean(session.assistant) };
  } catch {
    // The lookup itself failed (network, 5xx). Let the socket try: the server
    // still answers SESSION_NOT_FOUND / SESSION_CLOSED if the code is bad.
    return { kind: "open", assistant: false };
  }
}
