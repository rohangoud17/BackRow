/**
 * The presenter console's setup flow: Course material → Session → Live, and
 * the words the live join card shows. Pure, derived from the stored secrets
 * and the room state, so it is tested without React.
 */
import { canTransitionSession, type DocumentSummary, type SessionState } from "@backrow/shared";
import type { PresenterSecrets } from "../lib/presenterStore";

export type Step = "course" | "session" | "live";

export const STEPS: readonly { id: Step; label: string }[] = [
  { id: "course", label: "Course material" },
  { id: "session", label: "Session" },
  { id: "live", label: "Live" },
];

const index = (s: Step) => STEPS.findIndex((x) => x.id === s);

/** Where the console opens: Live if a session exists, otherwise Course material. */
export const defaultStep = (secrets: PresenterSecrets): Step => (secrets.session ? "live" : "course");

/** Live needs a session; the other steps can always be opened. */
export const canVisit = (step: Step, secrets: PresenterSecrets): boolean => step !== "live" || Boolean(secrets.session);

/**
 * Once a session exists the course can't change: the session was created with
 * (or without) it, and swapping courses wouldn't change what its assistant
 * answers from. Documents can still be added to or removed from it.
 */
export const courseLocked = (secrets: PresenterSecrets): boolean => Boolean(secrets.session);

export type StepMark = "current" | "done" | "todo" | "locked";

export function stepMark(step: Step, current: Step, secrets: PresenterSecrets): StepMark {
  if (step === current) return "current";
  if (!canVisit(step, secrets)) return "locked";
  const reached = Math.max(index(current), secrets.session ? 2 : secrets.course ? 1 : 0);
  return index(step) < reached ? "done" : "todo";
}

/** The Session step's line about the assistant. */
export function assistantSummary(course: PresenterSecrets["course"], docs: DocumentSummary[] | undefined): {
  text: string;
  warn: boolean;
} {
  if (!course) return { text: "No course material: the session runs without the assistant.", warn: false };
  const name = course.name ?? course.courseId;
  if (!docs) return { text: `The assistant will answer from ${name}.`, warn: false };
  const ready = docs.filter((d) => d.status === "ready").length;
  if (ready === 0) {
    return {
      text: `${name} has no ready documents yet, so the assistant can't answer until one finishes processing.`,
      warn: true,
    };
  }
  return { text: `The assistant will answer from ${name} (${ready} ${ready === 1 ? "document" : "documents"}).`, warn: false };
}

export type LiveAction = { to: SessionState; label: string; confirm: boolean } | undefined;

/** The one lifecycle button on the join card. Ending asks first: it can't be undone. */
export function liveAction(state: SessionState | undefined, joined: boolean): LiveAction {
  if (!state || !joined) return undefined;
  if (state === "lobby" && canTransitionSession("lobby", "active")) return { to: "active", label: "Start session", confirm: false };
  if (state === "active" && canTransitionSession("active", "closed")) return { to: "closed", label: "End session", confirm: true };
  return undefined;
}

/** The join card's status line. Counts every connection, presenter and projector included (gap 3). */
export function liveNote(
  state: SessionState | undefined,
  fatal: string | undefined,
  joined: boolean,
  memberCount: number
): string {
  if (fatal === "SESSION_NOT_FOUND") return "This session no longer exists. Sessions expire after a day.";
  // Rejoining an ended session is refused with SESSION_CLOSED (no state comes back).
  if (state === "closed" || fatal === "SESSION_CLOSED") return "Ended. Students see “Session ended”.";
  if (!joined || !state) return "Connecting…";
  const people = `${memberCount} connected`;
  if (state === "lobby") return `Not started · ${people}. Students who join see a waiting screen until you start.`;
  return `Live · ${people}`;
}

/** The join link students open; the code is public (it's on the screen). */
export const joinLink = (origin: string, code: string): string => `${origin}/join/${code}`;
