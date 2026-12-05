import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { SessionState } from "@backrow/shared";
import type { useBackrow } from "../../../lib/useBackrow";
import { useActivity } from "../../../lib/useActivity";
import { useReducedMotion } from "../../../lib/motion";
import { useInsightsRefresh, useNow, useReactionWindow, useSessionFlag } from "../../../lib/useLive";
import { CONFUSED_INDEX } from "../../../theme/reactions";
import { countsSince } from "../../../state/reactionWindow";
import { checkConfusion, CONFUSED_WINDOW_MS, dismissConfusion, quietAlert } from "../../../state/confusion";
import {
  expectedState,
  modToast,
  moderationOrder,
  noArrivals,
  pollToast,
  presenterPollView,
  sessionToast,
  trackArrivals,
  type ModAction,
} from "../../../state/moderation";
import { joinLink } from "../../../state/presenterFlow";
import {
  loadShortcutsEnabled,
  saveShortcutsEnabled,
  shortcutFor,
  stepIndex,
  type ShortcutAction,
} from "../../../state/shortcuts";
import type { Question } from "../../../state/room";
import { ERROR_TEXT } from "../../../state/text";
import { ConfirmDialog, Notice, useToast } from "../../ui";
import { JoinCard } from "../JoinCard";
import { ReactionsCard } from "./ReactionsCard";
import { QuestionsCard } from "./QuestionsCard";
import { PollCard } from "./PollCard";
import { InsightsCard } from "./InsightsCard";
import { ConfusionAlert } from "./ConfusionAlert";
import { AssistantPanel, ASK_INPUT_ID } from "./AssistantPanel";
import { ShortcutsDialog } from "./ShortcutsDialog";

type Backrow = ReturnType<typeof useBackrow>;

interface Props extends Backrow {
  session: { sessionCode: string; withCourse: boolean };
  courseName?: string;
  readyDocs?: number;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  onNewSession: () => void;
}

/** localStorage, or undefined where touching it throws (some privacy modes). */
function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** Re-render this often so windows, ages and NEW tags move on without events. */
const TICK_MS = 5000;

export const ASSISTANT_OPEN_KEY = "backrow.presenter.assistantOpen";

