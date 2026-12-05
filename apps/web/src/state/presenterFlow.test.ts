import type { DocumentSummary } from "@backrow/shared";
import type { PresenterSecrets } from "../lib/presenterStore";
import {
  assistantSummary,
  canVisit,
  courseLocked,
  defaultStep,
  joinLink,
  liveAction,
  liveNote,
  stepMark,
  STEPS,
} from "./presenterFlow";

const course = { courseId: "c1", courseToken: "t", name: "CS 311" };
const session = { sessionCode: "ACDEFG", presenterToken: "p", withCourse: true };
const none: PresenterSecrets = {};
const withCourse: PresenterSecrets = { course };
const live: PresenterSecrets = { course, session };

const doc = (status: DocumentSummary["status"], extra: Partial<DocumentSummary> = {}): DocumentSummary => ({
  docId: Math.random().toString(36),
  title: "t",
  filename: "t.pdf",
  status,
  bytes: 10,
  uploadedAt: 0,
  ...extra,
});

describe("steps", () => {
  test("three steps in order", () => {
    expect(STEPS.map((s) => s.label)).toEqual(["Course material", "Session", "Live"]);
  });

  test("opens on Live when a session exists, otherwise Course material", () => {
    expect(defaultStep(none)).toBe("course");
    expect(defaultStep(withCourse)).toBe("course");
    expect(defaultStep(live)).toBe("live");
    expect(defaultStep({ session })).toBe("live");
  });

  test("Live needs a session", () => {
    expect(canVisit("live", none)).toBe(false);
    expect(canVisit("live", withCourse)).toBe(false);
    expect(canVisit("live", live)).toBe(true);
    expect(canVisit("course", none)).toBe(true);
    expect(canVisit("session", none)).toBe(true);
  });

  test("the course is locked once a session exists", () => {
    expect(courseLocked(withCourse)).toBe(false);
    expect(courseLocked(live)).toBe(true);
  });

  test("marks", () => {
    expect(stepMark("course", "course", none)).toBe("current");
    expect(stepMark("session", "course", none)).toBe("todo");
    expect(stepMark("live", "course", none)).toBe("locked");
    // Moving on to Session marks Course done, even without a course (it's optional).
    expect(stepMark("course", "session", none)).toBe("done");
    // An attached course counts as done from anywhere.
    expect(stepMark("course", "course", withCourse)).toBe("current");
    expect(stepMark("course", "session", withCourse)).toBe("done");
    // With a session, the first two are done even when looking back.
    expect(stepMark("session", "course", live)).toBe("done");
    expect(stepMark("course", "live", live)).toBe("done");
    expect(stepMark("live", "course", live)).toBe("todo");
  });
});

describe("assistantSummary", () => {
  test("no course", () => {
    expect(assistantSummary(undefined, undefined)).toEqual({
      text: "No course material: the session runs without the assistant.",
      warn: false,
    });
  });

  test("counts ready documents only", () => {
    expect(assistantSummary(course, [doc("ready"), doc("processing"), doc("failed")]).text).toBe(
      "The assistant will answer from CS 311 (1 document)."
    );
    expect(assistantSummary(course, [doc("ready"), doc("ready")]).text).toBe(
      "The assistant will answer from CS 311 (2 documents)."
    );
  });

  test("warns when nothing is ready", () => {
    const r = assistantSummary(course, [doc("processing")]);
    expect(r.warn).toBe(true);
    expect(r.text).toMatch(/no ready documents/);
    expect(assistantSummary(course, []).warn).toBe(true);
  });

  test("falls back to the id and to no count while loading", () => {
    expect(assistantSummary({ courseId: "c9", courseToken: "x" }, undefined)).toEqual({
      text: "The assistant will answer from c9.",
      warn: false,
    });
  });
});

describe("liveAction", () => {
  test("Start from the lobby, End (with confirmation) when active", () => {
    expect(liveAction("lobby", true)).toEqual({ to: "active", label: "Start session", confirm: false });
    expect(liveAction("active", true)).toEqual({ to: "closed", label: "End session", confirm: true });
  });

  test("nothing when closed, unknown or not joined", () => {
    expect(liveAction("closed", true)).toBeUndefined();
    expect(liveAction(undefined, true)).toBeUndefined();
    expect(liveAction("lobby", false)).toBeUndefined();
  });
});

describe("liveNote", () => {
  test("states", () => {
    expect(liveNote(undefined, undefined, false, 0)).toBe("Connecting…");
    expect(liveNote("lobby", undefined, true, 1)).toMatch(/^Not started · 1 connected\./);
    expect(liveNote("active", undefined, true, 12)).toBe("Live · 12 connected");
    expect(liveNote("closed", undefined, true, 3)).toMatch(/^Ended/);
  });

  test("an expired session wins", () => {
    expect(liveNote(undefined, "SESSION_NOT_FOUND", false, 0)).toMatch(/no longer exists/);
  });

  test("rejoining an ended session (after a reload) reads as ended, not connecting", () => {
    expect(liveNote(undefined, "SESSION_CLOSED", false, 0)).toMatch(/^Ended/);
  });
});

test("joinLink carries only the public code", () => {
  expect(joinLink("https://x.test", "ACDEFG")).toBe("https://x.test/join/ACDEFG");
});
