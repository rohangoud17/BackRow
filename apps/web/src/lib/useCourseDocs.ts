import { useCallback, useEffect, useState } from "react";
import type { DocumentSummary } from "@backrow/shared";
import { listDocuments } from "./courses";
import type { PresenterSecrets } from "./presenterStore";
import { httpErrorText } from "../state/text";
import { needsPolling } from "../state/uploads";

/** How often to re-list while a document is uploading, processing or deleting. */
export const DOC_POLL_MS = 3000;

/**
 * The attached course's documents. Re-lists every few seconds while anything
 * is still moving through ingest, so rows go Processing → Ready (or Failed)
 * on their own, and stops once everything has settled. An interrupted upload
 * (gap 16) never settles, so it doesn't count.
 */
export function useCourseDocs(course: PresenterSecrets["course"]) {
  const [docs, setDocs] = useState<DocumentSummary[]>();
  const [name, setName] = useState<string>();
  const [error, setError] = useState<string>();
  // Documents whose S3 upload failed in this tab. In memory only.
  const [interrupted, setInterrupted] = useState<ReadonlySet<string>>(() => new Set());
  const markInterrupted = useCallback((docId: string) => setInterrupted((s) => new Set(s).add(docId)), []);
  const courseId = course?.courseId;
  const courseToken = course?.courseToken;

  const refresh = useCallback(async () => {
    if (!courseId || !courseToken) return;
    try {
      const res = await listDocuments(courseId, courseToken);
      setDocs(res.documents);
      setName(res.name);
      setError(undefined);
    } catch (err) {
      setError(httpErrorText(err));
    }
  }, [courseId, courseToken]);

  useEffect(() => {
    setDocs(undefined);
    setName(undefined);
    setError(undefined);
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!docs || !needsPolling(docs, Date.now(), interrupted)) return;
    const t = setInterval(refresh, DOC_POLL_MS);
    return () => clearInterval(t);
  }, [docs, refresh, interrupted]);

  return { docs, name, error, refresh, interrupted, markInterrupted };
}