export function LiveConsole({
  session,
  state,
  dispatch,
  client,
  askAssistant,
  courseName,
  readyDocs,
  helpOpen,
  setHelpOpen,
  onNewSession,
}: Props) {
  const toast = useToast();
  const reduced = useReducedMotion();
  const now = useNow(TICK_MS);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [assistantOpen, setAssistantOpen] = useSessionFlag(ASSISTANT_OPEN_KEY, true);
  const [selected, setSelected] = useState<string>();
  const [keysOn, setKeysOn] = useState(() => loadShortcutsEnabled(safeLocalStorage()));
  const keysOnRef = useRef(keysOn);
  keysOnRef.current = keysOn;
  const setShortcuts = (on: boolean) => {
    setKeysOn(on);
    saveShortcutsEnabled(on, safeLocalStorage());
    toast(on ? "Keyboard shortcuts on" : "Keyboard shortcuts off");
  };

  // --- reactions and the confusion alert --------------------------------------
  const win = useReactionWindow(state.reactionTotals, state.joined);
  const recent = countsSince(win, now);
  const confusedTaps = countsSince(win, now, CONFUSED_WINDOW_MS)[CONFUSED_INDEX] ?? 0;
  const [alert, alertDispatch] = useReducer(
    (a: typeof quietAlert, act: { type: "check"; now: number; taps: number } | { type: "dismiss" }) =>
      act.type === "check" ? checkConfusion(a, act.now, act.taps) : dismissConfusion(a),
    quietAlert
  );
  useEffect(() => alertDispatch({ type: "check", now: Date.now(), taps: confusedTaps }), [confusedTaps, now]);

  // --- questions ----------------------------------------------------------------
  const questions = state.questionsLoaded ? state.questions : undefined;
  const activity = useActivity(questions, state.questionsEpoch, reduced);
  const [arrivals, setArrivals] = useState(noArrivals);
  useEffect(() => {
    if (questions) setArrivals((a) => trackArrivals(a, questions, state.questionsEpoch, Date.now()));
  }, [questions, state.questionsEpoch]);
  const ordered = useMemo(() => moderationOrder(state.questions), [state.questions]);

  // A moderation toast waits for the server to send the new state back.
  const pendingMod = useRef(new Map<string, { state: Question["state"]; text: string }>());
  useEffect(() => {
    for (const q of state.questions) {
      const p = pendingMod.current.get(q.questionId);
      if (p && q.state === p.state) {
        pendingMod.current.delete(q.questionId);
        toast(p.text);
      }
    }
  }, [state.questions, toast]);
  const moderate = (q: Question, action: ModAction) => {
    if (client.current?.moderateQuestion(q.questionId, action)) {
      pendingMod.current.set(q.questionId, { state: expectedState(action), text: modToast(q, action) });
    }
  };

  // --- session and poll toasts, on confirmed transitions only -------------------
  const prevSession = useRef(state.sessionState);
  useEffect(() => {
    const t = sessionToast(prevSession.current, state.sessionState);
    prevSession.current = state.sessionState;
    if (t) toast(t);
  }, [state.sessionState, toast]);

  const pollKey = state.poll ? { pollId: state.poll.pollId, state: state.poll.state } : undefined;
  const prevPoll = useRef<{ pollId: string; state: string } | null | undefined>(undefined);
  useEffect(() => {
    if (!state.questionsLoaded) return; // the join snapshot hasn't settled yet
    const t = pollToast(prevPoll.current, pollKey);
    prevPoll.current = pollKey ?? null;
    if (t) toast(t);
    // pollKey is derived from these two.
  }, [state.poll?.pollId, state.poll?.state, state.questionsLoaded, toast]);
  const pollView = presenterPollView(state.poll, state.results);

  // --- insights -----------------------------------------------------------------
  const available = session.withCourse && !state.assistantUnavailable;
  const refreshInsights = useInsightsRefresh(client, state.joined && session.withCourse);
  const [insightsAt, setInsightsAt] = useState<number>();
  useEffect(() => {
    if (state.insights) setInsightsAt(Date.now());
  }, [state.insights]);

  // --- actions shared by buttons and shortcuts -------------------------------
  const copy = () => {
    const link = joinLink(window.location.origin, session.sessionCode);
    navigator.clipboard?.writeText(link).then(
      () => toast("Join link copied"),
      () => toast(`Couldn't copy. The link is ${link}`)
    );
  };
  const lifecycle = (to: SessionState, confirm: boolean) => {
    if (confirm) setConfirmEnd(true);
    else client.current?.setSessionState(to);
  };
  const pollStep = () => {
    const p = state.poll;
    if (!p) return;
    if (p.state === "draft") client.current?.launchPoll(p.pollId);
    else if (p.state === "open") client.current?.closePoll(p.pollId);
  };

  const focusQuestion = (id: string) => {
    setSelected(id);
    (document.querySelector(`[data-qid="${CSS.escape(id)}"]`) as HTMLElement | null)?.focus();
  };

  const [focusAsk, setFocusAsk] = useState(0);
  useEffect(() => {
    if (focusAsk) document.getElementById(ASK_INPUT_ID)?.focus();
  }, [focusAsk]);

  const run = (action: ShortcutAction) => {
    const sel = state.questions.find((q) => q.questionId === selected);
    switch (action) {
      case "help":
        return setHelpOpen(true);
      case "copy":
        return copy();
      case "start":
        if (state.joined && state.sessionState === "lobby") client.current?.setSessionState("active");
        return;
      case "end":
        if (state.joined && state.sessionState === "active") setConfirmEnd(true);
        return;
      case "poll":
        if (!state.poll || state.poll.state === "closed") return toast("No poll to launch or close. Draft one first");
        return pollStep();
      case "insights":
        if (!session.withCourse) return;
        refreshInsights();
        return toast("Refreshing insights");
      case "assistant":
        return setAssistantOpen(!assistantOpen);
      case "ask":
        if (!assistantOpen) setAssistantOpen(true);
        return setFocusAsk((n) => n + 1);
      case "next":
      case "prev": {
        const i = stepIndex(ordered.findIndex((q) => q.questionId === selected), ordered.length, action === "next" ? 1 : -1);
        if (i >= 0) focusQuestion(ordered[i].questionId);
        return;
      }
      case "answer":
        if (sel && sel.state !== "hidden") moderate(sel, sel.state === "answered" ? "restore" : "answer");
        return;
      case "hide":
        if (sel) moderate(sel, sel.state === "hidden" ? "restore" : "hide");
        return;
    }
  };
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor(e, e.target as Element | null, keysOnRef.current);
      if (!action) return;
      e.preventDefault();
      runRef.current(action);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const notice =
    state.notice && ["presenter", "general", "poll", "qa"].includes(state.notice.area) ? state.notice : undefined;

  return (
    <div className={`lv${assistantOpen ? " has-asst" : ""}`}>
      <div className="lv-main">
        <h1 className="vh">Live session {session.sessionCode}</h1>
        {alert.open && (
          <ConfusionAlert
            taps={alert.taps}
            topic={state.insights?.topics[0]?.question}
            onDismiss={() => alertDispatch({ type: "dismiss" })}
          />
        )}
        {notice && (
          <Notice id={notice.id} text={ERROR_TEXT[notice.code] ?? notice.message} onDismiss={() => dispatch({ type: "dismissNotice" })} />
        )}
        <div className="lv-cols">
          <div className="lv-col lv-col-a">
            <JoinCard
              code={session.sessionCode}
              state={state.sessionState}
              fatal={state.fatal}
              joined={state.joined}
              memberCount={state.memberCount}
              withCourse={session.withCourse}
              onCopy={copy}
              onLifecycle={lifecycle}
              onNewSession={onNewSession}
            />
            <ReactionsCard counts={recent} reduced={reduced} />
          </div>
          <div className="lv-col lv-col-b">
            <QuestionsCard
              ordered={ordered}
              all={state.questions}
              arrivals={arrivals}
              activity={activity}
              now={now}
              joined={state.joined}
              selected={selected}
              onSelect={setSelected}
              onModerate={moderate}
            />
          </div>
          <div className="lv-col lv-col-c">
            <PollCard
              view={pollView}
              pollId={state.poll?.pollId}
              joined={state.joined}
              onCreate={(q, o) => Boolean(client.current?.createPoll(q, o))}
              onStep={pollStep}
            />
            <InsightsCard
              insights={state.insights}
              hasCourse={session.withCourse}
              joined={state.joined}
              updatedAt={insightsAt}
              onRefresh={refreshInsights}
            />
          </div>
        </div>
      </div>

      <AssistantPanel
        open={assistantOpen}
        onToggle={setAssistantOpen}
        state={state}
        available={available}
        ask={askAssistant}
        courseName={courseName}
        readyDocs={readyDocs}
      />

      <ConfirmDialog
        open={confirmEnd}
        title="End this session?"
        confirmLabel="End session"
        danger
        onCancel={() => setConfirmEnd(false)}
        onConfirm={() => {
          client.current?.setSessionState("closed");
          setConfirmEnd(false);
        }}
      >
        <p>
          Ending is final. Students can no longer ask, vote, react or use the assistant, and the session can't be
          restarted. You'd need a new session with a new code.
        </p>
      </ConfirmDialog>
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} enabled={keysOn} onEnabled={setShortcuts} />
    </div>
  );
}
