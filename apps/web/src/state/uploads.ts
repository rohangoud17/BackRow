/**
 * The presenter's upload queue and document labels. Pure: files are checked
 * here before any request (type and size, with the same rules the server
 * applies), and the queue is a reducer the drop zone feeds.
 */
import { classifyUpload, type DocumentSummary } from "@backrow/shared";
import { DOC_STATUS_TEXT, FAIL_REASON_TEXT } from "./text";

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Why a file can't be uploaded, before asking the server. Undefined if it can. */
export function validateFile(name: string, size: number): string | undefined {
  const c = classifyUpload(name);
  if (!c.ok) return c.message;
  if (size === 0) return "This file is empty.";
  if (size > c.maxBytes) {
    return c.ext === "pdf"
      ? `Too large (${formatBytes(size)}). PDFs can be up to ${formatBytes(c.maxBytes)}.`
      : `Too large (${formatBytes(size)}). Text files can be up to ${formatBytes(c.maxBytes)}.`;
  }
  return undefined;
}

export interface Upload {
  id: number;
  name: string;
  size: number;
  loaded: number;
  phase: "queued" | "uploading" | "failed";
  error?: string;
}

export interface UploadState {
  items: Upload[];
  seq: number;
}

export type UploadAction =
  | { type: "add"; files: { name: string; size: number }[] }
  | { type: "start"; id: number }
  | { type: "progress"; id: number; loaded: number }
  /** Sent to S3: the document row takes over from here (Processing). */
  | { type: "done"; id: number }
  | { type: "failed"; id: number; error: string }
  | { type: "dismiss"; id: number };

export const initialUploads: UploadState = { items: [], seq: 0 };

export function uploadsReducer(s: UploadState, a: UploadAction): UploadState {
  switch (a.type) {
    case "add": {
      let seq = s.seq;
      const added = a.files.map((f): Upload => {
        const error = validateFile(f.name, f.size);
        return { id: ++seq, name: f.name, size: f.size, loaded: 0, phase: error ? "failed" : "queued", error };
      });
      return { seq, items: [...s.items, ...added] };
    }
    case "start":
      return patch(s, a.id, { phase: "uploading", loaded: 0 });
    case "progress":
      return patch(s, a.id, { loaded: a.loaded });
    case "failed":
      return patch(s, a.id, { phase: "failed", error: a.error });
    case "done":
    case "dismiss":
      return { ...s, items: s.items.filter((u) => u.id !== a.id) };
  }
}

function patch(s: UploadState, id: number, p: Partial<Upload>): UploadState {
  return { ...s, items: s.items.map((u) => (u.id === id ? { ...u, ...p } : u)) };
}

/** The next file to send: one at a time, in the order they were dropped. */
export const nextQueued = (s: UploadState): Upload | undefined =>
  s.items.some((u) => u.phase === "uploading") ? undefined : s.items.find((u) => u.phase === "queued");

export const uploadPct = (u: Upload): number => (u.size ? Math.min(100, Math.round((u.loaded / u.size) * 100)) : 0);

/**
 * A document left "uploading" this long is treated as interrupted (gap 16):
 * the browser's POST to S3 never finished, and the server neither moves it on
 * nor lets it be deleted.
 */
export const STUCK_UPLOAD_MS = 2 * 60_000;

const IN_FLIGHT = new Set<DocumentSummary["status"]>(["uploading", "processing", "deleting"]);

/**
 * Interrupted: the S3 upload failed in this tab (`interrupted` holds its id),
 * or the document has sat in "uploading" past `STUCK_UPLOAD_MS`.
 */
export function isInterrupted(d: DocumentSummary, now: number, interrupted: ReadonlySet<string>): boolean {
  if (d.status !== "uploading") return false;
  return interrupted.has(d.docId) || now - d.uploadedAt > STUCK_UPLOAD_MS;
}

/**
 * Keep re-listing while some document can still change on its own. An
 * interrupted upload never will, so it doesn't keep the polling going.
 */
export function needsPolling(docs: readonly DocumentSummary[], now: number, interrupted: ReadonlySet<string>): boolean {
  return docs.some((d) => IN_FLIGHT.has(d.status) && !isInterrupted(d, now, interrupted));
}

export interface DocView {
  label: string;
  tone: "green" | "orange" | "neutral";
  /** Show "Processing" dots. */
  busy: boolean;
  reason?: string;
  canDelete: boolean;
  /** Dimmed: an interrupted upload (gap 16). */
  muted?: boolean;
}

export const INTERRUPTED_TEXT = "Upload interrupted. Re-upload the file.";

/** One document row: "Ready · 18 pages", "Processing…", "Failed" plus why. */
export function docView(d: DocumentSummary, now = 0, interrupted: ReadonlySet<string> = new Set()): DocView {
  if (isInterrupted(d, now, interrupted)) {
    // The server refuses to delete it (DOCUMENT_BUSY), so there's no delete button.
    return { label: "Interrupted", tone: "neutral", busy: false, reason: INTERRUPTED_TEXT, canDelete: false, muted: true };
  }
  if (d.status === "ready") {
    const pages = d.pages !== undefined ? ` · ${d.pages} ${d.pages === 1 ? "page" : "pages"}` : "";
    return { label: `Ready${pages}`, tone: "green", busy: false, canDelete: true };
  }
  if (d.status === "failed") {
    return {
      label: "Failed",
      tone: "orange",
      busy: false,
      reason: d.failReason ? FAIL_REASON_TEXT[d.failReason] : FAIL_REASON_TEXT.INTERNAL,
      canDelete: true,
    };
  }
  return { label: DOC_STATUS_TEXT[d.status], tone: "neutral", busy: true, canDelete: false };
}
