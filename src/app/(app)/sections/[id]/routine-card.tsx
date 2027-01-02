"use client";

import { useState } from "react";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Alert, Badge, Button, Card, Input, Select, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { routineApi } from "@/lib/content";
import { DAY_NAMES, formatClock } from "@/lib/format";
import type { ClassMode, RoutineSlot, Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { DURATIONS, durationLabel, ModePicker } from "./class-dialog";

/**
 * The section's weekly routine. The department (Super Admin, its admin or Head) or the
 * section's teachers set it; each slot becomes a class every week until the semester ends.
 */
export function RoutineCard({
  section,
  teaches,
  onChanged,
}: {
  section: Section;
  teaches: boolean;
  onChanged: () => void;
}) {
  const slots = useLoad(() => routineApi.list(section.id), [section.id]);
  const [dialog, setDialog] = useState<{ existing?: RoutineSlot } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = (section.canManage || teaches) && !section.readOnly;

  async function remove(slot: RoutineSlot) {
    if (!confirm(`Remove ${DAY_NAMES[slot.dayOfWeek]} ${formatClock(slot.startTime)} from the routine? Its future classes are removed too, except ones a teacher has changed or added notes to.`)) return;
    setBusy(slot.id);
    setNotice(null);
    setError(null);
    try {
      await routineApi.remove(section.id, slot.id);
      setNotice("The slot was removed.");
      slots.reload();
      onChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Weekly routine</h2>
          <p className="text-sm text-slate-500">
            {canEdit ? "Each slot becomes a class every week until the semester ends." : "Set by the department or the teacher."}
          </p>
        </div>
        {canEdit && slots.data && (
          <Button variant="secondary" onClick={() => setDialog({})}>
            Add slot
          </Button>
        )}
      </div>
      {notice && <Alert tone="success">{notice}</Alert>}
      {(error || slots.error) && <Alert>{error ?? slots.error}</Alert>}
      {!slots.data ? (
        !slots.error && (
          <div className="flex justify-center py-4 text-brand-600">
            <Spinner />
          </div>
        )
      ) : slots.data.length === 0 ? (
        <p className="py-2 text-sm text-slate-500">
          {canEdit ? "No routine yet. Add the days and times this section meets." : "No routine has been set yet."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {slots.data.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <span className="w-28 text-sm font-semibold text-slate-900">{DAY_NAMES[s.dayOfWeek]}</span>
              <span className="text-sm text-slate-700">
                {formatClock(s.startTime)} – {formatClock(s.endTime)}
              </span>
              <span className="flex-1 text-sm text-slate-500">
                {s.mode === "IN_PERSON" ? (s.room ?? "In person") : <Badge tone="brand">Online</Badge>}
              </span>
              {canEdit && (
                <span className="flex gap-1">
                  <Button variant="ghost" className="px-2 py-1" onClick={() => setDialog({ existing: s })}>
                    Edit
                  </Button>
                  <Button variant="ghost" className="px-2 py-1" loading={busy === s.id} onClick={() => remove(s)}>
                    Remove
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {dialog && (
        <SlotDialog
          section={section}
          existing={dialog.existing}
          onClose={() => setDialog(null)}
          onSaved={(created) => {
            setDialog(null);
            setError(null);
            setNotice(
              `The routine was ${dialog.existing ? "updated" : "saved"}.` +
                (created ? ` ${created} class${created === 1 ? " was" : "es were"} added to the calendar.` : ""),
            );
            slots.reload();
            onChanged();
          }}
        />
      )}
    </Card>
  );
}

function SlotDialog({
  section,
  existing,
  onClose,
  onSaved,
}: {
  section: Section;
  existing?: RoutineSlot;
  onClose: () => void;
  onSaved: (classesCreated: number) => void;
}) {
  const [day, setDay] = useState(existing?.dayOfWeek ?? 0);
  const [start, setStart] = useState(existing?.startTime ?? "10:00");
  const [duration, setDuration] = useState(existing?.durationMinutes ?? 90);
  const [mode, setMode] = useState<ClassMode>(existing?.mode ?? "IN_PERSON");
  const [room, setRoom] = useState(existing?.room ?? "");
  const [joinUrl, setJoinUrl] = useState(existing?.joinUrl ?? "");
  const submit = useSubmit();

  function save() {
    submit.run(async () => {
      const data = {
        dayOfWeek: day,
        startTime: start,
        durationMinutes: duration,
        mode,
        room: mode === "IN_PERSON" ? room.trim() || null : null,
        joinUrl: mode === "ONLINE" ? joinUrl.trim() || null : null,
      };
      const result = existing
        ? await routineApi.update(section.id, existing.id, data)
        : await routineApi.add(section.id, data);
      onSaved(result.classesCreated);
    });
  }

  return (
    <FormDialog
      title={`${existing ? "Change" : "Add"} a routine slot for ${section.course.code} ${section.name}`}
      submitLabel="Save"
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!start}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Day" name="dayOfWeek" value={day} onChange={(e) => setDay(Number(e.target.value))}>
          {DAY_NAMES.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </Select>
        <Input label="Starts" name="startTime" type="time" value={start} onChange={(e) => setStart(e.target.value)} error={submit.fieldError("startTime")} />
        <Select label="Duration" name="durationMinutes" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
          {[...new Set([...DURATIONS, duration])]
            .sort((a, b) => a - b)
            .map((m) => (
              <option key={m} value={m}>
                {durationLabel(m)}
              </option>
            ))}
        </Select>
      </div>
      <ModePicker mode={mode} onChange={setMode} />
      {mode === "IN_PERSON" ? (
        <Input
          label="Room (optional)"
          name="room"
          value={room}
          maxLength={100}
          placeholder="Room 301, Academic Building 2"
          onChange={(e) => setRoom(e.target.value)}
          error={submit.fieldError("room")}
          hint="Two sections can't use the same room at the same time."
        />
      ) : (
        <Input
          label="Standing meeting link (optional)"
          name="joinUrl"
          type="url"
          value={joinUrl}
          onChange={(e) => setJoinUrl(e.target.value)}
          error={submit.fieldError("joinUrl")}
          hint="Used for every class from this slot. Otherwise the teacher adds a link to each class."
        />
      )}
      {existing && (
        <p className="text-sm text-slate-500">
          Future classes from this slot move with it, except ones the teacher has already changed or added notes to.
        </p>
      )}
    </FormDialog>
  );
}
