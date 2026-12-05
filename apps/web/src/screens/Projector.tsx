/**
 * The projector view: `/present/screen`, on the big screen in the room.
 *
 * It joins as an audience connection and is read-only: it never asks, votes
 * or reacts, so it shows exactly what students see. It gets the session code
 * from the console tab over BroadcastChannel (code only, never a token), or
 * from a typed code when opened by hand. Lazy-loaded from main.tsx.
 */
import { useEffect, useMemo, useReducer, useRef, useState, type FormEvent } from "react";
import { lookupSession } from "@backrow/client";
import { isValidSessionCode, normalizeSessionCode } from "@backrow/shared";
import { HTTP_URL } from "../lib/config";
import { useBackrow } from "../lib/useBackrow";
import { useActivity } from "../lib/useActivity";
import { useReducedMotion } from "../lib/motion";
import { useNow } from "../lib/useLive";
import { useProjectorHandshake } from "../lib/projectorChannel";
import { useFlip, useFullscreen, useIdleCursor } from "../lib/useScreen";
import { checkSession, type Gate } from "../state/gate";
import { isNew, noArrivals, presenterPollView, trackArrivals } from "../state/moderation";
import { joinLink } from "../state/presenterFlow";
import {
  AUTO_MS,
  bubbleLeft,
  capBubbles,
  connectedText,
  initialMode,
  joinHost,
  modeReducer,
  pollStatus,
  topQuestions,
} from "../state/projector";
import type { RoomAction, RoomState } from "../state/room";
import { REACTIONS } from "../theme/reactions";
import { Button, Dots, Icon, IconButton, ThemeToggle } from "../components/ui";
import { QrCode } from "../components/projector/QrCode";
import "../styles/projector.css";

/** Matches the riseLg animation in projector.css, plus a little slack. */
const BUBBLE_MS = 3100;

export function Projector() {
  const { code, timedOut, setCode } = useProjectorHandshake();
  if (code) return <Session key={code} code={code} onChangeCode={() => setCode(undefined)} />;
  return (
    <Shell>
      {timedOut ? (
        <CodeEntry onCode={setCode} />
      ) : (
        <Message title="Projector view">
          <p role="status">
            Looking for the presenter console <Dots />
          </p>
        </Message>
      )}
    </Shell>
  );
}

/** The page frame: the controls every state shares. */
function Shell({ children, toolbar }: { children: React.ReactNode; toolbar?: React.ReactNode }) {
  const idle = useIdleCursor();
  const fs = useFullscreen();
  return (
    <div className={`pj${idle ? " is-idle" : ""}`}>
      <header className="pj-tools">
        {toolbar}
        <ThemeToggle />
        {fs.supported && (
          <IconButton icon={fs.on ? "shrink" : "expand"} label={fs.on ? "Exit full screen" : "Full screen"} onClick={fs.toggle} />
        )}
      </header>
      {children}
    </div>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="pj-msg">
      <h1 className="pj-msg-title">{title}</h1>
      {children}
    </main>
  );
}

function CodeEntry({ onCode, error }: { onCode: (code: string) => void; error?: string }) {
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | undefined>(error);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const c = normalizeSessionCode(value);
    if (!isValidSessionCode(c)) return setProblem("Session codes are 6 letters and numbers, as on the console.");
    onCode(c);
  };
  return (
    <Message title="Projector view">
      <p>No presenter console answered in this browser. Enter the session code to show it here.</p>
      <form className="pj-entry" onSubmit={submit} noValidate>
        <label htmlFor="pj-code" className="field-label">
          Session code
        </label>
        <div className="pj-entry-row">
          <input
            id="pj-code"
            className="input pj-entry-input"
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toUpperCase());
              setProblem(undefined);
            }}
            maxLength={8}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? "pj-code-error" : undefined}
          />
          <Button type="submit">Show session</Button>
        </div>
        {problem && (
          <span id="pj-code-error" className="field-error" role="alert">
            {problem}
          </span>
        )}
      </form>
    </Message>
  );
}

