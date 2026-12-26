"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AssignmentDialog, dueIn, FileList, StudentStatus } from "@/components/assignments";
import { useUser } from "@/components/auth-provider";
import { useNow } from "@/components/classes";
import { Alert, Badge, Button, Card, FullPageSpinner } from "@/components/ui";
import { sectionsApi } from "@/lib/academic";
import { errorMessage } from "@/lib/api";
import { type Assignment, assignmentsApi, formatMarks } from "@/lib/assignments";
import { FILE_ACCEPT, MAX_FILE_MB } from "@/lib/content";
import { formatDateTime } from "@/lib/format";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { MySubmissionCard } from "./my-submission";
import { SubmissionsCard } from "./submissions";

export default function AssignmentPage() {
  const { id, assignmentId } = useParams<{ id: string; assignmentId: string }>();
  const user = useUser();
  const router = useRouter();
  const now = useNow();
  const section = useLoad(() => sectionsApi.get(id), [id]);
  const assignment = useLoad(() => assignmentsApi.get(id, assignmentId), [id, assignmentId]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped when grades are released, so the submissions table reloads.
  const [version, setVersion] = useState(0);

  const loadError = section.error ?? assignment.error;
  if (loadError) {
    return (
      <div className="space-y-4">
        <Alert>{loadError}</Alert>
        <Link href={`/sections/${id}`} className="text-sm font-semibold text-brand-700 hover:underline">
          ← Back to the section
        </Link>
      </div>
    );
  }
  const s = section.data;
  const a = assignment.data;
  if (!s || !a) return <FullPageSpinner />;

  const teaches = s.teachers.some((t) => t.id === user.id);
  const canEdit = teaches && !s.readOnly;
  const isStudent = user.role === "STUDENT";
  const overdue = now > new Date(a.dueAt).getTime();

  async function run(key: string, action: () => Promise<string | void>) {
    setBusy(key);
    setNotice(null);
    setError(null);
    try {
      const message = await action();
      if (message) setNotice(message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <title>{`${a.title} · ${s.course.code} ${s.name} · KYAU LMS`}</title>
      <div>
        <Link href={`/sections/${s.id}`} className="text-sm font-medium text-slate-500 hover:text-slate-800">
          ← {s.course.code} · Section {s.name}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold text-slate-900">
              {a.title}
              {isStudent && <StudentStatus assignment={a} now={now} />}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Due {formatDateTime(a.dueAt)}
              <span className={overdue ? "text-red-600" : "text-slate-500"}> · {dueIn(a.dueAt, now)}</span>
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              {formatMarks(a.totalMarks)} marks · {a.allowLate ? "Late work accepted, marked late" : "No late work"} · Set by{" "}
              {a.author.name}
              {!isStudent && a.gradesReleased && <Badge tone="green">Grades released</Badge>}
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              {!a.gradesReleased && (
                <Button
                  loading={busy === "release"}
                  onClick={() => {
                    if (!confirm("Release grades? Students will see their marks and feedback, including any you give later.")) return;
                    run("release", async () => {
                      await assignmentsApi.release(s.id, a.id);
                      assignment.reload();
                      setVersion((v) => v + 1);
                      return "Grades were released to students.";
                    });
                  }}
                >
                  Release grades
                </Button>
              )}
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Edit
              </Button>
              <Button
                variant="secondary"
                loading={busy === "delete"}
                onClick={() => {
                  if (!confirm(`Delete "${a.title}"?`)) return;
                  run("delete", async () => {
                    await assignmentsApi.remove(s.id, a.id);
                    router.replace(`/sections/${s.id}`);
                  });
                }}
              >
                Delete
              </Button>
            </div>
          )}
        </div>
      </div>

      {s.readOnly && <Alert tone="info">{s.semester.name} has ended. This assignment is read-only.</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      <DetailsCard section={s} assignment={a} canEdit={canEdit} onChanged={assignment.reload} />

      {isStudent ? (
        <MySubmissionCard section={s} assignment={a} onSubmitted={assignment.reload} />
      ) : (
        <SubmissionsCard section={s} assignment={a} canGrade={canEdit} version={version} />
      )}

      {editing && (
        <AssignmentDialog
          sectionId={s.id}
          existing={a}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setNotice("The assignment was updated.");
            assignment.reload();
          }}
        />
      )}
    </div>
  );
}

/** Instructions and the teacher's attached files. */
function DetailsCard({
  section,
  assignment: a,
  canEdit,
  onChanged,
}: {
  section: Section;
  assignment: Assignment;
  canEdit: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  function attach(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`${file.name} is too large: the limit is ${MAX_FILE_MB} MB.`);
      return;
    }
    run("attach", async () => {
      await assignmentsApi.attach(section.id, a.id, file);
      onChanged();
    });
  }

  if (!a.instructions && a.attachments.length === 0 && !canEdit) return null;

  return (
    <Card>
      <h2 className="mb-3 text-base font-semibold text-slate-900">Instructions</h2>
      {error && <Alert>{error}</Alert>}
      {a.instructions ? (
        <p className="whitespace-pre-line text-sm text-slate-800">{a.instructions}</p>
      ) : (
        <p className="text-sm text-slate-500">No written instructions.</p>
      )}

      {(a.attachments.length > 0 || canEdit) && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Files</h3>
          <FileList
            files={a.attachments}
            busy={busy}
            onDownload={(f) => run(`download-${f.id}`, () => assignmentsApi.downloadAttachment(section.id, a.id, f))}
            onRemove={
              canEdit
                ? (f) => {
                    if (!confirm(`Remove ${f.name}?`)) return;
                    run(`remove-${f.id}`, async () => {
                      await assignmentsApi.removeAttachment(section.id, a.id, f.id);
                      onChanged();
                    });
                  }
                : undefined
            }
          />
          {canEdit && (
            <>
              <input
                ref={input}
                type="file"
                accept={FILE_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  attach(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button variant="secondary" className="mt-3" loading={busy === "attach"} onClick={() => input.current?.click()}>
                Attach a file
              </Button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
