/**
 * One BackrowClient per screen, wired into the room reducer.
 *
 * The client owns heartbeat, reconnect with jittered backoff, socket rotation
 * and join replay; this hook only forwards its events into state. It never
 * opens a WebSocket itself.
 */
import { useEffect, useReducer, useRef } from "react";
import { BackrowClient, getOrCreateClientId, REACTION_COUNT } from "@backrow/client";
import { initialRoom, QUESTIONS_SETTLE_MS, roomReducer } from "../state/room";
import { WS_URL } from "./config";

export type Join =
  | { role: "audience"; sessionCode: string }
  | { role: "presenter"; sessionCode: string; presenterToken: string };

/** Give up waiting on an assistant reply after this long. */
export const ASK_TIMEOUT_MS = 30_000;

export function useBackrow(join: Join | undefined) {
  const [state, dispatch] = useReducer(roomReducer, REACTION_COUNT, initialRoom);
  const clientRef = useRef<BackrowClient | null>(null);

  const key = join ? `${join.role}:${join.sessionCode}` : "";
  useEffect(() => {
    if (!join || !WS_URL) return;
    const client = new BackrowClient({ url: WS_URL, clientId: getOrCreateClientId() });
    clientRef.current = client;
    const offs = [
      client.on("message", (message) => dispatch({ type: "server", message })),
      client.on("state", (s) => dispatch({ type: "connection", state: s })),
      client.on("reactions", (totals, deltas) => dispatch({ type: "reactions", totals, deltas })),
    ];
    // The join intent is set before connecting; the client sends it on open
    // and replays it after every reconnect.
    if (join.role === "presenter") client.joinAsPresenter(join.sessionCode, join.presenterToken);
    else client.join(join.sessionCode);
    client.connect();
    return () => {
      offs.forEach((off) => off());
      client.close();
      clientRef.current = null;
    };
    // `key` captures everything about `join` that should reconnect.
  }, [key]);

  // The server skips the question list when a session has none, so once
  // joined, give it a moment and then treat the (empty) list as loaded.
  const settle = state.joined && !state.questionsLoaded;
  useEffect(() => {
    if (!settle) return;
    const t = setTimeout(() => dispatch({ type: "questionsSettled" }), QUESTIONS_SETTLE_MS);
    return () => clearTimeout(t);
  }, [settle]);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** Ask the assistant, with a requestId so its errors are attributable. */
  const askAssistant = (question: string): boolean => {
    const client = clientRef.current;
    const requestId = `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    if (!client?.askAssistant(question, requestId)) return false;
    dispatch({ type: "asked", requestId, question });
    const t = setTimeout(() => {
      timers.current.delete(t);
      dispatch({ type: "askTimedOut", requestId });
    }, ASK_TIMEOUT_MS);
    timers.current.add(t);
    return true;
  };

  return { state, dispatch, client: clientRef, askAssistant };
}
