import { useEffect, useMemo, useReducer, useState } from "react";
import { lookupSession } from "@backrow/client";
import { visibleToAudience } from "@backrow/shared";
import { HTTP_URL } from "../lib/config";
import { useBackrow } from "../lib/useBackrow";
import { useActivity } from "../lib/useActivity";
import { useReducedMotion } from "../lib/motion";
import { checkSession, type Gate } from "../state/gate";
import { audienceUiReducer, initialAudienceUi, type Tab } from "../state/audienceUi";
import { ERROR_TEXT } from "../state/text";
import { Dots, Link, Notice } from "../components/ui";
import { AudienceHeader } from "../components/audience/AudienceHeader";
import { QuestionsPanel } from "../components/audience/QuestionsPanel";
import { PollPanel } from "../components/audience/PollPanel";
import { ReactionDock, ReactionFloats } from "../components/audience/Reactions";
import { TabBar, panelId, tabId } from "../components/audience/TabBar";
import { Assistant } from "../components/Assistant";
import "../styles/audience.css";

/** Question ages ("3 min ago") refresh this often. */
const CLOCK_MS = 30_000;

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
      <GateScreen title="Finding session" code={code}>
        <p className="gate-text" role="status">
          Checking the code <Dots />
        </p>
      </GateScreen>
    );
  }

  const ended = gate.kind === "ended" || state.fatal === "SESSION_CLOSED";
  if (gate.kind === "missing" || ended || state.fatal) {
    return (
      <GateScreen title={ended ? "Session ended" : "Session not found"} code={code}>
        <p className="gate-text">
          {ended ? "The presenter has ended this session. Thanks for taking part." : "There's no session with this code. Check the code on the screen and try again."}
        </p>
        <Link to="/" className="btn btn-primary btn-caps">
          {ended ? "Back home" : "Try another code"}
        </Link>
      </GateScreen>
    );
  }

  return <Room code={code} assistant={gate.assistant} state={state} dispatch={dispatch} client={client} askAssistant={askAssistant} />;
}

type Backrow = ReturnType<typeof useBackrow>;

function Room({
  code,
  assistant,
  state,
  dispatch,
  client,
  askAssistant,
}: { code: string; assistant: boolean } & Backrow) {
  const reduced = useReducedMotion();
  const [ui, uiDispatch] = useReducer(audienceUiReducer, initialAudienceUi);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(t);
  }, []);

  const questions = useMemo(() => visibleToAudience(state.questions), [state.questions]);
  const activity = useActivity(state.questionsLoaded ? questions : undefined, reduced);
  const openPoll = state.poll?.state === "open" ? state.poll.pollId : undefined;
  useEffect(() => {
    if (!state.questionsLoaded) return;
    uiDispatch({ type: "sync", questionIds: questions.map((q) => q.questionId), openPoll });
  }, [questions, openPoll, state.questionsLoaded]);

  const general = state.notice?.area === "general" || state.notice?.area === "presenter" ? state.notice : undefined;
  const select = (tab: Tab) => uiDispatch({ type: "tab", tab });

  return (
    <div className="aud">
      <AudienceHeader code={code} state={state} />

      <main className="aud-main">
        {state.sessionState === "lobby" && (
          <p className="aud-banner" role="status">
            Waiting for the presenter to start the session.
          </p>
        )}
        {general && (
          <Notice id={general.id} text={ERROR_TEXT[general.code] ?? general.message} onDismiss={() => dispatch({ type: "dismissNotice" })} />
        )}

        <section id={panelId("qa")} role="tabpanel" aria-labelledby={tabId("qa")} hidden={ui.tab !== "qa"}>
          <QuestionsPanel
            state={state}
            questions={questions}
            dispatch={dispatch}
            client={client}
            sort={ui.sort}
            onSort={(sort) => uiDispatch({ type: "sort", sort })}
            activity={activity}
            now={now}
          />
        </section>
        <section id={panelId("poll")} role="tabpanel" aria-labelledby={tabId("poll")} hidden={ui.tab !== "poll"}>
          <PollPanel state={state} dispatch={dispatch} client={client} />
        </section>
        <section id={panelId("ai")} role="tabpanel" aria-labelledby={tabId("ai")} hidden={ui.tab !== "ai"}>
          {/* The pre-redesign assistant, until session 5 ports it. */}
          <div className="aud-panel aud-legacy">
            <Assistant state={state} available={assistant} ask={askAssistant} />
          </div>
        </section>
      </main>

      <ReactionFloats bursts={state.bursts} dispatch={dispatch} reduced={reduced} />
      <ReactionDock state={state} client={client} />
      <TabBar ui={ui} onSelect={select} />
    </div>
  );
}

function GateScreen({ title, code, children }: { title: string; code: string; children: React.ReactNode }) {
  return (
    <main className="gate">
      <span className="gate-code">{code}</span>
      <h1 className="gate-title">{title}</h1>
      {children}
    </main>
  );
}
