"use client";

import { useState } from "react";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Badge, Button, Input, Textarea } from "@/components/ui";
import { type Assignment, type AssignmentInput, assignmentsApi, type FileRef, formatMarks } from "@/lib/assignments";
import { formatSize, fromDhakaInput, toDhakaInput } from "@/lib/format";

/** A student's standing on one assignment, as of `now`. */
export function StudentStatus({ assignment: a, now }: { assignment: Assignment; now: number }) {
  const s = a.mySubmission;
  if (s?.marks != null) {
    return (
      <Badge tone="green">
        {formatMarks(s.marks)} / {formatMarks(a.totalMarks)}
      </Badge>
    );
  }
  if (s) return <Badge tone={s.isLate ? "red" : "green"}>{s.isGraded ? "Graded" : s.isLate ? "Submitted late" : "Submitted"}</Badge>;
  if (now > new Date(a.dueAt).getTime()) return <Badge tone="red">{a.allowLate ? "Overdue" : "Missed"}</Badge>;
  return <Badge>Not submitted</Badge>;
}

/** "Due in 3 hours", "Due in 2 days", "Was due 1 day ago" */
export function dueIn(dueAt: string, now: number) {
  const ms = new Date(dueAt).getTime() - now;
  const abs = Math.abs(ms);
  const [n, unit] =
    abs < 3600_000
      ? [Math.max(1, Math.round(abs / 60_000)), "minute"]
      : abs < 48 * 3600_000
        ? [Math.round(abs / 3600_000), "hour"]
        : [Math.round(abs / 86_400_000), "day"];
  const amount = `${n} ${unit}${n === 1 ? "" : "s"}`;
  return ms >= 0 ? `Due in ${amount}` : `Was due ${amount} ago`;
}

/** Create an assignment, or edit one (ASGN-01). Attachments are added on the assignment's page. */
export function AssignmentDialog({
  sectionId,
  existing,
  onClose,
  onSaved,
}: {
  sectionId: string;
  existing?: Assignment;
  onClose: () => void;
  onSaved: (a: Assignment) => void;
}) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [instructions, setInstructions] = useState(existing?.instructions ?? "");
  const [totalMarks, setTotalMarks] = useState(existing ? String(existing.totalMarks) : "");
  const [dueAt, setDueAt] = useState(existing ? toDhakaInput(existing.dueAt) : "");
  const [allowLate, setAllowLate] = useState(existing?.allowLate ?? false);
  const submit = useSubmit();

  function save() {
    submit.run(async () => {
      const data: AssignmentInput = {
        title: title.trim(),
        instructions: instructions.trim(),
        totalMarks: Number(totalMarks),
        dueAt: fromDhakaInput(dueAt),
        allowLate,
      };
      onSaved(
        existing
          ? await assignmentsApi.update(sectionId, existing.id, data)
          : await assignmentsApi.create(sectionId, data),
      );
    });
  }

  return (
    <FormDialog
      title={existing ? "Edit assignment" : "New assignment"}
      submitLabel={existing ? "Save" : "Create"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!title.trim() || !totalMarks || !(Number(totalMarks) > 0) || !dueAt}
    >
      <Input
        label="Title"
        name="title"
        value={title}
        maxLength={200}
        placeholder="Assignment 1: ER diagram"
        onChange={(e) => setTitle(e.target.value)}
        error={submit.fieldError("title")}
      />
      <Textarea
        label="Instructions (optional)"
        name="instructions"
        rows={5}
        maxLength={10_000}
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        error={submit.fieldError("instructions")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Total marks"
          name="totalMarks"
          type="number"
          min={0.5}
          step={0.5}
          inputMode="decimal"
          value={totalMarks}
          onChange={(e) => setTotalMarks(e.target.value)}
          error={submit.fieldError("totalMarks")}
        />
        <Input
          label="Deadline (Dhaka time)"
          name="dueAt"
          type="datetime-local"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          error={submit.fieldError("dueAt")}
        />
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={allowLate}
          onChange={(e) => setAllowLate(e.target.checked)}
          className="mt-0.5 size-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
        />
        <span>
          Accept late submissions
          <span className="block text-xs text-slate-500">They are marked late. Turn this off later to stop taking them.</span>
        </span>
      </label>
      {!existing && <p className="text-xs text-slate-500">You can attach files on the next page.</p>}
    </FormDialog>
  );
}

/** Files with a download button each, and optionally a remove button. */
export function FileList({
  files,
  busy,
  onDownload,
  onRemove,
}: {
  files: FileRef[];
  busy: string | null;
  onDownload: (f: FileRef) => void;
  onRemove?: (f: FileRef) => void;
}) {
  if (files.length === 0) return <p className="text-sm text-slate-500">No files.</p>;
  return (
    <ul className="space-y-2">
      {files.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="min-w-0 flex-1 truncate font-medium text-slate-800">
            {f.name} <span className="font-normal text-slate-500">· {formatSize(f.size)}</span>
          </span>
          <Button
            variant="secondary"
            className="px-3 py-1"
            loading={busy === `download-${f.id}`}
            onClick={() => onDownload(f)}
          >
            Download
          </Button>
          {onRemove && (
            <Button variant="ghost" className="px-2 py-1" loading={busy === `remove-${f.id}`} onClick={() => onRemove(f)}>
              Remove
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