function Session({ code, onChangeCode }: { code: string; onChangeCode: () => void }) {
  const [gate, setGate] = useState<Gate>({ kind: "checking" });
  useEffect(() => {
    let live = true;
    checkSession(code, (c) => lookupSession(HTTP_URL, c)).then((g) => live && setGate(g));
    return () => {
      live = false;
    };
  }, [code]);
  const { state, dispatch } = useBackrow(gate.kind === "open" ? { role: "audience", sessionCode: code } : undefined);

  if (gate.kind === "checking") {
    return (
      <Shell>
        <Message title={code}>
          <p role="status">
            Checking the code <Dots />
          </p>
        </Message>
      </Shell>
    );
  }
  const ended = gate.kind === "ended" || state.fatal === "SESSION_CLOSED" || state.sessionState === "closed";
  if (gate.kind === "missing" || ended || state.fatal) {
    return (
      <Shell>
        <Message title={ended ? "Session ended" : "Session not found"}>
          <p>{ended ? `Session ${code} has ended. Thanks for taking part.` : `There's no session with the code ${code}.`}</p>
          <Button variant="outline" onClick={onChangeCode}>
            Show another session
          </Button>
        </Message>
      </Shell>
    );
  }
  return <Screen code={code} state={state} dispatch={dispatch} />;
}

