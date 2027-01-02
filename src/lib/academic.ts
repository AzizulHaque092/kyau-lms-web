import { api } from "./api";
import type { AdminUser, Course, Department, EnrolledStudent, Faculty, Program, Section, Semester, Teacher } from "./types";

// One function per backend endpoint (backend/src/modules/academic/academic.routes.ts).

const query = (params: Record<string, string | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : "";
};
const id = (value: string) => encodeURIComponent(value);

export type FacultyInput = { name: string; code: string };
export type DepartmentInput = { name: string; code: string; facultyId?: string | null };
export type ProgramInput = { departmentId: string; name: string };
export type SemesterInput = { name: string; startDate: string; endDate: string };
export type NewStudentInput = { name: string; email: string; universityId: string | null; phone: string | null };
export type CourseInput = { programId: string; code: string; title: string; credits: number };

export const facultiesApi = {
  list: () => api<{ faculties: Faculty[] }>("GET", "/faculties").then((r) => r.faculties),
  create: (data: FacultyInput) => api<{ faculty: Faculty }>("POST", "/faculties", data),
  update: (key: string, data: Partial<FacultyInput>) => api<{ faculty: Faculty }>("PATCH", `/faculties/${id(key)}`, data),
  remove: (key: string) => api("DELETE", `/faculties/${id(key)}`),
};

// "Generate from KYAU" (Super Admin).
export type KyauPreview = {
  source: string;
  testAccounts: { teachers: number; students: number };
  faculties: {
    code: string;
    name: string;
    exists: boolean;
    departments: {
      code: string;
      name: string;
      exists: boolean;
      currentFaculty: string | null;
      programs: { name: string; exists: boolean }[];
    }[];
  }[];
};
export type GeneratedCredential = {
  name: string;
  email: string;
  universityId: string | null;
  role: string;
  department: string;
  temporaryPassword: string;
};
export type KyauResult = {
  created: { faculties: number; departments: number; programs: number; placedInFaculty: number; accounts: number };
  password: string | null;
  credentials: GeneratedCredential[];
};
export const setupApi = {
  kyau: () => api<KyauPreview>("GET", "/setup/kyau"),
  generateKyau: (departmentCodes: string[], testAccounts: boolean) =>
    api<KyauResult>("POST", "/setup/kyau", { departmentCodes, testAccounts }),
};

export const departmentsApi = {
  list: () => api<{ departments: Department[] }>("GET", "/departments").then((r) => r.departments),
  create: (data: DepartmentInput) => api<{ department: Department }>("POST", "/departments", data),
  update: (key: string, data: Partial<DepartmentInput>) =>
    api<{ department: Department }>("PATCH", `/departments/${id(key)}`, data),
  remove: (key: string) => api("DELETE", `/departments/${id(key)}`),
};

export const programsApi = {
  list: (departmentId?: string) =>
    api<{ programs: Program[] }>("GET", `/programs${query({ departmentId })}`).then((r) => r.programs),
  create: (data: ProgramInput) => api<{ program: Program }>("POST", "/programs", data),
  update: (key: string, data: Partial<ProgramInput>) => api<{ program: Program }>("PATCH", `/programs/${id(key)}`, data),
  remove: (key: string) => api("DELETE", `/programs/${id(key)}`),
};

export const semestersApi = {
  list: () => api<{ semesters: Semester[] }>("GET", "/semesters").then((r) => r.semesters),
  create: (data: SemesterInput) => api<{ semester: Semester }>("POST", "/semesters", data),
  update: (key: string, data: Partial<SemesterInput>) =>
    api<{ semester: Semester }>("PATCH", `/semesters/${id(key)}`, data),
  makeCurrent: (key: string) => api<{ semester: Semester }>("POST", `/semesters/${id(key)}/make-current`),
  remove: (key: string) => api("DELETE", `/semesters/${id(key)}`),
};

export const coursesApi = {
  list: (filters: { departmentId?: string; programId?: string; search?: string } = {}) =>
    api<{ courses: Course[] }>("GET", `/courses${query(filters)}`).then((r) => r.courses),
  create: (data: CourseInput) => api<{ course: Course }>("POST", "/courses", data),
  update: (key: string, data: Partial<CourseInput>) => api<{ course: Course }>("PATCH", `/courses/${id(key)}`, data),
  remove: (key: string) => api("DELETE", `/courses/${id(key)}`),
};

const section = (r: { section: Section }) => r.section;

export const sectionsApi = {
  list: (filters: { semesterId?: string; departmentId?: string; courseId?: string } = {}) =>
    api<{ sections: Section[] }>("GET", `/sections${query(filters)}`).then((r) => r.sections),
  get: (key: string) => api<{ section: Section }>("GET", `/sections/${id(key)}`).then(section),
  create: (data: { courseId: string; semesterId: string; name: string }) =>
    api<{ section: Section }>("POST", "/sections", data).then(section),
  rename: (key: string, name: string) => api<{ section: Section }>("PATCH", `/sections/${id(key)}`, { name }).then(section),
  remove: (key: string) => api("DELETE", `/sections/${id(key)}`),
  newCode: (key: string) => api<{ section: Section }>("POST", `/sections/${id(key)}/enrollment-code`).then(section),
  setTeachers: (key: string, teacherIds: string[]) =>
    api<{ section: Section }>("PUT", `/sections/${id(key)}/teachers`, { teacherIds }).then(section),
  students: (key: string) =>
    api<{ students: EnrolledStudent[] }>("GET", `/sections/${id(key)}/students`).then((r) => r.students),
  enroll: (key: string, students: string[]) =>
    api<{ enrolled: number; alreadyEnrolled: number }>("POST", `/sections/${id(key)}/enroll`, { students }),
  /** A section's teacher creates a student account, enrolled at once. */
  addNewStudent: (key: string, data: NewStudentInput) =>
    api<{ user: AdminUser; temporaryPassword: string }>("POST", `/sections/${id(key)}/students`, data),
  unenroll: (key: string, studentId: string) => api("DELETE", `/sections/${id(key)}/students/${id(studentId)}`),
  join: (code: string) => api<{ section: Section }>("POST", "/sections/join", { code }).then(section),
};

export const teachersApi = {
  find: (search: string) => api<{ teachers: Teacher[] }>("GET", `/teachers${query({ search })}`).then((r) => r.teachers),
};
