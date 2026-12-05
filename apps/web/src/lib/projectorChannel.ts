/**
 * The projector handshake over BroadcastChannel (same origin, same browser).
 *
 * The console answers a projector's hello with the session code, and
 * announces a new code when the presenter starts another session. Only the
 * code crosses: it's public, printed on the screen. Tokens never do.
 */
import { useCallback, useEffect, useState } from "react";
import {
  codeFromMessage,
  HANDSHAKE_WAIT_MS,
  HELLO,
  isHello,
  PROJECTOR_CHANNEL,
  sessionMessage,
} from "../state/projectorHandshake";

const hasChannel = () => typeof BroadcastChannel !== "undefined";

/** Console side: answer projectors while there's a session. */
export function useProjectorBeacon(sessionCode: string | undefined) {
  useEffect(() => {
    if (!sessionCode || !hasChannel()) return;
    const ch = new BroadcastChannel(PROJECTOR_CHANNEL);
    ch.onmessage = (e: MessageEvent) => {
      if (isHello(e.data)) ch.postMessage(sessionMessage(sessionCode));
    };
    // A projector already open follows the console to a new session.
    ch.postMessage(sessionMessage(sessionCode));
    return () => ch.close();
  }, [sessionCode]);
}

/** The code is public, so keeping it for a reload of this tab is harmless. */
const CODE_KEY = "backrow.projector.code";

function storedCode(): string | undefined {
  try {
    return codeFromMessage({ type: "session", sessionCode: sessionStorage.getItem(CODE_KEY) ?? "" });
  } catch {
    return undefined;
  }
}

/**
 * Projector side: ask any open console for the session code. If none
 * answers within HANDSHAKE_WAIT_MS, `timedOut` turns on and the screen asks
 * for the code instead. A console that answers later still wins.
 */
export function useProjectorHandshake() {
  const [code, setCodeState] = useState<string | undefined>(storedCode);
  const [timedOut, setTimedOut] = useState(!hasChannel());

  const setCode = useCallback((next: string | undefined) => {
    setCodeState(next);
    try {
      if (next) sessionStorage.setItem(CODE_KEY, next);
      else sessionStorage.removeItem(CODE_KEY);
    } catch {
      // Storage blocked: the code lasts until reload.
    }
  }, []);

  useEffect(() => {
    if (!hasChannel()) return;
    const ch = new BroadcastChannel(PROJECTOR_CHANNEL);
    ch.onmessage = (e: MessageEvent) => {
      const c = codeFromMessage(e.data);
      if (c) setCode(c);
    };
    ch.postMessage(HELLO);
    const t = setTimeout(() => setTimedOut(true), HANDSHAKE_WAIT_MS);
    return () => {
      clearTimeout(t);
      ch.close();
    };
  }, [setCode]);

  return { code, timedOut, setCode };
}
