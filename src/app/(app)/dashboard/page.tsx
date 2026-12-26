"use client";

import Link from "next/link";
import { useUser } from "@/components/auth-provider";
import { dueIn, StudentStatus } from "@/components/assignments";
import { ClassItem, useNow } from "@/components/classes";
import { Alert, Badge, Card } from "@/components/ui";
import { assignmentsApi } from "@/lib/assignments";
import { attendanceApi } from "@/lib/attendance";
import { departmentsApi } from "@/lib/academic";
import { meApi } from "@/lib/content";
import { addDays, dhakaDay, formatDateTime, formatDayHeading } from "@/lib/format";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

// Placeholder modules until the backend has them (courses, assignments, …).
const UPCOMING: Record<Role, string[]> = {
  SUPER_ADMIN: ["Result publishing", "Audit log", "Reports"],
  ADMIN: ["Result publishing", "Department reports"],
  DEPT_HEAD: ["Result approval", "Department reports"],
  TEACHER: ["Gradebook"],
  STUDENT: ["Gradebook"],
};

const SECTIONS_CARD: Record<Role, { title: string; description: string; link: string }> = {
  SUPER_ADMIN: { title: "Sections", description: "Courses taught this semester, their teachers and students.", link: "Open sections" },
  ADMIN: { title: "Department sections", description: "Add sections, assign teachers and enroll students.", link: "Open sections" },
  DEPT_HEAD: { title: "Department sections", description: "Assign teachers and enroll students.", link: "Open sections" },
  TEACHER: { title: "My sections", description: "The sections you teach and their students.", link: "Open my sections" },
  STUDENT: { title: "My courses", description: "Your sections. Join a new one with an enrollment code.", link: "Open my courses" },
};

