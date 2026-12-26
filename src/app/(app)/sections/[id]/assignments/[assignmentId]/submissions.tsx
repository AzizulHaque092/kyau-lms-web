"use client";

import { useState } from "react";
import { FileList } from "@/components/assignments";
import { Dialog } from "@/components/dialog";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Actions, ActionsHead, Table, Td, Th } from "@/components/table";
import { Alert, Badge, Button, Card, Input, Spinner, Textarea } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { type Assignment, assignmentsApi, formatMarks, type Roster } from "@/lib/assignments";
import { formatDateTime } from "@/lib/format";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

type Row = Roster["students"][number];

/** Every enrolled student and their work; the section's teachers grade from here (ASGN-04). */
export function SubmissionsCard({
  section,
  assignment: a,
  canGrade,
  version,
}: {
  section: Section;
  assignment: Assignment;
  canGrade: boolean;
  version: number;
}) {
  const roster = useLoad(() => assignmentsApi.submissions(section.id, a.id), [section.id, a.id, version]);
  const [open, setOpen] = useState<Row | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = roster.data?.students ?? [];
  const submitted = rows.filter((r) => r.submission).length;
  const graded = rows.filter((r) => r.submission?.isGraded).length;

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Submissions</h2>
        {roster.data && (
          <p className="text-sm text-slate-500">
            {submitted} of {rows.length} submitted · {graded} graded
          </p>
        )}
      </div>
      {notice && <Alert tone="success">{notice}</Alert>}
      {roster.error && <Alert>{roster.error}</Alert>}
      {canGrade && graded > 0 && !a.gradesReleased && (
        <Alert tone="info">Students can&apos;t see their marks until you release grades.</Alert>
      )}

      {!roster.data ? (
        !roster.error && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : (
        <Table
          empty={rows.length === 0 && "No students enrolled."}
          head={
            <>
              <Th>Student</Th>
              <Th>Submitted</Th>
              <Th>Marks</Th>
              <ActionsHead />
            </>
          }
        >
          {rows.map((r) => {
            const s = r.submission;
            return (
              <tr key={r.student.id}>
                <Td>
                  <p className="font-medium text-slate-900">{r.student.name}</p>
                  <p className="text-slate-500">{r.student.universityId ?? r.student.email}</p>
                </Td>
                <Td className="whitespace-nowrap">
                  {s ? (
                    <span className="flex flex-wrap items-center gap-2">
                      {formatDateTime(s.submittedAt)}
                      {s.isLate && <Badge tone="red">Late</Badge>}
                    </span>
                  ) : (
                    <span className="text-slate-400">Not submitted</span>
                  )}
                </Td>
                <Td className="whitespace-nowrap">
                  {s?.marks != null ? (
                    `${formatMarks(s.marks)} / ${formatMarks(a.totalMarks)}`
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </Td>
                <Actions>
                  {s && (
                    <Button variant={canGrade && !s.isGraded ? "primary" : "secondary"} className="px-3 py-1" onClick={() => setOpen(r)}>
                      {canGrade ? (s.isGraded ? "Regrade" : "Grade") : "View"}
                    </Button>
                  )}
                </Actions>
              </tr>
            );
          })}
        </Table>
      )}

      {open && (
        <GradeDialog
          section={section}
          assignment={a}
          row={open}
          canGrade={canGrade}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            setNotice(`${open.student.name}'s grade was saved.`);
            roster.reload();
          }}
        />
      )}
    </Card>
  );
}

function GradeDialog({
  section,
  assignment: a,
  row,
  canGrade,
  onClose,
  onSaved,
}: {
  section: Section;
  assignment: Assignment;
  row: Row;
  canGrade: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const s = row.submission!;
  const [marks, setMarks] = useState(s.marks != null ? String(s.marks) : "");
  const [feedback, setFeedback] = useState(s.feedback ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const submit = useSubmit();
  const value = Number(marks);
  const valid = marks.trim() !== "" && value >= 0 && value <= a.totalMarks;

  async function download(file: (typeof s.files)[number]) {
    setBusy(`download-${file.id}`);
    setDownloadError(null);
    try {
      await assignmentsApi.downloadSubmissionFile(section.id, a.id, file);
    } catch (err) {
      setDownloadError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const work = (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Submitted {formatDateTime(s.submittedAt)}
        {s.isLate && <span className="font-medium text-red-600"> · late</span>}
      </p>
      {downloadError && <Alert>{downloadError}</Alert>}
      {s.text && <p className="max-h-60 overflow-y-auto whitespace-pre-line rounded-md bg-slate-50 p-3 text-sm text-slate-800">{s.text}</p>}
      {s.files.length > 0 && <FileList files={s.files} busy={busy} onDownload={download} />}
    </div>
  );

  if (!canGrade) {
    return (
      <Dialog title={row.student.name} onClose={onClose}>
        {work}
        {s.marks != null && (
          <p className="text-sm text-slate-800">
            <span className="font-semibold">
              {formatMarks(s.marks)} / {formatMarks(a.totalMarks)}
            </span>
            {s.feedback && <span className="block whitespace-pre-line text-slate-600">{s.feedback}</span>}
          </p>
        )}
      </Dialog>
    );
  }

  return (
    <FormDialog
      title={`Grade ${row.student.name}`}
      submitLabel="Save grade"
      onClose={onClose}
      onSubmit={() =>
        submit.run(async () => {
          await assignmentsApi.grade(section.id, a.id, s.id, value, feedback.trim());
          onSaved();
        })
      }
      busy={submit.busy}
      summary={submit.summary}
      disabled={!valid}
    >
      {work}
      <Input
        label={`Marks (out of ${formatMarks(a.totalMarks)})`}
        name="marks"
        type="number"
        min={0}
        max={a.totalMarks}
        step={0.25}
        inputMode="decimal"
        value={marks}
        onChange={(e) => setMarks(e.target.value)}
        error={submit.fieldError("marks") ?? (marks && !valid ? `Enter 0 to ${formatMarks(a.totalMarks)}` : undefined)}
      />
      <Textarea
        label="Feedback (optional)"
        name="feedback"
        rows={4}
        maxLength={5000}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        error={submit.fieldError("feedback")}
      />
    </FormDialog>
  );
}
