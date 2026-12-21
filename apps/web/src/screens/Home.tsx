import { useRef, useState } from "react";
import { lookupSession } from "@backrow/client";
import { HTTP_URL } from "../lib/config";
import { navigate } from "../lib/router";
import { cleanCode, isComplete, joinOutcome, LOOKALIKE_HINT } from "../state/home";
import { httpErrorText } from "../state/text";
import { Button, Dots, Icon, Link, ThemeToggle } from "../components/ui";
import { CodeBoxes } from "../components/home/CodeBoxes";
import { Starfield } from "../components/home/Starfield";
import "../styles/home.css";

export function Home() {
  const [code, setCode] = useState("");
  const [lookalike, setLookalike] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // Bumped on every edit, so a lookup that returns after the code changed is ignored.
  const attempt = useRef(0);

  const ready = isComplete(code);

  const onInput = (raw: string) => {
    const cleaned = cleanCode(raw);
    attempt.current++;
    setBusy(false);
    setCode(cleaned.code);
    setLookalike(cleaned.rejected);
    setError(undefined);
  };

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    const mine = ++attempt.current;
    setBusy(true);
    setError(undefined);
    try {
      const outcome = joinOutcome(code, await lookupSession(HTTP_URL, code));
      if (mine !== attempt.current) return;
      if (outcome.kind === "go") navigate(outcome.path);
      else setError(outcome.text);
    } catch (err) {
      if (mine === attempt.current) setError(httpErrorText(err));
    } finally {
      if (mine === attempt.current) setBusy(false);
    }
  };

  const message = error ?? (lookalike ? LOOKALIKE_HINT : "");

  return (
    <div className="home">
      <Starfield />

      <header className="home-head">
        <span className="wordmark">Backrow</span>
        <nav className="home-actions" aria-label="Site">
          <Link to="/about" className="home-about">
            About
          </Link>
          <ThemeToggle />
          <Link to="/present" className="btn btn-outline btn-caps home-present">
            I'm presenting
          </Link>
        </nav>
      </header>

      <main className="home-main">
        <p className="home-eyebrow">
          <span className="dot dot-pulse home-live" aria-hidden="true" />
          Live classroom engagement
        </p>
        <h1 className="home-title">
          Be heard from
          <br />
          the back row.
        </h1>

        <form className="home-form" onSubmit={join} noValidate>
          <label htmlFor="code" className={`home-label${ready ? " is-locked" : ""}`}>
            {ready ? "Code locked in" : "Enter class code"}
          </label>
          <CodeBoxes
            id="code"
            code={code}
            onInput={onInput}
            locked={ready && !error}
            invalid={Boolean(error)}
            describedBy="code-hint code-msg"
          />
          <p id="code-hint" className="home-hint">
            The 6-character code is on the screen at the front.
          </p>
          <p id="code-msg" className={`home-msg${error ? " is-error" : ""}`} aria-live="polite">
            {message}
          </p>
          <Button
            type="submit"
            size="lg"
            variant={ready ? "primary" : "outline"}
            className={`home-join${ready && !busy ? " is-ready" : ""}`}
            disabled={!ready}
            aria-disabled={busy || undefined}
            aria-busy={busy || undefined}
          >
            {ready && !busy && <span className="home-sweep" aria-hidden="true" />}
            <span>{busy ? "Checking" : "Join class"}</span>
            {busy ? <Dots /> : <Icon name="arrowRight" size={18} strokeWidth={2.4} />}
          </Button>
        </form>
      </main>

      <footer className="home-foot">
        <span>Ask anonymously</span>
        <span aria-hidden="true">·</span>
        <span>Vote live</span>
        <span aria-hidden="true">·</span>
        <span>Answers from your slides</span>
      </footer>
    </div>
  );
}
