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

export interface DocView {
  label: string;
  tone: "green" | "orange" | "neutral";
  /** Show "Processing" dots. */
  busy: boolean;
  reason?: string;
  canDelete: boolean;
}

/** One document row: "Ready · 18 pages", "Processing…", "Failed" plus why. */
export function docView(d: DocumentSummary): DocView {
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
