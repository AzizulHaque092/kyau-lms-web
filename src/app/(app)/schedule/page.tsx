"use client";

import Link from "next/link";
import { useState } from "react";
import { useUser } from "@/components/auth-provider";
import { ClassItem, useNow } from "@/components/classes";
import { Alert, Badge, Button, Card, FullPageSpinner } from "@/components/ui";
import { meApi } from "@/lib/content";
import { addDays, DAY_NAMES, dhakaDay, formatClock, formatDayHeading } from "@/lib/format";
import type { ClassSession, RoutineSlot } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

type Tab = "today" | "tomorrow" | "week" | "routine";
const TABS: [Tab, string][] = [
  ["today", "Today"],
  ["tomorrow", "Tomorrow"],
  ["week", "Next 7 days"],
  ["routine", "Weekly routine"],
];

/** The signed-in teacher's or student's classes: today, tomorrow, the week ahead, and the routine. */
export default function SchedulePage() {
  const user = useUser();
  const [tab, setTab] = useState<Tab>("today");
  const [weekOffset, setWeekOffset] = useState(0);
  // Today and tomorrow come from the first week.
  const week = useLoad(
    () => meApi.schedule(7, weekOffset ? addDays(dhakaDay(new Date().toISOString()), weekOffset * 7) : undefined),
    [weekOffset],
  );
  const routine = useLoad(meApi.routine, []);
  const now = useNow();
  const isTeacher = user.role === "TEACHER";

  const today = week.data?.today;
  const onDay = (day: string | undefined) => (week.data?.classes ?? []).filter((c) => day && dhakaDay(c.startsAt) === day);
  const count = (day: string | undefined) => onDay(day).filter((c) => c.status !== "CANCELLED").length;

  return (
    <div className="space-y-6">
      <title>My schedule · KYAU LMS</title>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">My schedule</h1>
        <p className="mt-1 text-sm text-slate-500">
          {isTeacher
            ? "The classes you teach. Open a class's section to set its topic, postpone it or add notes."
            : "Your classes, with their topics and notes."}
        </p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1" role="tablist">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key);
              if (key !== "week") setWeekOffset(0);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold ${tab === key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
          >
            {label}
            {weekOffset === 0 && key === "today" && week.data && ` (${count(today)})`}
            {weekOffset === 0 && key === "tomorrow" && week.data && today && ` (${count(addDays(today, 1))})`}
          </button>
        ))}
      </div>

      {tab === "routine" ? (
        <RoutineView data={routine.data} error={routine.error} />
      ) : week.error ? (
        <Alert>{week.error}</Alert>
      ) : !week.data || !today ? (
        <FullPageSpinner />
      ) : tab === "week" ? (
        <Card>
          <div className="mb-2 flex items-center justify-between gap-2">
            <Button variant="ghost" disabled={weekOffset === 0} onClick={() => setWeekOffset((w) => w - 1)}>
              ← Earlier
            </Button>
            <p className="text-sm font-medium text-slate-700">
              {formatDayHeading(week.data.from)} – {formatDayHeading(addDays(week.data.from, 6))}
            </p>
            <Button variant="ghost" disabled={weekOffset >= 12} onClick={() => setWeekOffset((w) => w + 1)}>
              Later →
            </Button>
          </div>
          {Array.from({ length: 7 }, (_, i) => addDays(week.data!.from, i)).map((day) => (
            <DayList key={day} day={day} today={today} classes={onDay(day)} now={now} early={isTeacher} />
          ))}
        </Card>
      ) : (
        <Card>
          <DayList
            day={tab === "today" ? today : addDays(today, 1)}
            today={today}
            classes={onDay(tab === "today" ? today : addDays(today, 1))}
            now={now}
            early={isTeacher}
            empty
          />
        </Card>
      )}
    </div>
  );
}

function DayList({
  day,
  today,
  classes,
  now,
  early,
  empty = false,
}: {
  day: string;
  today: string;
  classes: ClassSession[];
  now: number;
  early: boolean;
  /** Show the day even with no classes. */
  empty?: boolean;
}) {
  if (classes.length === 0 && !empty) return null;
  const label = day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : null;
  return (
    <div className="pt-3 first:pt-0">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label && <span className="text-brand-700">{label} · </span>}
        {formatDayHeading(day)}
      </h2>
      {classes.length === 0 ? (
        <p className="py-3 text-sm text-slate-500">No classes.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {classes.map((c) => (
            <ClassItem key={c.id} c={c} now={now} showCourse early={early} />
          ))}
        </ul>
      )}
    </div>
  );
}

// Bangladesh's week starts on Saturday.
const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5];

function RoutineView({
  data,
  error,
}: {
  data: { semester: { name: string } | null; slots: RoutineSlot[] } | null;
  error: string | null;
}) {
  if (error) return <Alert>{error}</Alert>;
  if (!data) return <FullPageSpinner />;
  if (!data.semester) return <Alert tone="info">No current semester has been set.</Alert>;
  const days = WEEK_ORDER.map((d) => [d, data.slots.filter((s) => s.dayOfWeek === d)] as const).filter(([, s]) => s.length);
  return (
    <Card title={`${data.semester.name} routine`} description="Every week, unless a class is moved or cancelled.">
      {days.length === 0 ? (
        <p className="text-sm text-slate-500">The department hasn&apos;t set a routine for your sections yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {days.map(([d, slots]) => (
            <div key={d} className="rounded-md ring-1 ring-slate-200">
              <h3 className="border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900">
                {DAY_NAMES[d]}
              </h3>
              <ul className="divide-y divide-slate-100">
                {slots.map((s) => (
                  <li key={s.id} className="px-3 py-2 text-sm">
                    <p className="font-medium text-slate-900">
                      {formatClock(s.startTime)} – {formatClock(s.endTime)}
                    </p>
                    <p>
                      <Link href={`/sections/${s.section.id}`} className="font-semibold text-brand-700 hover:underline">
                        {s.section.courseCode} {s.section.name}
                      </Link>{" "}
                      <span className="text-slate-600">{s.section.courseTitle}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.mode === "IN_PERSON" ? (s.room ?? "In person") : <Badge tone="brand">Online</Badge>}
                      {s.teachers.length > 0 && ` · ${s.teachers.map((t) => t.name).join(", ")}`}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
