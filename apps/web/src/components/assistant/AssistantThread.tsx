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
  /** Whose screen: changes the wording, not the behavior. */
  who?: "audience" | "presenter";
  /** One-tap prompts. Defaults to the generic starters; an empty list shows none. */
  prompts?: { label: string; items: readonly string[] };
  /** Extra header buttons (the presenter's collapse). Panel variant only. */
  headerActions?: React.ReactNode;
  /** The panel header's second line. */
  subtitle?: string;
  /** Id for the question field, so a shortcut can focus it. */
  inputId?: string;
}

const COPY = {
  audience: {
    note: "Answers come only from this course's material. If it isn't there, the assistant says so. Only you see your questions and answers.",
    emptyText: "The presenter hasn't attached course material, so the assistant can't answer questions here.",
    threadLabel: "Your questions to the assistant",
  },
  presenter: {
    // Gap 11: the presenter's asks are real asks.
    note: "Test what students will get. Answers use only your uploaded material, with page citations, and say so when it isn't covered. Your asks count toward the course's daily limit (200) and show up in insights.",
    emptyText: "This session was created without course material, so there's no assistant. Attach a course before creating the next session.",
    threadLabel: "Your questions to the assistant",
  },
};

/**
 * The course assistant thread. Questions and answers are private to the
 * asker: the server delivers assistant frames to the asking socket only.
 */
export function AssistantThread({
  state,
  available,
  ask,
  variant,
  who = "audience",
  prompts = { label: "Try asking", items: STARTER_PROMPTS },
  headerActions,
  subtitle,
  inputId,
}: Props) {
  const copy = COPY[who];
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
        {variant === "panel" && <PanelHeader actions={headerActions} subtitle={subtitle} />}
        <div className="asst-empty">
          <Icon name="file" size={28} />
          <p className="asst-empty-title">No course material for this session</p>
          <p className="asst-empty-text">{copy.emptyText}</p>
        </div>
      </div>
    );
  }

  const thread = (
    <>
      <p className="asst-note">{copy.note}</p>
      {views.length > 0 && (
        <ol className="asst-thread" aria-label={copy.threadLabel}>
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
      {!block && prompts.items.length > 0 && (
        <div className="asst-starters">
          <span className="asst-starters-label" id={`${hintId}-try`}>
            {prompts.label}
          </span>
          <div className="asst-starter-list" role="group" aria-labelledby={`${hintId}-try`}>
            {prompts.items.map((p) => (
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
      {variant === "panel" && <PanelHeader actions={headerActions} subtitle={subtitle} />}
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
        <label htmlFor={inputId ?? `${hintId}-input`} className="vh">
          Ask the course assistant
        </label>
        <div className="asst-composer-row">
          <input
            ref={inputRef}
            id={inputId ?? `${hintId}-input`}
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

function PanelHeader({ actions, subtitle }: { actions?: React.ReactNode; subtitle?: string }) {
  return (
    <header className="asst-head">
      <span className="asst-head-icon" aria-hidden="true">
        <Icon name="sparkle" size={18} />
      </span>
      <div className="asst-head-text">
        <h2 className="asst-title">Course assistant</h2>
        <p className="asst-sub">{subtitle ?? "Answers from this course's material"}</p>
      </div>
      {actions && <div className="asst-head-actions">{actions}</div>}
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
