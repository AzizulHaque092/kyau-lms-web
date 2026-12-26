"use client";

import { useState } from "react";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Input, Select } from "@/components/ui";
import { classesApi, type ClassInput } from "@/lib/content";
import { fromDhakaInput, toDhakaInput } from "@/lib/format";
import type { ClassMode, ClassSession, Section } from "@/lib/types";

export const DURATIONS = [30, 45, 50, 60, 75, 80, 90, 120, 150, 180];
export const durationLabel = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;

/** The next whole hour, in Dhaka time. */
function nextHour() {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return toDhakaInput(d.toISOString());
}

export function ModePicker({ mode, onChange }: { mode: ClassMode; onChange: (m: ClassMode) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium text-slate-700">Class type</legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["IN_PERSON", "In person", "In a classroom on campus"],
            ["ONLINE", "Online", "Zoom or another meeting link"],
          ] as const
        ).map(([value, label, hint]) => (
          <label
            key={value}
            className={
              "cursor-pointer rounded-md px-3 py-2 ring-1 ring-inset " +
              (mode === value ? "bg-brand-50 ring-2 ring-brand-600" : "ring-slate-300 hover:bg-slate-50")
            }
          >
            <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => onChange(value)} className="sr-only" />
            <span className="block text-sm font-semibold text-slate-900">{label}</span>
            <span className="block text-xs text-slate-500">{hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * A teacher adds an extra class, or changes one: topic, new date and time (postpone), length,
 * online or in person. Changes to a Zoom meeting the LMS created are sent to Zoom.
 */
export function ClassDialog({
  section,
  zoomEnabled,
  existing,
  onClose,
  onSaved,
}: {
  section: Section;
  zoomEnabled: boolean;
  existing?: ClassSession;
  onClose: () => void;
  onSaved: (c: ClassSession) => void;
}) {
  const [topic, setTopic] = useState(existing?.topic ?? "");
  const [startsAt, setStartsAt] = useState(existing ? toDhakaInput(existing.startsAt) : nextHour());
  const [duration, setDuration] = useState(existing?.durationMinutes ?? 60);
  const [mode, setMode] = useState<ClassMode>(existing?.mode ?? "IN_PERSON");
  const [room, setRoom] = useState(existing?.room ?? "");
  const [joinUrl, setJoinUrl] = useState(existing && !existing.onZoom ? (existing.joinUrl ?? "") : "");
  const submit = useSubmit();

  const online = mode === "ONLINE";
  const keepsZoom = online && existing?.mode === "ONLINE" && existing.onZoom;
  const showLink = online && !keepsZoom;
  const wasOnline = existing?.mode === "ONLINE";
  // A link is needed to make a class online; an online class from the routine may still lack one.
  const linkRequired = showLink && !zoomEnabled && !wasOnline;
  const willCreateZoom = showLink && zoomEnabled && !joinUrl.trim() && !(wasOnline && existing?.joinUrl);

  function save() {
    submit.run(async () => {
      if (!existing) {
        const data: ClassInput = { topic: topic.trim(), startsAt: fromDhakaInput(startsAt), durationMinutes: duration, mode };
        if (online && joinUrl.trim()) data.joinUrl = joinUrl.trim();
        if (!online) data.room = room.trim();
        onSaved(await classesApi.add(section.id, data));
        return;
      }
      // Send only what changed: the server keeps the rest.
      const data: ClassInput = {};
      if (topic.trim() !== (existing.topic ?? "")) data.topic = topic.trim();
      if (fromDhakaInput(startsAt) !== fromDhakaInput(toDhakaInput(existing.startsAt))) data.startsAt = fromDhakaInput(startsAt);
      if (duration !== existing.durationMinutes) data.durationMinutes = duration;
      if (mode !== existing.mode) data.mode = mode;
      if (!online && room.trim() !== (existing.room ?? "")) data.room = room.trim();
      if (showLink && joinUrl.trim() && joinUrl.trim() !== existing.joinUrl) data.joinUrl = joinUrl.trim();
      // An online class without a link: ask the server for a Zoom meeting.
      if (willCreateZoom && wasOnline) data.createZoom = true;
      if (Object.keys(data).length === 0) return onClose();
      onSaved(await classesApi.update(section.id, existing.id, data));
    });
  }

  return (
    <FormDialog
      title={existing ? "Change class" : `Add an extra class for ${section.course.code} ${section.name}`}
      submitLabel={willCreateZoom ? "Save and create Zoom meeting" : "Save"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!startsAt || (linkRequired && !joinUrl.trim())}
    >
      <Input
        label="Topic (what will be taught)"
        name="topic"
        value={topic}
        maxLength={200}
        placeholder="Normalization: 1NF to BCNF"
        onChange={(e) => setTopic(e.target.value)}
        error={submit.fieldError("topic")}
      />
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <Input
          label="Date and time (Dhaka)"
          name="startsAt"
          type="datetime-local"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          error={submit.fieldError("startsAt")}
          hint={existing && "Pick a new date or time to postpone the class."}
        />
        <Select
          label="Duration"
          name="durationMinutes"
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
          error={submit.fieldError("durationMinutes")}
        >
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
      {!online && (
        <Input
          label="Room (optional)"
          name="room"
          value={room}
          maxLength={100}
          placeholder="Room 301, Academic Building 2"
          onChange={(e) => setRoom(e.target.value)}
          error={submit.fieldError("room")}
        />
      )}
      {showLink && (
        <Input
          label={linkRequired ? "Meeting link" : "Meeting link (optional)"}
          name="joinUrl"
          type="url"
          value={joinUrl}
          placeholder="https://us05web.zoom.us/j/…"
          onChange={(e) => setJoinUrl(e.target.value)}
          error={submit.fieldError("joinUrl")}
          hint={
            zoomEnabled
              ? "Leave empty and the LMS creates a Zoom meeting for you."
              : "Create the meeting in Zoom (or Google Meet) and paste its invite link here."
          }
        />
      )}
      {keepsZoom && <p className="text-sm text-slate-500">The Zoom meeting is updated too.</p>}
    </FormDialog>
  );
}

/** Postpone or move a class, or bring back a cancelled one at a new time. */
export function RescheduleDialog({
  section,
  c,
  onClose,
  onSaved,
}: {
  section: Section;
  c: ClassSession;
  onClose: () => void;
  onSaved: (c: ClassSession) => void;
}) {
  const cancelled = c.status === "CANCELLED";
  const [startsAt, setStartsAt] = useState(cancelled ? nextHour() : toDhakaInput(c.startsAt));
  const [duration, setDuration] = useState(c.durationMinutes);
  const submit = useSubmit();
  const unchanged = !cancelled && startsAt === toDhakaInput(c.startsAt) && duration === c.durationMinutes;

  return (
    <FormDialog
      title={cancelled ? "Hold this class on another day" : "Reschedule class"}
      submitLabel="Reschedule"
      onClose={onClose}
      onSubmit={() =>
        submit.run(async () => {
          const data: ClassInput = { startsAt: fromDhakaInput(startsAt) };
          if (duration !== c.durationMinutes) data.durationMinutes = duration;
          onSaved(await classesApi.update(section.id, c.id, data));
        })
      }
      busy={submit.busy}
      summary={submit.summary}
      disabled={!startsAt || unchanged}
    >
      <p className="text-sm text-slate-600">
        {c.topic ? `${c.topic}. ` : ""}
        {cancelled ? "It was cancelled; students will see it again at the new time." : "Students will see the new time, and when it was moved from."}
      </p>
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <Input
          label="New date and time (Dhaka)"
          name="startsAt"
          type="datetime-local"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          error={submit.fieldError("startsAt")}
        />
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
    </FormDialog>
  );
}

/** Add or replace an online class's meeting link, or have the LMS create a Zoom meeting. */
export function LinkDialog({
  section,
  c,
  zoomEnabled,
  onClose,
  onSaved,
}: {
  section: Section;
  c: ClassSession;
  zoomEnabled: boolean;
  onClose: () => void;
  onSaved: (c: ClassSession) => void;
}) {
  const [joinUrl, setJoinUrl] = useState(c.joinUrl ?? "");
  const submit = useSubmit();
  const save = (data: ClassInput) => submit.run(async () => onSaved(await classesApi.update(section.id, c.id, data)));

  return (
    <FormDialog
      title={c.joinUrl ? "Change meeting link" : "Add meeting link"}
      submitLabel="Save link"
      onClose={onClose}
      onSubmit={() => save({ joinUrl: joinUrl.trim() })}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!joinUrl.trim() || joinUrl.trim() === c.joinUrl}
    >
      <Input
        label="Meeting link"
        name="joinUrl"
        type="url"
        value={joinUrl}
        placeholder="https://us05web.zoom.us/j/…"
        onChange={(e) => setJoinUrl(e.target.value)}
        error={submit.fieldError("joinUrl")}
        hint="Zoom, Google Meet or any https:// link. Students can join from 10 minutes before the start."
      />
      {zoomEnabled && !c.joinUrl && (
        <p className="text-sm text-slate-600">
          Or{" "}
          <button
            type="button"
            disabled={submit.busy}
            onClick={() => save({ createZoom: true })}
            className="font-semibold text-brand-700 hover:underline"
          >
            let the LMS create a Zoom meeting
          </button>
          .
        </p>
      )}
    </FormDialog>
  );
}
