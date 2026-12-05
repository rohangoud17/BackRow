import { useEffect, useReducer, useRef, useState } from "react";
import type { DocumentSummary } from "@backrow/shared";
import { createCourse, deleteDocument, listDocuments, uploadDocument } from "../../lib/courses";
import type { PresenterSecrets } from "../../lib/presenterStore";
import { httpErrorText } from "../../state/text";
import {
  docView,
  formatBytes,
  initialUploads,
  nextQueued,
  uploadPct,
  uploadsReducer,
  type DocView,
  type Upload,
} from "../../state/uploads";
import { Button, ConfirmDialog, Dots, Icon, IconButton, Tag, TextField, useToast } from "../ui";
import { DropZone } from "./DropZone";

type Course = NonNullable<PresenterSecrets["course"]>;

interface Props {
  secrets: PresenterSecrets;
  update: (next: PresenterSecrets) => void;
  docs: {
    docs?: DocumentSummary[];
    name?: string;
    error?: string;
    refresh: () => Promise<void>;
    interrupted: ReadonlySet<string>;
    markInterrupted: (docId: string) => void;
  };
  locked: boolean;
  onContinue: () => void;
}

export function CourseStep({ secrets, update, docs, locked, onContinue }: Props) {
  const [created, setCreated] = useState<{ course: Course; creatorKey: string }>();

  return (
    <section className="pr-card" aria-labelledby="course-h">
      <h1 id="course-h" className="pr-h1">
        {created ? "Save your course token" : "Add your course material"}
      </h1>

      {created ? (
        <TokenOnce
          course={created.course}
          onDone={() => {
            update({ ...secrets, creatorKey: created.creatorKey, course: created.course });
            setCreated(undefined);
          }}
        />
      ) : !secrets.course ? (
        <>
          <p className="pr-lead">
            Optional. Upload slides or readings so students can ask the assistant about them. Skip this and the session
            runs without the assistant.
          </p>
          <CourseSetup
            creatorKey={secrets.creatorKey}
            onCreated={(course, creatorKey) => setCreated({ course, creatorKey })}
            onAttached={(course) => update({ ...secrets, course })}
          />
        </>
      ) : (
        <Documents
          course={secrets.course}
          docs={docs}
          locked={locked}
          detach={() => update({ ...secrets, course: undefined })}
        />
      )}

      {!created && (
        <div className="pr-foot">
          <Button caps={false} onClick={onContinue}>
            {secrets.course || locked ? "Continue to session" : "Continue without course material"}
          </Button>
        </div>
      )}
      <p className="pr-small">
        For your security, the access code and course token are forgotten when you close this tab. They're never put in
        a link.
      </p>
    </section>
  );
}

/* --- create or attach ------------------------------------------------------- */

