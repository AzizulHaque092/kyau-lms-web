import { api } from "./api";

// One function per backend endpoint (backend/src/modules/attendance/attendance.routes.ts).

export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE";

/** Late counts as attended. percentage: null until a class has been taken. */
export type Tally = { present: number; late: number; absent: number; taken: number; percentage: number | null };

type Student = { id: string; name: string; universityId: string | null; email: string };

export type ClassAttendance = {
  class: { id: string; startsAt: string; topic: string | null; status: string };
  taken: boolean;
  markedAt: string | null;
  markedBy: { id: string; name: string } | null;
  students: { student: Student; status: AttendanceStatus | null }[];
};

type Settings = { threshold: number; minClasses: number; classesTaken: number };

/** What staff see for a section. */
export type SectionAttendance = Settings & {
  students: (Tally & { student: Student; low: boolean })[];
  classes: { id: string; startsAt: string; topic: string | null; present: number; late: number; absent: number }[];
};

/** What a student sees for a section. */
export type MyAttendance = Settings & {
  mine: Tally & { low: boolean };
  classes: { id: string; startsAt: string; topic: string | null; status: AttendanceStatus | null }[];
};

const base = (sectionId: string) => `/sections/${encodeURIComponent(sectionId)}/attendance`;

export const attendanceApi = {
  section: (sectionId: string) => api<SectionAttendance | MyAttendance>("GET", base(sectionId)),
  forClass: (sectionId: string, classId: string) =>
    api<ClassAttendance>("GET", `${base(sectionId)}/classes/${encodeURIComponent(classId)}`),
  take: (sectionId: string, classId: string, records: { studentId: string; status: AttendanceStatus }[]) =>
    api<ClassAttendance>("PUT", `${base(sectionId)}/classes/${encodeURIComponent(classId)}`, { records }),
  mine: () =>
    api<{
      threshold?: number;
      sections: (Tally & { section: { id: string; name: string; courseCode: string; courseTitle: string }; low: boolean })[];
    }>("GET", "/me/attendance"),
};

export const STATUS_LABELS: Record<AttendanceStatus, string> = { PRESENT: "Present", LATE: "Late", ABSENT: "Absent" };

export const isStaffView = (a: SectionAttendance | MyAttendance): a is SectionAttendance => "students" in a;
