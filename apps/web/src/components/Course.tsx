import { useCallback, useEffect, useRef, useState } from "react";
import type { DocumentSummary } from "@backrow/shared";
import { createCourse, deleteDocument, ingestPending, listDocuments, uploadDocument } from "../lib/courses";
import type { PresenterSecrets } from "../lib/presenterStore";
import { DOC_STATUS_TEXT, FAIL_REASON_TEXT, httpErrorText } from "../state/text";
import { Card, Empty } from "./common";

type Course = NonNullable<PresenterSecrets["course"]>;

interface Props {
  secrets: PresenterSecrets;
  update: (next: PresenterSecrets) => void;
  /** Course changes are locked once a session is running with it. */
  locked: boolean;
}

/** Create or attach a course, then manage its documents. */
export function CoursePanel({ secrets, update, locked }: Props) {
  if (!secrets.course) return <CourseSetup secrets={secrets} update={update} />;
  return (
    <Documents
      course={secrets.course}
      locked={locked}
      detach={() => update({ ...secrets, course: undefined })}
    />
  );
}

function CourseSetup({ secrets, update }: Omit<Props, "locked">) {
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [name, setName] = useState("");
  const [creatorKey, setCreatorKey] = useState(secrets.creatorKey ?? "");
  const [courseId, setCourseId] = useState("");
  const [courseToken, setCourseToken] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Course>();

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
    } catch (err) {
      setError(httpErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <Card title="Course created">
        <p>
          Save this course token somewhere safe. It's shown <strong>once</strong>; without it you can't upload to
          this course or attach it to a session again.
        </p>
        <dl className="kv">
          <dt>Course id</dt>
          <dd>
            <code>{created.courseId}</code>
          </dd>
          <dt>Course token</dt>
          <dd>
            <code className="secret">{created.courseToken}</code>
            <button className="ghost" onClick={() => navigator.clipboard?.writeText(created.courseToken)}>
              Copy
            </button>
          </dd>
        </dl>
        <button onClick={() => update({ ...secrets, creatorKey, course: created })}>I've saved it — continue</button>
      </Card>
    );
  }

  return (
    <Card title="Course material (optional)">
      <p className="meta">Attach a course so students can ask the assistant about its documents.</p>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={mode === "new"} className={mode === "new" ? "on" : ""} onClick={() => setMode("new")}>
          New course
        </button>
        <button
          role="tab"
          aria-selected={mode === "existing"}
          className={mode === "existing" ? "on" : ""}
          onClick={() => setMode("existing")}
        >
          Use existing
        </button>
      </div>
      {mode === "new" ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const c = await createCourse(creatorKey.trim(), name.trim());
              setCreated({ courseId: c.courseId, courseToken: c.courseToken, name: c.name });
            });
          }}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Course name, e.g. CS 311" maxLength={120} aria-label="Course name" />
          <input
            type="password"
            value={creatorKey}
            onChange={(e) => setCreatorKey(e.target.value)}
            placeholder="Creator key"
            autoComplete="off"
            aria-label="Creator key"
          />
          <button disabled={busy || !name.trim() || !creatorKey.trim()}>{busy ? "Creating…" : "Create course"}</button>
        </form>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const course = { courseId: courseId.trim(), courseToken: courseToken.trim() };
              // Checks the token before anything is stored.
              const res = await listDocuments(course.courseId, course.courseToken);
              update({ ...secrets, course: { ...course, name: res.name } });
            });
          }}
        >
          <input value={courseId} onChange={(e) => setCourseId(e.target.value)} placeholder="Course id" aria-label="Course id" />
          <input
            type="password"
            value={courseToken}
            onChange={(e) => setCourseToken(e.target.value)}
            placeholder="Course token"
            autoComplete="off"
            aria-label="Course token"
          />
          <button disabled={busy || !courseId.trim() || !courseToken.trim()}>{busy ? "Checking…" : "Attach course"}</button>
        </form>
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}

function Documents({ course, locked, detach }: { course: Course; locked: boolean; detach: () => void }) {
  const [docs, setDocs] = useState<DocumentSummary[]>();
  const [name, setName] = useState(course.name);
  const [error, setError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await listDocuments(course.courseId, course.courseToken);
      setDocs(res.documents);
      setName(res.name);
    } catch (err) {
      setError(httpErrorText(err));
    }
  }, [course.courseId, course.courseToken]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Poll while anything is still being ingested.
  useEffect(() => {
    if (!docs || !ingestPending(docs)) return;
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [docs, refresh]);

  const upload = async (file: File) => {
    setUploading(true);
    setError(undefined);
    try {
      await uploadDocument(course.courseId, course.courseToken, file);
      await refresh();
    } catch (err) {
      setError(httpErrorText(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const remove = async (docId: string) => {
    setError(undefined);
    try {
      await deleteDocument(course.courseId, course.courseToken, docId);
      await refresh();
    } catch (err) {
      setError(httpErrorText(err));
    }
  };

  return (
    <Card
      title={`Course: ${name ?? course.courseId}`}
      actions={
        !locked && (
          <button className="ghost" onClick={detach}>
            Detach
          </button>
        )
      }
    >
      <label className="upload">
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
          disabled={uploading}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
        <span className="button">{uploading ? "Uploading…" : "Upload a PDF, .txt or .md"}</span>
      </label>
      <p className="meta">PDF up to 25 MB and 300 pages; text up to 2 MB. Slides: export to PDF first.</p>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {!docs ? (
        <Empty>Loading documents…</Empty>
      ) : docs.length === 0 ? (
        <Empty>No documents yet. The assistant needs at least one ready document to answer.</Empty>
      ) : (
        <ul className="list">
          {docs.map((d) => (
            <li key={d.docId} className="doc">
              <div className="grow">
                <p>{d.title}</p>
                <p className="meta">
                  <span className={`tag ${d.status === "ready" ? "tag-ok" : d.status === "failed" ? "tag-bad" : ""}`}>
                    {DOC_STATUS_TEXT[d.status]}
                  </span>
                  {d.pages !== undefined && ` ${d.pages} pages`}
                  {d.chunkCount !== undefined && ` · ${d.chunkCount} passages`}
                </p>
                {d.failReason && <p className="meta bad">{FAIL_REASON_TEXT[d.failReason]}</p>}
              </div>
              {(d.status === "ready" || d.status === "failed") && (
                <button className="ghost" onClick={() => remove(d.docId)} aria-label={`Delete ${d.title}`}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
