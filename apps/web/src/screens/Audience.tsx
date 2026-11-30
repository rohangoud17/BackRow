import { useEffect, useState } from "react";
import { lookupSession } from "@backrow/client";
import { HTTP_URL } from "../lib/config";
import { navigate } from "../lib/router";
import { useBackrow } from "../lib/useBackrow";
import { ERROR_TEXT } from "../state/text";
import { NoticeLine, StatusPill } from "../components/common";
import { Questions } from "../components/Questions";
import { Poll } from "../components/Poll";
import { Reactions } from "../components/Reactions";
import { Assistant } from "../components/Assistant";

export function Audience({ code }: { code: string }) {
  // Whether the session has a course, so the assistant panel knows to show.
  const [assistant, setAssistant] = useState<boolean>();
  useEffect(() => {
    lookupSession(HTTP_URL, code)
      .then((s) => setAssistant(Boolean(s?.assistant)))
      .catch(() => setAssistant(false));
  }, [code]);

  const { state, dispatch, client, askAssistant } = useBackrow({ role: "audience", sessionCode: code });

  if (state.fatal) {
    return (
      <main className="center">
        <h1>{state.fatal === "SESSION_CLOSED" ? "Session ended" : "Session not found"}</h1>
        <p>{ERROR_TEXT[state.fatal]}</p>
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
      {assistant !== undefined && <Assistant state={state} available={assistant} ask={askAssistant} />}
      <footer className="dock">
        <Reactions state={state} dispatch={dispatch} client={client} />
      </footer>
    </main>
  );
}
