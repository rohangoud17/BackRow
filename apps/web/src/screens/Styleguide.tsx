/**
 * Every token and primitive, in both themes side by side. Dev builds only:
 * main.tsx loads this with a dynamic import behind import.meta.env.DEV, so it
 * is not in the production bundle.
 */
import { useEffect, useState } from "react";
import { REACTIONS } from "../theme/reactions";
import { ICONS, type IconName } from "../theme/icons";
import { Bar, Button, Card, Caret, Dots, Icon, IconButton, Pill, Tag, TextField, ThemeToggle, useToast } from "../components/ui";
import "../styles/styleguide.css";

const SWATCHES = [
  "bg", "surface", "ink", "strong", "primary", "t2", "t3", "t4", "line", "line2", "line3",
  "asoft", "atext", "atext2", "gsoft", "gtext", "osoft", "otext", "otext2", "nsoft", "dis",
  "live", "warn", "danger", "focus",
];

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function Styleguide() {
  const toast = useToast();
  const reduced = useReducedMotion();
  return (
    <main className="sg">
      <header className="sg-head">
        <h1>Style guide</h1>
        <p className="sg-note">
          Dev builds only. Reduced motion is <strong>{reduced ? "on" : "off"}</strong>
          {reduced && ": every animation below should be still"}.
        </p>
        <div className="sg-row">
          <Button variant="outline" size="sm" onClick={() => toast("Posted anonymously")}>
            Show a toast
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <div className="sg-themes">
        <Panel theme="br-dark" title="Dark" />
        <Panel theme="br-light" title="Light" />
      </div>
    </main>
  );
}

function Panel({ theme, title }: { theme: string; title: string }) {
  const [locked, setLocked] = useState(0);
  return (
    <section className={`sg-panel ${theme}`} aria-label={`${title} theme`}>
      <h2 className="sg-h">{title}</h2>

      <h3 className="sg-sub">Color</h3>
      <div className="sg-swatches">
        {SWATCHES.map((s) => (
          <div key={s} className="sg-swatch">
            <span style={{ background: `var(--${s})` }} />
            <code>--{s}</code>
          </div>
        ))}
      </div>

      <h3 className="sg-sub">Type</h3>
      <p className="sg-display">Be heard from the back row.</p>
      <p className="sg-code">F4JQJM</p>
      <p className="sg-label">Enter class code</p>
      <p>Body 15. Answers come only from this course's slides and readings.</p>
      <p className="sg-muted">Muted 13. The 6-character code is on the screen at the front.</p>

      <h3 className="sg-sub">Buttons</h3>
      <div className="sg-row">
        <Button>Post</Button>
        <Button variant="outline">I'm presenting</Button>
        <Button variant="ghost">Hide</Button>
        <Button variant="danger">End session</Button>
        <Button disabled>Disabled</Button>
      </div>
      <div className="sg-row">
        <Button size="sm" variant="ghost">Mark answered</Button>
        <Button size="lg" iconEnd="arrowRight">Join class</Button>
        <Button variant="ghost" caps={false} size="sm">What does K[i][w] mean?</Button>
      </div>
      <div className="sg-row">
        <IconButton icon="sun" label="Switch to light mode" />
        <IconButton icon="plus" label="New chat" size="sm" />
        <IconButton icon="chevronRight" label="Collapse" size="sm" />
      </div>

      <h3 className="sg-sub">Labels</h3>
      <div className="sg-row">
        <Tag tone="accent">Your question</Tag>
        <Tag tone="green">Answered in class</Tag>
        <Tag tone="orange" caps>New</Tag>
        <Tag tone="neutral" caps>Draft</Tag>
        <Pill pulse>12 connected</Pill>
        <Pill tone="warn">Reconnecting…</Pill>
        <Pill tone="bad">Disconnected</Pill>
      </div>

      <h3 className="sg-sub">Fields</h3>
      <div className="sg-fields">
        <TextField label="Course name" placeholder="CS 483 · Algorithms" />
        <TextField label="Creator key" type="password" hint="Forgotten when you close this tab." />
        <TextField label="Course token" error="Unknown course, or the course token is wrong." />
        <TextField label="Disabled" disabled value="Locked while live" readOnly />
      </div>

      <h3 className="sg-sub">Reactions</h3>
      <div className="sg-row">
        {REACTIONS.map((r) => (
          <span key={r.label} className="sg-reaction" style={{ color: r.color }}>
            <Icon name={r.icon} strokeWidth={2.2} />
            <span>{r.label}</span>
          </span>
        ))}
      </div>

      <h3 className="sg-sub">Icons</h3>
      <div className="sg-icons">
        {(Object.keys(ICONS) as IconName[]).map((n) => (
          <span key={n} title={n}>
            <Icon name={n} />
            <code>{n}</code>
          </span>
        ))}
      </div>

      <h3 className="sg-sub">Activity and motion</h3>
      <Card title="Course assistant">
        <p className="sg-muted">
          Searching the course material <Dots />
        </p>
        <p>
          Each cell holds the best total value so far
          <Caret />
        </p>
        <div className="sg-bars">
          {[0.8, 0.45, 0.2].map((v) => (
            <Bar key={v} value={v} />
          ))}
          <Bar value={0.6} color="var(--react-confused)" size="sm" />
        </div>
        <div className="sg-row">
          <Button size="sm" variant="ghost" onClick={() => setLocked((n) => n + 1)}>
            Replay lock
          </Button>
          <span key={locked} className="sg-lock" aria-hidden>
            A
          </span>
          <span className="sg-sweep" aria-hidden />
        </div>
      </Card>
    </section>
  );
}
