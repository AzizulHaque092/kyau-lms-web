"use client";

import { useState } from "react";
import { ClassItem, currentStatus, useNow } from "@/components/classes";
import { Alert, Button, Card, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { classesApi } from "@/lib/content";
import { dhakaDay, formatDayHeading } from "@/lib/format";
import type { ClassSession, Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { AttendanceDialog } from "./attendance-dialog";
import { ClassDialog, LinkDialog, RescheduleDialog } from "./class-dialog";
import { MaterialDialog } from "./material-dialog";

const FIRST = 8;

/** Groups classes (already in time order) under their Dhaka day. */
function byDay(list: ClassSession[]) {
  const days = new Map<string, ClassSession[]>();
  for (const c of list) {
    const day = dhakaDay(c.startsAt);
    days.set(day, [...(days.get(day) ?? []), c]);
  }
  return [...days];
}

/**
 * The section's classes, from the routine and extra ones. Its teachers set each class's topic,
 * postpone it, switch it online or in person, attach notes, cancel it, or add an extra class.
 */
export function ClassesCard({
  section,
  teaches,
  version,
  onChanged,
}: {
  section: Section;
  teaches: boolean;
  version: number;
  onChanged: () => void;
}) {
  const classes = useLoad(() => classesApi.list(section.id), [section.id, version]);
  const now = useNow();
  const [dialog, setDialog] = useState<
    | { kind: "class"; existing?: ClassSession }
    | { kind: "notes" | "reschedule" | "link" | "attendance"; c: ClassSession }
    | null
  >(null);
  const [showAll, setShowAll] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canEdit = teaches && !section.readOnly;
  const all = classes.data?.classes ?? [];
  const upcoming = all.filter((c) => currentStatus(c, now) !== "ENDED" && !(c.status === "CANCELLED" && new Date(c.endsAt).getTime() <= now));
  const past = all.filter((c) => !upcoming.includes(c)).reverse();
  const shown = showAll ? upcoming : upcoming.slice(0, FIRST);

  async function cancel(c: ClassSession) {
    if (!confirm(`Cancel the class on ${formatDayHeading(dhakaDay(c.startsAt))}? Students will see it as cancelled. To hold it later instead, use Change and pick a new date.`)) return;
    setBusy(c.id);
    setNotice(null);
    setError(null);
    try {
      await classesApi.cancel(section.id, c.id);
      setNotice("The class was cancelled.");
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const actions = (c: ClassSession) => {
    const status = currentStatus(c, now);
    if (!canEdit) return null;
    // ATT-01: from 15 minutes before the start, for as long as the semester runs.
    const started = c.status !== "CANCELLED" && now >= new Date(c.startsAt).getTime() - 15 * 60_000;
    const attendance = started && (
      <Button
        variant={c.attendanceTaken ? "ghost" : "secondary"}
        className="px-2 py-1"
        onClick={() => setDialog({ kind: "attendance", c })}
      >
        {c.attendanceTaken ? "Attendance ✓" : "Take attendance"}
      </Button>
    );
    if (status === "ENDED") return attendance || null;
    const reschedule = (
      <Button variant="ghost" className="px-2 py-1" onClick={() => setDialog({ kind: "reschedule", c })}>
        Reschedule
      </Button>
    );
    // A cancelled class can only be held again on another day.
    if (status === "CANCELLED") return reschedule;
    return (
      <>
        {attendance}
        {c.mode === "ONLINE" && !c.onZoom && (
          <Button
            variant={c.joinUrl ? "ghost" : "secondary"}
            className="px-2 py-1"
            onClick={() => setDialog({ kind: "link", c })}
          >
            {c.joinUrl ? "Change link" : "Add link"}
          </Button>
        )}
        {reschedule}
        <Button variant="ghost" className="px-2 py-1" onClick={() => setDialog({ kind: "class", existing: c })}>
          Edit
        </Button>
        <Button variant="ghost" className="px-2 py-1" onClick={() => setDialog({ kind: "notes", c })}>
          Add notes
        </Button>
        <Button variant="ghost" className="px-2 py-1" loading={busy === c.id} onClick={() => cancel(c)}>
          Cancel
        </Button>
      </>
    );
  };

  const list = (items: ClassSession[]) =>
    byDay(items).map(([day, dayClasses]) => (
      <div key={day} className="pt-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{formatDayHeading(day)}</h3>
        <ul className="divide-y divide-slate-100">
          {dayClasses.map((c) => (
            <ClassItem key={c.id} c={c} now={now} early={teaches} actions={actions(c)} />
          ))}
        </ul>
      </div>
    ));

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Classes</h2>
          {canEdit && (
            <p className="text-sm text-slate-500">Reschedule a class, add its meeting link, set its topic, or add notes.</p>
          )}
        </div>
        {canEdit && classes.data && (
          <Button variant="secondary" onClick={() => setDialog({ kind: "class" })}>
            Add extra class
          </Button>
        )}
      </div>
      {notice && <Alert tone="success">{notice}</Alert>}
      {(error || classes.error) && <Alert>{error ?? classes.error}</Alert>}

      {!classes.data ? (
        !classes.error && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : (
        <>
          {upcoming.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">
              No upcoming classes.
              {(section.canManage || teaches) && !section.readOnly && " Add a weekly routine above to fill the semester's calendar."}
            </p>
          ) : (
            list(shown)
          )}
          {upcoming.length > FIRST && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-2 text-sm font-semibold text-brand-700 hover:underline"
            >
              {showAll ? "Show fewer" : `Show all ${upcoming.length} upcoming classes`}
            </button>
          )}
          {past.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowPast((v) => !v)}
                aria-expanded={showPast}
                className="text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                {showPast ? "Hide" : "Show"} past classes ({past.length})
              </button>
              {showPast && list(past)}
            </div>
          )}
        </>
      )}

      {dialog?.kind === "class" && (
        <ClassDialog
          section={section}
          zoomEnabled={classes.data?.zoomEnabled ?? false}
          existing={dialog.existing}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setError(null);
            setNotice(dialog.existing ? "The class was updated." : "The extra class was added.");
            onChanged();
          }}
        />
      )}
      {(dialog?.kind === "reschedule" || dialog?.kind === "link") &&
        (dialog.kind === "reschedule" ? (
          <RescheduleDialog
            section={section}
            c={dialog.c}
            onClose={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              setError(null);
              setNotice("The class was rescheduled.");
              onChanged();
            }}
          />
        ) : (
          <LinkDialog
            section={section}
            c={dialog.c}
            zoomEnabled={classes.data?.zoomEnabled ?? false}
            onClose={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              setError(null);
              setNotice("The meeting link was saved. Students can join from 10 minutes before the start.");
              onChanged();
            }}
          />
        ))}
      {dialog?.kind === "attendance" && (
        <AttendanceDialog
          sectionId={section.id}
          c={dialog.c}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setError(null);
            setNotice("Attendance was saved.");
            onChanged();
          }}
        />
      )}
      {dialog?.kind === "notes" && (
        <MaterialDialog
          section={section}
          mode={{ kind: "FILE", classId: dialog.c.id }}
          onClose={() => setDialog(null)}
          onSaved={(m) => {
            setDialog(null);
            setError(null);
            setNotice(`"${m.title}" was added to the class.`);
            onChanged();
          }}
        />
      )}
    </Card>
  );
}
