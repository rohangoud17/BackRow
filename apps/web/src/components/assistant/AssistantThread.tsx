import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { MAX_ASSISTANT_QUESTION } from "@backrow/shared";
import type { RoomState } from "../../state/room";
import {
  askView,
  canAsk,
  COMPOSER_HINT,
  composerBlock,
  STARTER_PROMPTS,
  type AskView,
  type CitationView,
} from "../../state/assistantThread";
import { useReducedMotion } from "../../lib/motion";
import { Button, Dots, Icon } from "../ui";

interface Props {
  state: RoomState;
  /** From GET /sessions/:code; false means no course is attached. */
  available: boolean;
  ask: (question: string) => boolean;
  /** "panel": its own scrolling thread with the composer pinned (desktop aside). "tab": flows in the page. */
  variant: "tab" | "panel";
}

/**
 * The course assistant thread. Questions and answers are private to the
 * asker: the server delivers assistant frames to the asking socket only.
 */
export function AssistantThread({ state, available, ask, variant }: Props) {
  const reduced = useReducedMotion();
  const [draft, setDraft] = useState("");
  const [openCite, setOpenCite] = useState<{ key: string; n: number }>();
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const hintId = useId();

  const views = state.asks.map(askView);
  const block = composerBlock(state, available);
  const latest = views[views.length - 1];

  // Follow the answer as it streams, but only if the reader is already at
  // the bottom: never yank someone back down while they read an older answer.
  const pinned = useRef(true);
  useEffect(() => {
    const el = variant === "panel" ? scrollRef.current : (endRef.current?.closest(".aud-main") as HTMLElement | null);
    if (!el) return;
    const onScroll = () => {
      pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [variant]);
  // A new ask always scrolls into view; a growing answer only while pinned.
  const asked = state.asks.length;
  useLayoutEffect(() => {
    if (asked) endRef.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [asked, reduced]);
  const textLength = latest?.segments.reduce((n, seg) => n + (seg.kind === "text" ? seg.text.length : 1), 0) ?? 0;
  const growth = `${latest?.phase}:${textLength}:${latest?.citations.length ?? 0}`;
  useLayoutEffect(() => {
    if (pinned.current) endRef.current?.scrollIntoView({ block: "nearest" });
  }, [growth]);

  const send = (text: string) => {
    const t = text.trim();
    if (!canAsk(state, available, t)) return false;
    if (!ask(t)) return false;
    pinned.current = true;
    return true;
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (send(draft)) setDraft("");
  };

  if (block === "unavailable") {
    return (
      <div className={`asst asst-${variant}`}>
        {variant === "panel" && <PanelHeader />}
        <div className="asst-empty">
          <Icon name="file" size={28} />
          <p className="asst-empty-title">No course material for this session</p>
          <p className="asst-empty-text">The presenter hasn't attached course material, so the assistant can't answer questions here.</p>
        </div>
      </div>
    );
  }

  const thread = (
    <>
      <p className="asst-note">
        Answers come only from this course's material. If it isn't there, the assistant says so. Only you see your questions and answers.
      </p>
      {views.length > 0 && (
        <ol className="asst-thread" aria-label="Your questions to the assistant">
          {views.map((v) => (
            <AskItem
              key={v.key}
              v={v}
              openCite={openCite?.key === v.key ? openCite.n : undefined}
              onCite={(n) => setOpenCite((o) => (o?.key === v.key && o.n === n ? undefined : { key: v.key, n }))}
              onRetry={() => {
                setDraft(v.question);
                inputRef.current?.focus();
              }}
            />
          ))}
        </ol>
      )}
      {!block && (
        <div className="asst-starters">
          <span className="asst-starters-label" id={`${hintId}-try`}>
            Try asking
          </span>
          <div className="asst-starter-list" role="group" aria-labelledby={`${hintId}-try`}>
            {STARTER_PROMPTS.map((p) => (
              <button key={p} type="button" className="asst-starter" onClick={() => send(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>
      )}
      <div ref={endRef} />
    </>
  );

  return (
    <div className={`asst asst-${variant}`}>
      {variant === "panel" && <PanelHeader />}
      {variant === "panel" ? (
        <div className="asst-scroll" ref={scrollRef}>
          {thread}
        </div>
      ) : (
        thread
      )}

      {/* What a screen reader hears for the newest ask: status, then whole sentences. */}
      <div className="vh" aria-live="polite">
        {latest && (latest.phase === "searching" ? "Searching the course material." : latest.spoken)}
      </div>

      <form className="asst-composer" onSubmit={submit}>
        <label htmlFor={`${hintId}-input`} className="vh">
          Ask the course assistant
        </label>
        <div className="asst-composer-row">
          <input
            ref={inputRef}
            id={`${hintId}-input`}
            className="input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={MAX_ASSISTANT_QUESTION}
            placeholder="Ask about the course…"
            autoComplete="off"
            enterKeyHint="send"
            aria-describedby={block ? `${hintId}-hint` : undefined}
          />
          <Button type="submit" disabled={!canAsk(state, available, draft)} caps={false}>
            Ask
          </Button>
        </div>
        {block && (
          <span id={`${hintId}-hint`} className="asst-hint">
            {COMPOSER_HINT[block]}
          </span>
        )}
      </form>
    </div>
  );
}

function PanelHeader() {
  return (
    <header className="asst-head">
      <span className="asst-head-icon" aria-hidden="true">
        <Icon name="sparkle" size={18} />
      </span>
      <div>
        <h2 className="asst-title">Course assistant</h2>
        <p className="asst-sub">Answers from this course's material</p>
      </div>
    </header>
  );
}

function AskItem({
  v,
  openCite,
  onCite,
  onRetry,
}: {
  v: AskView;
  openCite?: number;
  onCite: (n: number) => void;
  onRetry: () => void;
}) {
  const panelId = useId();
  const open = v.citations.find((c) => c.n === openCite);
  return (
    <li className="asst-item">
      <p className="asst-q">{v.question}</p>
      <div className={`asst-a asst-a-${v.tone}`}>
        {v.phase === "searching" ? (
          <span className="asst-searching">
            Searching the course material <Dots />
          </span>
        ) : v.phase === "failed" ? (
          <>
            <p className="asst-text">{v.failure}</p>
            <Button variant="ghost" size="sm" caps={false} onClick={onRetry}>
              Ask again
            </Button>
          </>
        ) : (
          <>
            <p className="asst-text">
              {v.segments.map((s, i) =>
                s.kind === "text" ? (
                  <span key={i}>{s.text}</span>
                ) : (
                  <span key={i} className="asst-mark">
                    [{s.n}]
                  </span>
                )
              )}
              {v.phase === "streaming" && <span className="caret" aria-hidden="true" />}
            </p>
            {v.citations.length > 0 && (
              <div className="asst-cites" role="group" aria-label="Sources">
                {v.citations.map((c) => (
                  <button
                    key={c.n}
                    type="button"
                    className={`asst-cite${openCite === c.n ? " is-open" : ""}`}
                    aria-expanded={openCite === c.n}
                    aria-controls={panelId}
                    aria-label={c.aria}
                    title={c.title}
                    onClick={() => onCite(c.n)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
            <div id={panelId} hidden={!open}>
              {open && <CitationDetail c={open} />}
            </div>
            {v.notes.map((n) => (
              <p key={n} className="asst-small">
                {n}
              </p>
            ))}
          </>
        )}
      </div>
    </li>
  );
}

function CitationDetail({ c }: { c: CitationView }) {
  return (
    <div className="asst-cite-detail">
      <b>{c.title}</b>
      <span>{c.page !== undefined ? `Page ${c.page}` : "Text document (no page numbers)"}</span>
    </div>
  );
}
