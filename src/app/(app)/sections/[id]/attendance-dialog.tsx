"use client";

import { useEffect, useState } from "react";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Alert, Button, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { type AttendanceStatus, attendanceApi, STATUS_LABELS } from "@/lib/attendance";
import { formatDateTime } from "@/lib/format";
import type { ClassSession } from "@/lib/types";

const STATUSES: AttendanceStatus[] = ["PRESENT", "LATE", "ABSENT"];
const TONES: Record<AttendanceStatus, string> = {
  PRESENT: "bg-emerald-600 text-white",
  LATE: "bg-amber-500 text-white",
  ABSENT: "bg-red-600 text-white",
};

/** Mark every student present, late or absent for one class (ATT-01). */
export function AttendanceDialog({
  sectionId,
  c,
  onClose,
  onSaved,
}: {
  sectionId: string;
  c: ClassSession;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [students, setStudents] = useState<{ id: string; name: string; universityId: string | null }[] | null>(null);
  const [marks, setMarks] = useState<Map<string, AttendanceStatus>>(new Map());
  const [taken, setTaken] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const submit = useSubmit();

  useEffect(() => {
    attendanceApi.forClass(sectionId, c.id).then(
      (r) => {
        setStudents(r.students.map((s) => s.student));
        setTaken(r.taken);
        // A new register starts with everyone present: the teacher marks the exceptions.
        setMarks(new Map(r.students.map((s) => [s.student.id, s.status ?? "PRESENT"])));
      },
      (err) => setLoadError(errorMessage(err)),
    );
  }, [sectionId, c.id]);

  const count = (s: AttendanceStatus) => [...marks.values()].filter((m) => m === s).length;

  return (
    <FormDialog
      title={`Attendance · ${formatDateTime(c.startsAt)}`}
      submitLabel={taken ? "Save changes" : "Save attendance"}
      onClose={onClose}
      onSubmit={() =>
        submit.run(async () => {
          await attendanceApi.take(
            sectionId,
            c.id,
            [...marks].map(([studentId, status]) => ({ studentId, status })),
          );
          onSaved();
        })
      }
      busy={submit.busy}
      summary={submit.summary}
      disabled={!students?.length}
    >
      {loadError && <Alert>{loadError}</Alert>}
      {!students ? (
        !loadError && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : students.length === 0 ? (
        <p className="text-sm text-slate-500">No students are enrolled.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
            <span>
              {count("PRESENT")} present · {count("LATE")} late · {count("ABSENT")} absent
            </span>
            <Button
              type="button"
              variant="ghost"
              className="px-2 py-1"
              onClick={() => setMarks(new Map(students.map((s) => [s.id, "PRESENT"])))}
            >
              Mark all present
            </Button>
          </div>
          <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto">
            {students.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-900">{s.name}</span>
                  {s.universityId && <span className="block text-xs text-slate-500">{s.universityId}</span>}
                </span>
                <span className="flex gap-1" role="radiogroup" aria-label={`${s.name}'s attendance`}>
                  {STATUSES.map((status) => {
                    const on = marks.get(s.id) === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setMarks((m) => new Map(m).set(s.id, status))}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold ${on ? TONES[status] : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                      >
                        {STATUS_LABELS[status]}
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </FormDialog>
  );
}
