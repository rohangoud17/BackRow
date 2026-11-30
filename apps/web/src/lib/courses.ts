/**
 * The course endpoints (packages/rag/src/handlers/courses.ts). Same error shape
 * as the sessions API: `{error, code}`, surfaced as an HttpError.
 */
import { HttpError } from "@backrow/client";
import { CREATOR_KEY_HEADER, COURSE_TOKEN_HEADER, type DocumentSummary } from "@backrow/shared";
import { HTTP_URL } from "./config";

async function call<T>(method: string, path: string, headers: Record<string, string>, body?: unknown): Promise<T> {
  const res = await fetch(`${HTTP_URL}${path}`, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string; message?: string };
  if (!res.ok) throw new HttpError(res.status, json.code, json.error ?? json.message ?? `HTTP ${res.status}`);
  return json as T;
}

export const createCourse = (creatorKey: string, name: string) =>
  call<{ courseId: string; name: string; courseToken: string }>(
    "POST",
    "/courses",
    { [CREATOR_KEY_HEADER]: creatorKey },
    { name }
  );

export const listDocuments = (courseId: string, courseToken: string) =>
  call<{ courseId: string; name: string; documents: DocumentSummary[] }>(
    "GET",
    `/courses/${encodeURIComponent(courseId)}/documents`,
    { [COURSE_TOKEN_HEADER]: courseToken }
  );

export const deleteDocument = (courseId: string, courseToken: string, docId: string) =>
  call<{ docId: string }>(
    "DELETE",
    `/courses/${encodeURIComponent(courseId)}/documents/${encodeURIComponent(docId)}`,
    { [COURSE_TOKEN_HEADER]: courseToken }
  );

/**
 * Upload a file: ask for a presigned POST, then send the file straight to S3,
 * exactly as the ingest smoke test does. The bytes never pass through Lambda.
 */
export async function uploadDocument(courseId: string, courseToken: string, file: File): Promise<string> {
  const start = await call<{
    docId: string;
    contentType: string;
    upload: { url: string; fields: Record<string, string> };
  }>("POST", `/courses/${encodeURIComponent(courseId)}/documents`, { [COURSE_TOKEN_HEADER]: courseToken }, {
    filename: file.name,
    bytes: file.size,
  });

  const form = new FormData();
  for (const [k, v] of Object.entries(start.upload.fields)) form.append(k, v);
  form.append("file", new Blob([file], { type: start.contentType }), file.name);
  const res = await fetch(start.upload.url, { method: "POST", body: form });
  if (res.status !== 204 && res.status !== 201 && res.status !== 200) {
    // S3 answers a broken policy condition (size or type) with 403 and XML.
    throw new HttpError(res.status, res.status === 403 ? "FILE_TOO_LARGE" : undefined, `upload failed: ${res.status}`);
  }
  return start.docId;
}

/** Whether any document is still moving through ingest. */
export const ingestPending = (docs: DocumentSummary[]): boolean =>
  docs.some((d) => d.status === "uploading" || d.status === "processing" || d.status === "deleting");
