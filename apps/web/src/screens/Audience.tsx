import { useEffect, useState } from "react";
import { lookupSession } from "@backrow/client";
import { HTTP_URL } from "../lib/config";
import { navigate } from "../lib/router";
import { useBackrow } from "../lib/useBackrow";
import { checkSession, type Gate } from "../state/gate";
import { ERROR_TEXT } from "../state/text";
import { NoticeLine, StatusPill } from "../components/common";
import { Questions } from "../components/Questions";
import { Poll } from "../components/Poll";
import { Reactions } from "../components/Reactions";
import { Assistant } from "../components/Assistant";

export function Audience({ code }: { code: string }) {
  // Check the session exists before opening a socket: a /join/<code> link
  // skips the check Home does on a typed code.
  const [gate, setGate] = useState<Gate>({ kind: "checking" });
  useEffect(() => {
    let live = true;
    checkSession(code, (c) => lookupSession(HTTP_URL, c)).then((g) => live && setGate(g));
    return () => {
      live = false;
    };
  }, [code]);

  const { state, dispatch, client, askAssistant } = useBackrow(
    gate.kind === "open" ? { role: "audience", sessionCode: code } : undefined
  );

  if (gate.kind === "checking") {
    return (
      <main className="center">
        <p className="muted">Finding session {code}…</p>
      </main>
    );
  }

  const ended = gate.kind === "ended" || state.fatal === "SESSION_CLOSED";
  if (gate.kind === "missing" || ended || state.fatal) {
    return (
      <main className="center">
        <h1>{ended ? "Session ended" : "Session not found"}</h1>
        <p>{ended ? ERROR_TEXT.SESSION_CLOSED : `There's no session with the code ${code}. Check the code and try again.`}</p>
        <button onClick={() => navigate("/")}>Back home</button>
      </main>
    );
  }

  return (
    <main className="audience">
      <header className="topbar">
        <button className="link" onClick={() => navigate("/")} aria-label="Leave session">
          ←
        </button>
        <span className="code-chip">{code}</span>
        <StatusPill state={state} />
      </header>
      {state.sessionState === "lobby" && <p className="banner">Waiting for the presenter to start…</p>}
      <NoticeLine state={state} area="general" onDismiss={() => dispatch({ type: "dismissNotice" })} />
      <Poll state={state} dispatch={dispatch} client={client} />
      <Questions state={state} dispatch={dispatch} client={client} />
      <Assistant state={state} available={gate.assistant} ask={askAssistant} />
      <footer className="dock">
        <Reactions state={state} dispatch={dispatch} client={client} />
      </footer>
    </main>
  );
}