export default function DashboardPage() {
  const user = useUser();
  const firstName = user.name.split(/\s+/)[0];
  const departments = useLoad(departmentsApi.list, []);
  const department = departments.data?.find((d) => d.id === user.departmentId);

  return (
    <div className="space-y-6">
      <title>Dashboard · KYAU LMS</title>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Welcome, {firstName}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Signed in as {ROLE_LABELS[user.role]}
          {department && <> · {department.name}</>}
          {user.universityId && <> · {user.universityId}</>}
        </p>
      </div>

      {(user.role === "TEACHER" || user.role === "STUDENT") && <TodayCard />}
      {(user.role === "TEACHER" || user.role === "STUDENT") && <AssignmentsDueCard />}
      {user.role === "STUDENT" && <AttendanceSummaryCard />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title={SECTIONS_CARD[user.role].title} description={SECTIONS_CARD[user.role].description}>
          <Link href="/sections" className="text-sm font-semibold text-brand-700 hover:underline">
            {SECTIONS_CARD[user.role].link} →
          </Link>
        </Card>
        {user.role === "ADMIN" && (
          <Card title="Programs and courses" description="Your department's programs and course catalogue.">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/admin/departments" className="text-sm font-semibold text-brand-700 hover:underline">
                Programs →
              </Link>
              <Link href="/admin/courses" className="text-sm font-semibold text-brand-700 hover:underline">
                Courses →
              </Link>
            </div>
          </Card>
        )}
        {user.role === "SUPER_ADMIN" && (
          <Card title="Academic structure" description="Departments, programs, courses and semesters.">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/admin/departments" className="text-sm font-semibold text-brand-700 hover:underline">
                Departments →
              </Link>
              <Link href="/admin/courses" className="text-sm font-semibold text-brand-700 hover:underline">
                Courses →
              </Link>
              <Link href="/admin/semesters" className="text-sm font-semibold text-brand-700 hover:underline">
                Semesters →
              </Link>
            </div>
          </Card>
        )}
        {(user.role === "SUPER_ADMIN" || user.role === "ADMIN") && (
          <Card title="Users" description="Create accounts, import a class list, deactivate users.">
            <Link href="/admin/users" className="text-sm font-semibold text-brand-700 hover:underline">
              Manage users →
            </Link>
          </Card>
        )}
        <Card title="Your profile" description="Photo, phone number and password.">
          <Link href="/profile" className="text-sm font-semibold text-brand-700 hover:underline">
            Edit profile →
          </Link>
        </Card>
      </div>

      <Card title="Coming soon" description="These sections will appear here as they are built.">
        <ul className="grid gap-2 sm:grid-cols-2">
          {UPCOMING[user.role].map((m) => (
            <li key={m} className="rounded-md border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500">
              {m}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/** Today's classes and how many there are tomorrow. */
function TodayCard() {
  const user = useUser();
  const schedule = useLoad(() => meApi.schedule(2), []);
  const now = useNow();
  const today = schedule.data?.today;
  const on = (day?: string) => (schedule.data?.classes ?? []).filter((c) => day && dhakaDay(c.startsAt) === day);
  const todays = on(today);
  const tomorrow = on(today && addDays(today, 1)).filter((c) => c.status !== "CANCELLED").length;

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">
          Today{today && <span className="font-normal text-slate-500"> · {formatDayHeading(today)}</span>}
        </h2>
        <Link href="/schedule" className="text-sm font-semibold text-brand-700 hover:underline">
          Full schedule →
        </Link>
      </div>
      {schedule.error && <Alert>{schedule.error}</Alert>}
      {schedule.data && (
        <>
          {todays.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">No classes today.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {todays.map((c) => (
                <ClassItem key={c.id} c={c} now={now} showCourse early={user.role === "TEACHER"} />
              ))}
            </ul>
          )}
          <p className="border-t border-slate-100 pt-3 text-sm text-slate-600">
            Tomorrow: {tomorrow === 0 ? "no classes" : `${tomorrow} class${tomorrow === 1 ? "" : "es"}`}
          </p>
        </>
      )}
    </Card>
  );
}

/**
 * Students: what's due, and what's been graded. Teachers: submissions waiting for a grade.
 * Current semester, from a week ago on.
 */
function AssignmentsDueCard() {
  const user = useUser();
  const isStudent = user.role === "STUDENT";
  const assignments = useLoad(assignmentsApi.mine, []);
  const now = useNow();
  const all = assignments.data ?? [];
  const shown = isStudent
    ? // Still to do first, then recently submitted.
      [...all].sort((x, y) => Number(!!x.mySubmission) - Number(!!y.mySubmission)).slice(0, 6)
    : all.filter((a) => (a.toGrade ?? 0) > 0 || new Date(a.dueAt).getTime() > now).slice(0, 6);

  return (
    <Card>
      <h2 className="text-base font-semibold text-slate-900">{isStudent ? "Assignments due" : "Assignments"}</h2>
      {assignments.error && <Alert>{assignments.error}</Alert>}
      {assignments.data &&
        (shown.length === 0 ? (
          <p className="py-3 text-sm text-slate-500">{isStudent ? "Nothing due." : "No open assignments or work to grade."}</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {shown.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/sections/${a.section.id}/assignments/${a.id}`}
                  className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-2 py-3 hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{a.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {a.section.courseCode} · Section {a.section.name} · Due {formatDateTime(a.dueAt)} ·{" "}
                      {dueIn(a.dueAt, now)}
                    </p>
                  </div>
                  {isStudent ? (
                    <StudentStatus assignment={a} now={now} />
                  ) : (
                    (a.toGrade ?? 0) > 0 && <Badge tone="brand">{a.toGrade} to grade</Badge>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </Card>
  );
}

/** ATT-03: the student's attendance in each course this semester. */
function AttendanceSummaryCard() {
  const data = useLoad(attendanceApi.mine, []);
  const rows = data.data?.sections ?? [];
  return (
    <Card>
      <h2 className="text-base font-semibold text-slate-900">Attendance</h2>
      {data.error && <Alert>{data.error}</Alert>}
      {data.data &&
        (rows.length === 0 ? (
          <p className="py-3 text-sm text-slate-500">You aren&apos;t enrolled in any course this semester.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.section.id}>
                <Link
                  href={`/sections/${r.section.id}`}
                  className="-mx-2 flex items-center gap-4 rounded-md px-2 py-2.5 hover:bg-slate-50"
                >
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium text-slate-900">{r.section.courseCode}</span>{" "}
                    <span className="text-slate-500">{r.section.courseTitle}</span>
                  </span>
                  {r.percentage === null ? (
                    <span className="text-xs text-slate-400">Not taken yet</span>
                  ) : r.low ? (
                    <Badge tone="red">{r.percentage}%</Badge>
                  ) : (
                    <span className="text-sm font-semibold text-slate-900">{r.percentage}%</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </Card>
  );
}
