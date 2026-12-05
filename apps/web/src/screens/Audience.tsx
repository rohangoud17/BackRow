import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { lookupSession } from "@backrow/client";
import { visibleToAudience } from "@backrow/shared";
import { HTTP_URL } from "../lib/config";
import { useBackrow } from "../lib/useBackrow";
import { useActivity } from "../lib/useActivity";
import { useMediaQuery, useReducedMotion } from "../lib/motion";
import { checkSession, type Gate } from "../state/gate";
import { audienceUiReducer, initialAudienceUi, type Tab } from "../state/audienceUi";
import { finishedAsks } from "../state/assistantThread";
import { ERROR_TEXT } from "../state/text";
import { Dots, Link, Notice } from "../components/ui";
import { AudienceHeader } from "../components/audience/AudienceHeader";
import { QuestionsPanel } from "../components/audience/QuestionsPanel";
import { PollPanel } from "../components/audience/PollPanel";
import { ReactionDock, ReactionFloats } from "../components/audience/Reactions";
import { TabBar, panelId, tabId } from "../components/audience/TabBar";
import { AssistantThread } from "../components/assistant/AssistantThread";
import "../styles/audience.css";
import "../styles/assistant.css";

/** Question ages ("3 min ago") refresh this often. */
const CLOCK_MS = 30_000;

/** At this width and up, the assistant moves from a tab to a side panel. */
export const WIDE_QUERY = "(min-width: 1024px)";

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
  const wide = useMediaQuery(WIDE_QUERY);
  const [ui, uiDispatch] = useReducer(audienceUiReducer, initialAudienceUi);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(t);
  }, []);
  useEffect(() => uiDispatch({ type: "wide", wide }), [wide]);

  const questions = useMemo(() => visibleToAudience(state.questions), [state.questions]);
  const activity = useActivity(state.questionsLoaded ? questions : undefined, state.questionsEpoch, reduced);
  const openPoll = state.poll?.state === "open" ? state.poll.pollId : undefined;
  const answers = finishedAsks(state.asks);
  const syncedEpoch = useRef(0);
  useEffect(() => {
    if (!state.questionsLoaded) return;
    const baseline = state.questionsEpoch !== syncedEpoch.current;
    syncedEpoch.current = state.questionsEpoch;
    uiDispatch({ type: "sync", questionIds: questions.map((q) => q.questionId), openPoll, answers, baseline });
  }, [questions, openPoll, answers, state.questionsLoaded, state.questionsEpoch]);

  const general = state.notice?.area === "general" || state.notice?.area === "presenter" ? state.notice : undefined;
  const select = (tab: Tab) => uiDispatch({ type: "tab", tab });

  const top = (
    <>
      {state.sessionState === "lobby" && (
        <p className="aud-banner" role="status">
          Waiting for the presenter to start the session.
        </p>
      )}
      {general && (
        <Notice id={general.id} text={ERROR_TEXT[general.code] ?? general.message} onDismiss={() => dispatch({ type: "dismissNotice" })} />
      )}
    </>
  );
  const questionsPanel = (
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
  );
  const assistantThread = (variant: "tab" | "panel") => (
    <AssistantThread state={state} available={assistant} ask={askAssistant} variant={variant} />
  );

  if (wide) {
    return (
      <div className="aud aud-wide">
        <AudienceHeader code={code} state={state} />
        <div className="aud-body">
          <div className="aud-col">
            <main className="aud-main">
              {top}
              <PollPanel state={state} dispatch={dispatch} client={client} hideEmpty />
              <h2 className="aud-section">Questions</h2>
              {questionsPanel}
            </main>
            <ReactionFloats bursts={state.bursts} dispatch={dispatch} reduced={reduced} />
            <ReactionDock state={state} client={client} />
          </div>
          <aside className="aud-aside" aria-label="Course assistant">
            {assistantThread("panel")}
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="aud">
      <AudienceHeader code={code} state={state} />

      <main className="aud-main">
        {top}
        <section id={panelId("qa")} role="tabpanel" aria-labelledby={tabId("qa")} hidden={ui.tab !== "qa"}>
          {questionsPanel}
        </section>
        <section id={panelId("poll")} role="tabpanel" aria-labelledby={tabId("poll")} hidden={ui.tab !== "poll"}>
          <PollPanel state={state} dispatch={dispatch} client={client} />
        </section>
        <section id={panelId("ai")} role="tabpanel" aria-labelledby={tabId("ai")} hidden={ui.tab !== "ai"}>
          {assistantThread("tab")}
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
