import { useState } from "react";
import { lookupSession } from "@backrow/client";
import { CODE_ALPHABET, CODE_LENGTH } from "@backrow/shared";
import { HTTP_URL } from "../lib/config";
import { navigate } from "../lib/router";
import { httpErrorText } from "../state/text";

/** Uppercase, drop anything outside the code alphabet, cap at the code length. */
export const cleanCode = (raw: string): string =>
  [...raw.toUpperCase()].filter((c) => CODE_ALPHABET.includes(c)).join("").slice(0, CODE_LENGTH);

export function Home() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== CODE_LENGTH) return;
    setBusy(true);
    setError(undefined);
    try {
      const session = await lookupSession(HTTP_URL, code);
      if (!session) setError("There's no session with that code.");
      else if (session.state === "closed") setError("That session has ended.");
      else navigate(`/join/${code}`);
    } catch (err) {
      setError(httpErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="home">
      <h1>Backrow</h1>
      <p className="lede">Live polls, questions and reactions, plus an assistant that answers from the course material.</p>
      <form className="join-form" onSubmit={join}>
        <label htmlFor="code">Join a session</label>
        <input
          id="code"
          className="code-input"
          value={code}
          onChange={(e) => setCode(cleanCode(e.target.value))}
          placeholder="K7MXQP"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
        />
        <button disabled={busy || code.length !== CODE_LENGTH}>{busy ? "Checking…" : "Join"}</button>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
      </form>
      <p className="or">or</p>
      <button className="ghost big" onClick={() => navigate("/present")}>
        Start presenting
      </button>
    </main>
  );
}