function CourseSetup({
  creatorKey: savedKey,
  onCreated,
  onAttached,
}: {
  creatorKey?: string;
  onCreated: (c: Course, creatorKey: string) => void;
  onAttached: (c: Course) => void;
}) {
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [name, setName] = useState("");
  const [creatorKey, setCreatorKey] = useState(savedKey ?? "");
  const [courseId, setCourseId] = useState("");
  const [courseToken, setCourseToken] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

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

  const tabs = [
    { id: "new", label: "New course" },
    { id: "existing", label: "Existing course" },
  ] as const;

  return (
    <div className="pr-setup">
      <div className="pr-seg" role="group" aria-label="Course">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`pr-seg-btn${mode === t.id ? " is-on" : ""}`}
            aria-pressed={mode === t.id}
            onClick={() => {
              setMode(t.id);
              setError(undefined);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mode === "new" ? (
        <form
          className="pr-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const key = creatorKey.trim();
              const c = await createCourse(key, name.trim());
              onCreated({ courseId: c.courseId, courseToken: c.courseToken, name: c.name }, key);
            });
          }}
        >
          <div className="pr-row">
            <TextField
              label="Course name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. CS 311 · Algorithms"
              maxLength={120}
              autoComplete="off"
              className="pr-grow"
            />
            <TextField
              label="Access code"
              type="password"
              value={creatorKey}
              onChange={(e) => setCreatorKey(e.target.value)}
              autoComplete="off"
              hint="From whoever runs Backrow for your school."
            />
          </div>
          <Button type="submit" variant="outline" caps={false} disabled={busy || !name.trim() || !creatorKey.trim()}>
            {busy ? "Creating…" : "Create course"}
          </Button>
        </form>
      ) : (
        <form
          className="pr-form"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const course = { courseId: courseId.trim(), courseToken: courseToken.trim() };
              // Checks the token before anything is stored.
              const res = await listDocuments(course.courseId, course.courseToken);
              onAttached({ ...course, name: res.name });
            });
          }}
        >
          <div className="pr-row">
            <TextField
              label="Course ID"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="pr-grow"
            />
            <TextField
              label="Course token"
              type="password"
              value={courseToken}
              onChange={(e) => setCourseToken(e.target.value)}
              autoComplete="off"
              hint="Shown once, when the course was created."
              className="pr-grow"
            />
          </div>
          <Button type="submit" variant="outline" caps={false} disabled={busy || !courseId.trim() || !courseToken.trim()}>
            {busy ? "Checking…" : "Attach course"}
          </Button>
        </form>
      )}

      {error && (
        <p className="pr-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/* --- token shown once ------------------------------------------------------- */

function TokenOnce({ course, onDone }: { course: Course; onDone: () => void }) {
  const toast = useToast();
  const copy = (text: string, what: string) =>
    navigator.clipboard?.writeText(text).then(
      () => toast(`${what} copied`),
      () => toast(`Couldn't copy the ${what.toLowerCase()}. Select it and copy by hand.`)
    );

  return (
    <div className="pr-once">
      <p className="pr-lead">
        <b>{course.name ?? "Your course"}</b> is ready. Save the course ID and token somewhere safe: the token is shown{" "}
        <b>only this once</b>, and without it you can't add documents to this course or use it in another session.
      </p>
      <dl className="pr-kv">
        <div>
          <dt>Course ID</dt>
          <dd>
            <code>{course.courseId}</code>
            <IconButton icon="copy" label="Copy course ID" size="sm" onClick={() => copy(course.courseId, "Course ID")} />
          </dd>
        </div>
        <div>
          <dt>Course token</dt>
          <dd>
            <code className="pr-secret">{course.courseToken}</code>
            <IconButton icon="copy" label="Copy course token" size="sm" onClick={() => copy(course.courseToken, "Course token")} />
          </dd>
        </div>
      </dl>
      <Button caps={false} onClick={onDone}>
        I've saved it, continue
      </Button>
    </div>
  );
}

/* --- documents ---------------------------------------------------------------- */

function Documents({
  course,
  docs: { docs, name, error: listError, refresh, interrupted, markInterrupted },
  locked,
  detach,
}: {
  course: Course;
  docs: Props["docs"];
  locked: boolean;
  detach: () => void;
}) {
  const toast = useToast();
  const [uploads, send] = useReducer(uploadsReducer, initialUploads);
  const [inflight, setInflight] = useState<string>();
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState<DocumentSummary>();
  const [deleting, setDeleting] = useState(false);
  const files = useRef(new Map<number, File>());

  // One upload at a time, in drop order.
  const next = nextQueued(uploads);
  useEffect(() => {
    if (!next) return;
    const file = files.current.get(next.id);
    if (!file) return;
    const id = next.id;
    // Taken out of the map now, so a re-run of this effect can't send it twice.
    files.current.delete(id);
    send({ type: "start", id });
    let docId: string | undefined;
    uploadDocument(course.courseId, course.courseToken, file, {
      onCreated: (d) => {
        docId = d;
        setInflight(d);
      },
      onProgress: (loaded) => send({ type: "progress", id, loaded }),
    })
      .then(
        () => send({ type: "done", id }),
        (err) => {
          // The record exists but its bytes never reached S3: it's stuck (gap 16).
          if (docId) markInterrupted(docId);
          send({ type: "failed", id, error: httpErrorText(err) });
        }
      )
      .finally(() => {
        setInflight(undefined);
        refresh();
      });
  }, [next, course.courseId, course.courseToken, refresh, markInterrupted]);

  const add = (list: File[]) => {
    const start = uploads.seq;
    list.forEach((f, i) => files.current.set(start + i + 1, f));
    send({ type: "add", files: list.map((f) => ({ name: f.name, size: f.size })) });
  };

  const remove = async (d: DocumentSummary) => {
    setDeleting(true);
    setError(undefined);
    try {
      await deleteDocument(course.courseId, course.courseToken, d.docId);
      toast(`Deleted ${d.title}`);
      setConfirm(undefined);
      await refresh();
    } catch (err) {
      setConfirm(undefined);
      setError(httpErrorText(err));
    } finally {
      setDeleting(false);
    }
  };

  // The row being sent shows as an upload with progress, not as a document.
  const shown = docs?.filter((d) => d.docId !== inflight);
  const ready = docs?.filter((d) => d.status === "ready").length ?? 0;
  // Read at render: every poll re-renders, and that's what can flip a row to interrupted.
  const now = Date.now();

  return (
    <div className="pr-docs">
      <div className="pr-course">
        <div className="pr-course-name">
          <span className="pr-kicker">Course</span>
          <b>{name ?? course.name ?? course.courseId}</b>
        </div>
        {locked ? (
          <span className="pr-small">Attached to the running session</span>
        ) : (
          <Button variant="ghost" size="sm" caps={false} onClick={detach}>
            Use a different course
          </Button>
        )}
      </div>

      <DropZone onFiles={add} />

      {(error || listError) && (
        <p className="pr-error" role="alert">
          {error ?? listError}
        </p>
      )}

      {uploads.items.length > 0 && (
        <ul className="pr-list" aria-label="Uploads">
          {uploads.items.map((u) => (
            <UploadRow key={u.id} u={u} onDismiss={() => send({ type: "dismiss", id: u.id })} />
          ))}
        </ul>
      )}

      {!shown ? (
        <p className="pr-small">Loading documents…</p>
      ) : shown.length === 0 && uploads.items.length === 0 ? (
        <p className="pr-small">No documents yet. The assistant needs at least one ready document to answer.</p>
      ) : (
        shown.length > 0 && (
          <ul className="pr-list" aria-label={`Documents, ${ready} ready`}>
            {shown.map((d) => (
              <DocRow key={d.docId} d={d} v={docView(d, now, interrupted)} onDelete={() => setConfirm(d)} />
            ))}
          </ul>
        )
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title="Delete this document?"
        confirmLabel={deleting ? "Deleting…" : "Delete"}
        danger
        busy={deleting}
        onCancel={() => setConfirm(undefined)}
        onConfirm={() => confirm && remove(confirm)}
      >
        <p>
          <b>{confirm?.title}</b> will be removed from the course, and the assistant stops answering from it. This can't
          be undone; you can upload it again.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function UploadRow({ u, onDismiss }: { u: Upload; onDismiss: () => void }) {
  const pct = uploadPct(u);
  return (
    <li className={`pr-doc${u.phase === "failed" ? " is-failed" : ""}`}>
      <Icon name="file" size={20} className="pr-doc-icon" />
      <div className="pr-doc-body">
        <span className="pr-doc-name">{u.name}</span>
        {u.phase === "failed" ? (
          <span className="pr-doc-reason">{u.error}</span>
        ) : (
          <span className="pr-progress">
            <progress
              max={100}
              value={u.phase === "queued" ? 0 : pct}
              aria-label={`Uploading ${u.name}`}
            />
            <span className="pr-doc-meta">
              {u.phase === "queued" ? "Waiting…" : `${pct}% of ${formatBytes(u.size)}`}
            </span>
          </span>
        )}
      </div>
      {u.phase === "failed" && (
        <>
          <Tag tone="orange">Not uploaded</Tag>
          <IconButton icon="close" label={`Dismiss ${u.name}`} size="sm" onClick={onDismiss} />
        </>
      )}
    </li>
  );
}

function DocRow({ d, v, onDelete }: { d: DocumentSummary; v: DocView; onDelete: () => void }) {
  return (
    <li className={`pr-doc${d.status === "failed" ? " is-failed" : ""}${v.muted ? " is-muted" : ""}`}>
      <Icon name="file" size={20} className="pr-doc-icon" />
      <div className="pr-doc-body">
        <span className="pr-doc-name">{d.title}</span>
        {v.reason ? (
          <span className={v.muted ? "pr-doc-meta" : "pr-doc-reason"}>{v.reason}</span>
        ) : (
          <span className="pr-doc-meta">{formatBytes(d.bytes)}</span>
        )}
      </div>
      <span className="pr-doc-status">
        {v.busy && <Dots />}
        <Tag tone={v.tone}>{v.label}</Tag>
      </span>
      {v.canDelete && <IconButton icon="trash" label={`Delete ${d.title}`} size="sm" onClick={onDelete} />}
    </li>
  );
}