function Screen({ code, state, dispatch }: { code: string; state: RoomState; dispatch: (a: RoomAction) => void }) {
  const reduced = useReducedMotion();
  const [m, modeDispatch] = useReducer(modeReducer, initialMode);
  const poll = state.poll && state.poll.state !== "draft" ? presenterPollView(state.poll, state.results) : undefined;
  const hasPoll = Boolean(poll);
  useEffect(() => {
    if (!m.auto) return;
    const t = setInterval(() => modeDispatch({ type: "tick", hasPoll }), AUTO_MS);
    return () => clearInterval(t);
  }, [m.auto, hasPoll]);

  const link = joinLink(window.location.origin, code);
  const pause = { over: () => modeDispatch({ type: "hover", over: true }), out: () => modeDispatch({ type: "hover", over: false }) };

  return (
    <Shell
      toolbar={
        <div className="pj-modes" role="group" aria-label="What to show">
          <button type="button" className="pj-mode" aria-pressed={m.mode === "qa" && !m.auto} onClick={() => modeDispatch({ type: "pick", mode: "qa" })}>
            Questions
          </button>
          <button type="button" className="pj-mode" aria-pressed={m.mode === "poll" && !m.auto} onClick={() => modeDispatch({ type: "pick", mode: "poll" })}>
            Poll
          </button>
          <button
            type="button"
            className="pj-mode"
            aria-pressed={m.auto}
            title={`Switch between questions and the poll every ${AUTO_MS / 1000} seconds. Pauses while the pointer is over the screen.`}
            onClick={() => modeDispatch({ type: "auto", on: !m.auto })}
          >
            Auto{m.auto && m.paused ? " · paused" : ""}
          </button>
        </div>
      }
    >
      <div className="pj-grid">
        <section className="pj-join" aria-label="How to join">
          <p className="pj-join-at">
            Join at <b>{joinHost(window.location.origin)}</b>
          </p>
          <p className="pj-code">
            <span aria-hidden="true">{code}</span>
            <span className="vh">Session code {code.split("").join(" ")}</span>
          </p>
          <div className="pj-qr-row">
            <QrCode className="pj-qr" text={link} label={`QR code that opens the join link, ${link}`} />
            <p className="pj-qr-hint">Scan with your phone camera. No app or account needed.</p>
          </div>
          <div className="pj-foot">
            <p className="pj-here">
              <span className={`pj-dot${state.joined ? "" : " is-off"}`} aria-hidden="true" />
              {state.joined ? connectedText(state.memberCount) : "Connecting…"}
            </p>
            <ul className="pj-reacts" aria-label="Reactions so far">
              {REACTIONS.map((r, i) => (
                <li key={r.label} className="pj-react" style={{ "--react": r.color } as React.CSSProperties}>
                  <Icon name={r.icon} size={22} strokeWidth={2.4} />
                  <span className="pj-react-n">{state.reactionTotals[i] ?? 0}</span>
                  <span className="vh">{r.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <main className="pj-main" onPointerEnter={pause.over} onPointerLeave={pause.out} onFocus={pause.over} onBlur={pause.out}>
          {state.sessionState === "lobby" && (
            <p className="pj-banner" role="status">
              Waiting for the presenter to start the session.
            </p>
          )}
          {m.mode === "qa" ? <TopQuestions state={state} reduced={reduced} /> : <PollView poll={poll} />}
        </main>
      </div>
      <Bubbles bursts={state.bursts} dispatch={dispatch} reduced={reduced} />
    </Shell>
  );
}

function TopQuestions({ state, reduced }: { state: RoomState; reduced: boolean }) {
  const top = useMemo(() => topQuestions(state.questions), [state.questions]);
  const now = useNow(5000);
  const activity = useActivity(state.questionsLoaded ? state.questions : undefined, state.questionsEpoch, reduced);
  const [arrivals, setArrivals] = useState(noArrivals);
  useEffect(() => {
    if (state.questionsLoaded) setArrivals((a) => trackArrivals(a, state.questions, state.questionsEpoch, Date.now()));
  }, [state.questions, state.questionsEpoch, state.questionsLoaded]);
  const list = useRef<HTMLOListElement>(null);
  useFlip(list, top.map((q) => q.questionId).join(), reduced);

  return (
    <>
      <h1 className="pj-h">Top questions</h1>
      {!state.questionsLoaded ? (
        <p className="pj-empty" role="status">
          Loading questions <Dots />
        </p>
      ) : top.length === 0 ? (
        <p className="pj-empty">No questions yet. Ask from your phone, and the most upvoted show here.</p>
      ) : (
        <ol className="pj-qs" ref={list}>
          {top.map((q, i) => {
            const fresh = activity.fresh.includes(q.questionId);
            const bumped = activity.bumped.includes(q.questionId);
            return (
              <li key={q.questionId} data-flip={q.questionId} className={`pj-q${i === 0 ? " is-top" : ""}${fresh ? " is-fresh" : ""}`}>
                <span className="pj-q-votes">
                  <Icon name="up" size={22} strokeWidth={2.6} />
                  <span className={`pj-q-n${bumped ? " is-bumped" : ""}`}>{q.upvotes}</span>
                  <span className="vh">{q.upvotes === 1 ? "vote" : "votes"}</span>
                </span>
                <span className="pj-q-body">
                  <span className="pj-q-text">{q.text}</span>
                  {isNew(arrivals, q.questionId, now) && <span className="tag tag-orange tag-caps pj-new">New</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

function PollView({ poll }: { poll: ReturnType<typeof presenterPollView> }) {
  return (
    <>
      <h1 className="pj-h">Live poll</h1>
      {!poll ? (
        <p className="pj-empty">No poll right now. When the presenter launches one, results show here live.</p>
      ) : (
        <>
          <p className="pj-poll-q">{poll.question}</p>
          <ul className="pj-opts">
            {poll.options.map((o, i) => (
              <li key={i} className={`pj-opt${o.leading ? " is-leading" : ""}`}>
                <span className="pj-opt-head">
                  <span className="pj-opt-label">{o.label}</span>
                  <span className="pj-opt-pct">
                    {o.pct}%<span className="vh">, {o.count} {o.count === 1 ? "vote" : "votes"}</span>
                  </span>
                </span>
                <span className="pj-bar" aria-hidden="true">
                  <span className="pj-bar-fill" style={{ width: `${o.pct}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <p className="pj-poll-status">{pollStatus(poll.status === "closed" ? "closed" : "open", poll.total)}</p>
        </>
      )}
    </>
  );
}

/**
 * Reactions from the room rising up the right edge. Capped, and each removed
 * on a timer (never on animationend), so none get stuck under reduced motion,
 * when nothing is drawn at all.
 */
function Bubbles({ bursts, dispatch, reduced }: { bursts: RoomState["bursts"]; dispatch: (a: RoomAction) => void; reduced: boolean }) {
  const scheduled = useRef(new Map<number, number>());
  useEffect(() => {
    for (const b of bursts) {
      if (scheduled.current.has(b.id)) continue;
      const t = window.setTimeout(() => {
        scheduled.current.delete(b.id);
        dispatch({ type: "burstDone", id: b.id });
      }, reduced ? 0 : BUBBLE_MS);
      scheduled.current.set(b.id, t);
    }
  }, [bursts, dispatch, reduced]);
  useEffect(() => {
    const pending = scheduled.current;
    return () => pending.forEach((t) => clearTimeout(t));
  }, []);
  if (reduced) return null;
  return (
    <div className="pj-bubbles" aria-hidden="true">
      {capBubbles(bursts).map((b) => {
        const r = REACTIONS[b.index];
        if (!r) return null;
        return (
          <span key={b.id} className="pj-bubble" style={{ left: `${bubbleLeft(b.index, b.id)}%`, background: r.color }}>
            <Icon name={r.icon} size={26} strokeWidth={2.4} />
          </span>
        );
      })}
    </div>
  );
}
