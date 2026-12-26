"use client";

import { Table, Td, Th } from "@/components/table";
import { Alert, Badge, Card, Spinner } from "@/components/ui";
import { attendanceApi, isStaffView, type MyAttendance, type SectionAttendance, STATUS_LABELS } from "@/lib/attendance";
import { formatDateTime } from "@/lib/format";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

const percent = (p: number | null) => (p === null ? "—" : `${p}%`);

/** ATT-03: staff see every student's attendance; a student sees their own. */
export function AttendanceCard({ section, version }: { section: Section; version: number }) {
  const data = useLoad(() => attendanceApi.section(section.id), [section.id, version]);

  return (
    <Card>
      <h2 className="mb-1 text-base font-semibold text-slate-900">Attendance</h2>
      {data.error && <Alert>{data.error}</Alert>}
      {!data.data ? (
        !data.error && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : data.data.classesTaken === 0 ? (
        <p className="py-3 text-sm text-slate-500">No attendance taken yet.</p>
      ) : isStaffView(data.data) ? (
        <StaffView a={data.data} />
      ) : (
        <StudentView a={data.data} />
      )}
    </Card>
  );
}

function StaffView({ a }: { a: SectionAttendance }) {
  const low = a.students.filter((s) => s.low).length;
  return (
    <>
      <p className="mb-4 text-sm text-slate-500">
        {a.classesTaken} class{a.classesTaken === 1 ? "" : "es"} taken · Late counts as attended · Below {a.threshold}% is
        flagged after {a.minClasses} classes
        {low > 0 && (
          <>
            {" · "}
            <span className="font-semibold text-red-700">
              {low} student{low === 1 ? "" : "s"} below {a.threshold}%
            </span>
          </>
        )}
      </p>
      <Table
        empty={a.students.length === 0 && "No students enrolled."}
        head={
          <>
            <Th>Student</Th>
            <Th>Present</Th>
            <Th>Late</Th>
            <Th>Absent</Th>
            <Th>Attendance</Th>
          </>
        }
      >
        {a.students.map((s) => (
          <tr key={s.student.id}>
            <Td>
              <p className="font-medium text-slate-900">{s.student.name}</p>
              <p className="text-slate-500">{s.student.universityId ?? s.student.email}</p>
            </Td>
            <Td>{s.present}</Td>
            <Td>{s.late}</Td>
            <Td>{s.absent}</Td>
            <Td className="whitespace-nowrap">
              {s.low ? <Badge tone="red">{percent(s.percentage)}</Badge> : <span className="font-medium">{percent(s.percentage)}</span>}
            </Td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function StudentView({ a }: { a: MyAttendance }) {
  const m = a.mine;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className={`text-3xl font-semibold ${m.low ? "text-red-700" : "text-slate-900"}`}>{percent(m.percentage)}</p>
        <p className="text-sm text-slate-600">
          {m.present + m.late} of {m.taken} classes attended{m.late > 0 && ` (${m.late} late)`}
        </p>
      </div>
      {m.low && (
        <Alert>
          Your attendance is below the required {a.threshold}%. Talk to your teacher if something is keeping you from class.
        </Alert>
      )}
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {a.classes.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="text-slate-700">
              {formatDateTime(c.startsAt)}
              {c.topic && <span className="text-slate-500"> · {c.topic}</span>}
            </span>
            {c.status ? (
              <Badge tone={c.status === "PRESENT" ? "green" : c.status === "LATE" ? "brand" : "red"}>{STATUS_LABELS[c.status]}</Badge>
            ) : (
              <span className="text-xs text-slate-400">Not enrolled yet</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
