import { MAX_TEXT_UPLOAD_BYTES, MAX_UPLOAD_BYTES, type DocumentSummary } from "@backrow/shared";
import {
  docView,
  formatBytes,
  initialUploads,
  nextQueued,
  uploadPct,
  uploadsReducer,
  validateFile,
} from "./uploads";
import { FAIL_REASON_TEXT } from "./text";

describe("validateFile", () => {
  test("accepts PDF, txt and md within limits", () => {
    expect(validateFile("a.pdf", 1000)).toBeUndefined();
    expect(validateFile("A.PDF", MAX_UPLOAD_BYTES)).toBeUndefined();
    expect(validateFile("notes.txt", 10)).toBeUndefined();
    expect(validateFile("readme.md", MAX_TEXT_UPLOAD_BYTES)).toBeUndefined();
  });

  test("slides and docs: export to PDF", () => {
    expect(validateFile("deck.pptx", 10)).toMatch(/PDF/);
    expect(validateFile("essay.docx", 10)).toMatch(/PDF/);
  });

  test("other types", () => {
    expect(validateFile("photo.png", 10)).toBeDefined();
    expect(validateFile("noext", 10)).toBeDefined();
  });

  test("empty and too large", () => {
    expect(validateFile("a.pdf", 0)).toBe("This file is empty.");
    expect(validateFile("a.pdf", MAX_UPLOAD_BYTES + 1)).toMatch(/^Too large \(.*\)\. PDFs can be up to 25\.0 MB\.$/);
    expect(validateFile("a.txt", MAX_TEXT_UPLOAD_BYTES + 1)).toMatch(/Text files can be up to 2\.0 MB/);
  });
});

test("formatBytes", () => {
  expect(formatBytes(512)).toBe("512 B");
  expect(formatBytes(2048)).toBe("2 KB");
  expect(formatBytes(3.5 * 1024 * 1024)).toBe("3.5 MB");
});

describe("uploadsReducer", () => {
  const added = uploadsReducer(initialUploads, {
    type: "add",
    files: [
      { name: "a.pdf", size: 100 },
      { name: "deck.pptx", size: 100 },
      { name: "b.txt", size: 50 },
    ],
  });

  test("add validates each file and numbers them", () => {
    expect(added.items.map((u) => [u.id, u.phase])).toEqual([
      [1, "queued"],
      [2, "failed"],
      [3, "queued"],
    ]);
    expect(added.items[1].error).toMatch(/PDF/);
    expect(added.seq).toBe(3);
  });

  test("one at a time, in order", () => {
    expect(nextQueued(added)?.id).toBe(1);
    const s = uploadsReducer(added, { type: "start", id: 1 });
    expect(nextQueued(s)).toBeUndefined();
    const done = uploadsReducer(s, { type: "done", id: 1 });
    expect(done.items.map((u) => u.id)).toEqual([2, 3]);
    expect(nextQueued(done)?.id).toBe(3);
  });

  test("progress and percent", () => {
    let s = uploadsReducer(added, { type: "start", id: 1 });
    s = uploadsReducer(s, { type: "progress", id: 1, loaded: 40 });
    expect(uploadPct(s.items[0])).toBe(40);
    s = uploadsReducer(s, { type: "progress", id: 1, loaded: 500 });
    expect(uploadPct(s.items[0])).toBe(100);
  });

  test("failure keeps the row with its reason until dismissed", () => {
    let s = uploadsReducer(added, { type: "start", id: 1 });
    s = uploadsReducer(s, { type: "failed", id: 1, error: "nope" });
    expect(s.items[0]).toMatchObject({ phase: "failed", error: "nope" });
    expect(nextQueued(s)?.id).toBe(3);
    s = uploadsReducer(s, { type: "dismiss", id: 1 });
    expect(s.items.map((u) => u.id)).toEqual([2, 3]);
  });

  test("ids keep counting across adds", () => {
    const more = uploadsReducer(added, { type: "add", files: [{ name: "c.md", size: 1 }] });
    expect(more.items.at(-1)?.id).toBe(4);
  });
});

describe("docView", () => {
  const base: DocumentSummary = { docId: "d", title: "t", filename: "t.pdf", status: "ready", bytes: 1, uploadedAt: 0 };

  test("ready with pages", () => {
    expect(docView({ ...base, pages: 18 })).toEqual({ label: "Ready · 18 pages", tone: "green", busy: false, canDelete: true });
    expect(docView({ ...base, pages: 1 }).label).toBe("Ready · 1 page");
    expect(docView(base).label).toBe("Ready");
  });

  test("failed shows a human reason", () => {
    const v = docView({ ...base, status: "failed", failReason: "NOT_A_PDF" });
    expect(v).toMatchObject({ label: "Failed", tone: "orange", canDelete: true, reason: FAIL_REASON_TEXT.NOT_A_PDF });
    expect(docView({ ...base, status: "failed" }).reason).toBe(FAIL_REASON_TEXT.INTERNAL);
  });

  test("in flight: busy, can't delete", () => {
    for (const status of ["uploading", "processing", "deleting"] as const) {
      expect(docView({ ...base, status })).toMatchObject({ busy: true, canDelete: false, tone: "neutral" });
    }
    expect(docView({ ...base, status: "processing" }).label).toBe("Processing…");
  });
});
