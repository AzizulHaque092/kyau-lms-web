"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useUser } from "@/components/auth-provider";
import { Avatar } from "@/components/avatar";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { SemesterBadge } from "@/components/semester-badge";
import { Actions, ActionsHead, Table, Td, Th } from "@/components/table";
import { Alert, Button, Card, FullPageSpinner, Input } from "@/components/ui";
import { sectionsApi } from "@/lib/academic";
import { ApiError, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { AssignmentsCard } from "./assignments-card";
import { AttendanceCard } from "./attendance-card";
import { ClassesCard } from "./classes-card";
import { EnrollDialog } from "./enroll-dialog";
import { MaterialsCard } from "./materials-card";
import { NewStudentDialog } from "./new-student-dialog";
import { QuizzesCard } from "./quizzes-card";
import { RoutineCard } from "./routine-card";
import { TeachersDialog } from "./teachers-dialog";

export default function SectionPage() {
  const { id } = useParams<{ id: string }>();
  const user = useUser();
  const router = useRouter();
  const section = useLoad(() => sectionsApi.get(id), [id]);
  const s = section.data;
  const teaches = !!s && s.teachers.some((t) => t.id === user.id);
  const isStaff = !!s && (s.canManage || teaches);
  const students = useLoad(() => (isStaff ? sectionsApi.students(id) : Promise.resolve(null)), [id, isStaff]);

  const [dialog, setDialog] = useState<"teachers" | "enroll" | "newStudent" | "rename" | null>(null);
  // Bumped when routine, classes or materials change, so the cards that show them reload.
  const [contentVersion, setContentVersion] = useState(0);
  const contentChanged = () => setContentVersion((v) => v + 1);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  if (section.error) {
    return (
      <div className="space-y-4">
        <Alert>{section.error}</Alert>
        <Link href="/sections" className="text-sm font-semibold text-brand-700 hover:underline">
          ← Back to sections
        </Link>
      </div>
    );
  }
  if (!s) return <FullPageSpinner />;

  const editable = s.canManage && !s.readOnly;
  // The section's own teachers may enroll too; removing students stays with the department.
  const canEnroll = isStaff && !s.readOnly;
  // Renaming and deleting: the Super Admin, or the department's admin (canManage covers the department).
  const isAdmin = user.role === "SUPER_ADMIN" || (user.role === "ADMIN" && s.canManage);

  async function run(key: string, action: () => Promise<string | void>) {
    setBusy(key);
    setNotice(null);
    setError(null);
    try {
      const message = await action();
      if (message) setNotice(message);
      section.reload();
      students.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const label = `${s.course.code} section ${s.name}`;

  return (
    <div className="space-y-6">
      <title>{`${s.course.code} ${s.name} · KYAU LMS`}</title>
      <div>
        <Link href="/sections" className="text-sm font-medium text-slate-500 hover:text-slate-800">
          ← Sections
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">
              {s.course.code} · Section {s.name}
            </h1>
            <p className="mt-1 text-slate-700">{s.course.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              {s.department.name} · {s.course.credits} credits · {s.semester.name}
              <SemesterBadge semester={s.semester} />
            </p>
          </div>
          {isAdmin && !s.readOnly && (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDialog("rename")}>
                Rename
              </Button>
              <Button
                variant="secondary"
                loading={busy === "delete"}
                onClick={() => {
                  if (!confirm(`Delete ${label}?`)) return;
                  run("delete", async () => {
                    await sectionsApi.remove(s.id);
                    router.replace("/sections");
                  });
                }}
              >
                Delete
              </Button>
            </div>
          )}
        </div>
      </div>

      {s.readOnly && <Alert tone="info">{s.semester.name} has ended. This section is read-only.</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Teachers</h2>
            {editable && (
              <Button variant="secondary" onClick={() => setDialog("teachers")}>
                Change
              </Button>
            )}
          </div>
          {s.teachers.length === 0 ? (
            <p className="text-sm text-slate-500">No teacher assigned yet.</p>
          ) : (
            <ul className="space-y-2">
              {s.teachers.map((t) => (
                <li key={t.id} className="text-sm">
                  <span className="font-medium text-slate-900">{t.name}</span>{" "}
                  <span className="text-slate-500">{t.email}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {s.enrollmentCode && (
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Enrollment code</h2>
              {editable && (
                <Button
                  variant="secondary"
                  loading={busy === "code"}
                  onClick={() => {
                    if (!confirm("Replace the code? The current one stops working at once.")) return;
                    run("code", async () => {
                      await sectionsApi.newCode(s.id);
                      return "The enrollment code was replaced.";
                    });
                  }}
                >
                  New code
                </Button>
              )}
            </div>
            <p className="font-mono text-2xl font-semibold tracking-widest text-slate-900">{s.enrollmentCode}</p>
            <p className="mt-2 text-sm text-slate-500">
              {s.readOnly
                ? "Students can no longer join."
                : "Students join this section by entering the code under My courses. Share it only with this class."}
            </p>
          </Card>
        )}
      </div>

      <RoutineCard section={s} teaches={teaches} onChanged={contentChanged} />
      <ClassesCard section={s} teaches={teaches} version={contentVersion} onChanged={contentChanged} />
      {(isStaff || user.role === "STUDENT") && <AttendanceCard section={s} version={contentVersion} />}
      <MaterialsCard section={s} teaches={teaches} version={contentVersion} onChanged={contentChanged} />
      <AssignmentsCard section={s} teaches={teaches} isStudent={user.role === "STUDENT"} />
      <QuizzesCard section={s} teaches={teaches} isStudent={user.role === "STUDENT"} />

      {isStaff && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Students <span className="font-normal text-slate-500">({s.studentCount})</span>
            </h2>
            {canEnroll && (
              <div className="flex flex-wrap gap-2">
                {/* Admins create accounts on the Users page. */}
                {teaches && (
                  <Button variant="secondary" onClick={() => setDialog("newStudent")}>
                    New student
                  </Button>
                )}
                <Button onClick={() => setDialog("enroll")}>Enroll students</Button>
              </div>
            )}
          </div>
          {students.error && <Alert>{students.error}</Alert>}
          {!students.data ? (
            !students.error && <FullPageSpinner />
          ) : (
            <Table
              empty={students.data.length === 0 && "No students enrolled yet."}
              head={
                <>
                  <Th>Student</Th>
                  <Th>University ID</Th>
                  <Th>Enrolled</Th>
                  {editable && <ActionsHead />}
                </>
              }
            >
              {students.data.map((st) => (
                <tr key={st.id} className={st.status === "INACTIVE" ? "text-slate-400" : undefined}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar user={st} size={32} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{st.name}</p>
                        <p className="truncate text-slate-500">{st.email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap">{st.universityId ?? "—"}</Td>
                  <Td className="whitespace-nowrap">{formatDate(st.enrolledAt)}</Td>
                  {editable && (
                    <Actions>
                      <Button
                        variant="ghost"
                        className="px-2 py-1"
                        loading={busy === st.id}
                        onClick={() => {
                          if (!confirm(`Remove ${st.name} from ${label}?`)) return;
                          run(st.id, async () => {
                            await sectionsApi.unenroll(s.id, st.id);
                            return `${st.name} was removed.`;
                          });
                        }}
                      >
                        Remove
                      </Button>
                    </Actions>
                  )}
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}

      {dialog === "teachers" && (
        <TeachersDialog
          section={s}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setNotice("Teachers were updated.");
            section.reload();
          }}
        />
      )}
      {dialog === "enroll" && (
        <EnrollDialog
          section={s}
          onClose={() => setDialog(null)}
          onEnrolled={({ enrolled, alreadyEnrolled }) => {
            setDialog(null);
            setNotice(
              `Enrolled ${enrolled} student${enrolled === 1 ? "" : "s"}` +
                (alreadyEnrolled ? `; ${alreadyEnrolled} already enrolled.` : "."),
            );
            section.reload();
            students.reload();
          }}
        />
      )}
      {dialog === "newStudent" && (
        <NewStudentDialog
          section={s}
          onClose={() => setDialog(null)}
          onAdded={(name) => {
            setDialog(null);
            setNotice(`${name} was added and enrolled.`);
            section.reload();
            students.reload();
          }}
        />
      )}
      {dialog === "rename" && (
        <RenameDialog
          section={s}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setNotice("The section was renamed.");
            section.reload();
          }}
        />
      )}
    </div>
  );
}

function RenameDialog({ section, onClose, onSaved }: { section: Section; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(section.name);
  const submit = useSubmit();
  return (
    <FormDialog
      title="Rename section"
      submitLabel="Save"
      onClose={onClose}
      onSubmit={() =>
        submit.run(async () => {
          await sectionsApi.rename(section.id, name.trim());
          onSaved();
        })
      }
      busy={submit.busy}
      summary={submit.error instanceof ApiError && submit.fieldError("name") ? null : submit.summary}
      disabled={!name.trim()}
    >
      <Input label="Section" name="name" value={name} onChange={(e) => setName(e.target.value)} error={submit.fieldError("name")} />
    </FormDialog>
  );
}
