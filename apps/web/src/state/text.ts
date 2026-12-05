/**
 * Every sentence the UI shows for a server code, in one place.
 *
 * Keyed by the closed sets in @backrow/shared, so a new code added there is a
 * type error here until it gets a sentence.
 */
import type { DocumentFailReason, DocumentStatus, ErrorCode } from "@backrow/shared";
import type { Ask } from "./room";

export const ERROR_TEXT: Record<ErrorCode, string> = {
  BAD_REQUEST: "That couldn't be sent. Check it and try again.",
  SESSION_NOT_FOUND: "There's no session with that code.",
  SESSION_CLOSED: "This session has ended.",
  NOT_JOINED: "Reconnecting to the session…",
  FORBIDDEN: "Only the presenter can do that.",
  INTERNAL: "Something went wrong on our side. Try again.",
  POLL_NOT_FOUND: "That poll no longer exists.",
  POLL_NOT_OPEN: "Voting isn't open on this poll.",
  ALREADY_VOTED: "You've already voted on this poll.",
  INVALID_TRANSITION: "That change isn't allowed from the current state.",
  QUESTION_NOT_FOUND: "That question no longer exists.",
  ALREADY_UPVOTED: "You've already upvoted that question.",
  RATE_LIMITED: "Slow down a little — wait a few seconds and try again.",
  ASSISTANT_UNAVAILABLE: "The assistant isn't available in this session (no course material attached).",
  ASSISTANT_BUSY: "The assistant has reached today's limit for this course. Try again tomorrow.",
};

/** Why an ask failed before an answer started. */
export function askFailureText(a: Ask): string {
  if (a.failure === "TIMEOUT") return "No reply from the assistant. Try asking again.";
  if (a.failure === "RATE_LIMITED") return "One question every 10 seconds — wait a moment and ask again.";
  if (a.failure) return ERROR_TEXT[a.failure];
  return ERROR_TEXT.INTERNAL;
}

export const DOC_STATUS_TEXT: Record<DocumentStatus, string> = {
  uploading: "Uploading…",
  processing: "Processing…",
  ready: "Ready",
  failed: "Failed",
  deleting: "Deleting…",
};

export const FAIL_REASON_TEXT: Record<DocumentFailReason, string> = {
  SCANNED_PDF: "This looks like a scanned PDF with no text layer. Export the original as a text PDF, or OCR it first.",
  PAGE_LIMIT: "Too many pages (the limit is 300). Split it and upload the parts.",
  TOO_LARGE: "The file is too large.",
  NOT_A_PDF: "This file isn't a valid PDF.",
  EMPTY_DOCUMENT: "No text could be found in this file.",
  EXTRACT_FAILED: "The PDF couldn't be read. It may be encrypted or damaged.",
  INTERNAL: "Processing failed on our side. Delete it and upload again.",
};

/**
 * HTTP error codes from the courses and sessions endpoints. Anything not listed
 * falls back to the server's own message.
 */
export const HTTP_ERROR_TEXT: Record<string, string> = {
  NOT_CONFIGURED: "Course creation isn't set up on this server yet (no access code configured).",
  INVALID_CREATOR_KEY: "That access code isn't right.",
  COURSE_LIMIT: "This access code has reached its course limit.",
  INVALID_COURSE_TOKEN: "Unknown course ID, or the course token is wrong.",
  COURSE_TOKEN_REQUIRED: "A course token is needed to attach a course.",
  EXPORT_TO_PDF: "PowerPoint and Word files aren't supported yet. Export to PDF and re-upload.",
  UNSUPPORTED_TYPE: "Only PDF, .txt and .md files can be uploaded.",
  FILE_TOO_LARGE: "That file is too large (PDF up to 25 MB, text up to 2 MB).",
  DOCUMENT_BUSY: "That document is still processing. Try again in a moment.",
  DOCUMENT_NOT_FOUND: "That document no longer exists.",
  BAD_REQUEST: "The request was rejected. Check the fields and try again.",
};

export function httpErrorText(err: unknown): string {
  const e = err as { code?: string; message?: string; status?: number };
  if (e?.code && HTTP_ERROR_TEXT[e.code]) return HTTP_ERROR_TEXT[e.code];
  if (e?.status && e.status >= 500) return ERROR_TEXT.INTERNAL;
  if (e instanceof TypeError) return "Couldn't reach the server. Check your connection.";
  return e?.message ?? ERROR_TEXT.INTERNAL;
}
