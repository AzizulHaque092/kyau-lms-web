// Shapes returned by the backend (see backend/src/modules/auth/auth.service.ts publicUser
// and backend/src/modules/users/users.service.ts adminView).

export const ROLES = ["SUPER_ADMIN", "ADMIN", "DEPT_HEAD", "TEACHER", "STUDENT"] as const;
export type Role = (typeof ROLES)[number];
/** The roles a Department Admin may give: everyone in their department except admins. */
export const DEPARTMENT_ROLES: Role[] = ["DEPT_HEAD", "TEACHER", "STUDENT"];

export const STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type UserStatus = (typeof STATUSES)[number];

export type User = {
  id: string;
  name: string;
  email: string;
  universityId: string | null;
  role: Role;
  /** null only for a Super Admin. */
  departmentId: string | null;
  phone: string | null;
  /** Path on the API server, e.g. /api/v1/auth/photos/<id>?v=… */
  photoUrl: string | null;
  /** Signed in with an admin-issued temporary password; must set their own before anything else. */
  mustChangePassword: boolean;
};

/** Returned once when an admin creates, imports or resets a user. Never stored by the server. */
export type Credential = { name: string; email: string; universityId: string | null; temporaryPassword: string };

export type AdminUser = User & { status: UserStatus; createdAt: string };

export type UserList = { users: AdminUser[]; total: number; page: number; limit: number };

export type FieldError = { field: string; message: string };
export type RowError = { row: number; field: string; message: string };

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Department Admin",
  DEPT_HEAD: "Head of Department",
  TEACHER: "Teacher",
  STUDENT: "Student",
};

// ---- Academic structure (backend/src/modules/academic) ----------------------

export type Person = { id: string; name: string; email: string };

export type Faculty = { id: string; name: string; code: string; departmentCount: number };

export type Department = {
  id: string;
  name: string;
  code: string;
  faculty: { id: string; name: string; code: string } | null;
  /** The department's active Head and Department Admins: set on the Users page. */
  head: Person | null;
  admins: Person[];
  programCount: number;
  memberCount: number;
};

export type Program = {
  id: string;
  name: string;
  department: { id: string; code: string; name: string };
  courseCount: number;
};

export type Semester = {
  id: string;
  name: string;
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  /** Started before the current semester: its sections are read-only. */
  isPast: boolean;
};

export type Course = {
  id: string;
  code: string;
  title: string;
  credits: number;
  program: { id: string; name: string };
  department: { id: string; code: string };
  sectionCount: number;
};

export type Section = {
  id: string;
  name: string;
  course: { id: string; code: string; title: string; credits: number };
  department: { id: string; code: string; name: string };
  semester: Semester;
  teachers: Person[];
  studentCount: number;
  /** Only for the Super Admin, the department's admins and Head, and the section's teachers. */
  enrollmentCode: string | null;
  readOnly: boolean;
  /** Super Admin, or the department's admin or Head: may assign teachers and enroll students. */
  canManage: boolean;
};

export type Teacher = Person & { universityId: string | null; department: string | null };

export type EnrolledStudent = User & { status: UserStatus; enrolledAt: string };

// ---- Course content and live classes (backend/src/modules/content) ----------

export type Material = {
  id: string;
  kind: "FILE" | "LINK";
  title: string;
  description: string | null;
  /** LINK only. */
  url: string | null;
  /** FILE only. */
  file: { name: string; size: number } | null;
  /** Hidden from students until then; null: visible at once. */
  releaseAt: string | null;
  /** The class it is for, if any. */
  class: { id: string; startsAt: string; topic: string | null } | null;
  author: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
};

export type ClassMode = "ONLINE" | "IN_PERSON";

export type ClassStatus = "SCHEDULED" | "LIVE" | "ENDED" | "CANCELLED";

/** One class meeting: from the weekly routine, or an extra class a teacher added. */
export type ClassSession = {
  id: string;
  /** What will be taught; set by the teacher. */
  topic: string | null;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  /** Where it was first scheduled, if a teacher moved it. */
  originalStartsAt: string | null;
  mode: ClassMode;
  /** IN_PERSON only; optional. */
  room: string | null;
  status: ClassStatus;
  /** ONLINE only; null once cancelled or not added yet. */
  joinUrl: string | null;
  /** Opens the Zoom meeting as host: only for the section's teachers. */
  startUrl: string | null;
  /** The LMS created the meeting on Zoom (its link can't be replaced). */
  onZoom: boolean;
  /** Added by a teacher, not from the routine. */
  extra: boolean;
  section: { id: string; name: string; courseCode: string; courseTitle: string };
  teachers: { id: string; name: string }[];
  /** Notes for this class; students get released ones only. */
  materials: { id: string; title: string; kind: "FILE" | "LINK"; url: string | null; fileName: string | null }[];
  /** The teacher has taken attendance for this class. */
  attendanceTaken: boolean;
};

/** A weekly slot in a section's routine, in Dhaka time. */
export type RoutineSlot = {
  id: string;
  /** 0 = Sunday … 6 = Saturday */
  dayOfWeek: number;
  /** "HH:MM" */
  startTime: string;
  endTime: string;
  durationMinutes: number;
  mode: ClassMode;
  room: string | null;
  joinUrl: string | null;
  section: { id: string; name: string; courseCode: string; courseTitle: string };
  teachers: { id: string; name: string }[];
};
