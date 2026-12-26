import { api, download } from "./api";

// One function per backend endpoint (backend/src/modules/assignments/assignments.routes.ts).

export type FileRef = { id: string; name: string; size: number };

export type Submission = {
  id: string;
  text: string | null;
  files: FileRef[];
  submittedAt: string;
  isLate: boolean;
  isGraded: boolean;
  /** For a student: null until the teacher releases grades. */
  marks: number | null;
  feedback: string | null;
  gradedAt: string | null;
  gradedBy: { id: string; name: string } | null;
};

export type Assignment = {
  id: string;
  sectionId: string;
  title: string;
  instructions: string | null;
  totalMarks: number;
  dueAt: string;
  allowLate: boolean;
  /** Students can still submit (late ones only when allowed). */
  isOpen: boolean;
  gradesReleased: boolean;
  releasedAt: string | null;
  attachments: FileRef[];
  author: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
  /** Students only: their own submission. */
  mySubmission?: Submission | null;
  /** Staff only. */
  stats?: { students: number; submitted: number; graded: number };
};

/** From /me/assignments: with the section it belongs to. */
export type MyAssignment = Assignment & {
  section: { id: string; name: string; courseCode: string; courseTitle: string };
  /** Staff only: submissions waiting for a grade. */
  toGrade?: number;
};

export type Roster = {
  totalMarks: number;
  gradesReleased: boolean;
  students: {
    student: { id: string; name: string; universityId: string | null; email: string };
    submission: Submission | null;
  }[];
};

export type AssignmentInput = {
  title: string;
  instructions: string;
  totalMarks: number;
  /** ISO time with offset, e.g. 2027-01-15T23:59:00+06:00 */
  dueAt: string;
  allowLate: boolean;
};

export const MAX_SUBMISSION_FILES = 5;

const id = (value: string) => encodeURIComponent(value);
const base = (sectionId: string) => `/sections/${id(sectionId)}/assignments`;
const one = (sectionId: string, assignmentId: string) => `${base(sectionId)}/${id(assignmentId)}`;
const assignment = (r: { assignment: Assignment }) => r.assignment;

export const assignmentsApi = {
  list: (sectionId: string) =>
    api<{ assignments: Assignment[] }>("GET", base(sectionId)).then((r) => r.assignments),
  get: (sectionId: string, assignmentId: string) =>
    api<{ assignment: Assignment }>("GET", one(sectionId, assignmentId)).then(assignment),
  create: (sectionId: string, data: AssignmentInput) =>
    api<{ assignment: Assignment }>("POST", base(sectionId), data).then(assignment),
  update: (sectionId: string, assignmentId: string, data: Partial<AssignmentInput>) =>
    api<{ assignment: Assignment }>("PATCH", one(sectionId, assignmentId), data).then(assignment),
  remove: (sectionId: string, assignmentId: string) => api("DELETE", one(sectionId, assignmentId)),

  attach: (sectionId: string, assignmentId: string, file: File) => {
    const form = new FormData();
    form.set("file", file);
    return api<{ assignment: Assignment }>("POST", `${one(sectionId, assignmentId)}/attachments`, form).then(assignment);
  },
  removeAttachment: (sectionId: string, assignmentId: string, fileId: string) =>
    api("DELETE", `${one(sectionId, assignmentId)}/attachments/${id(fileId)}`),
  downloadAttachment: (sectionId: string, assignmentId: string, file: FileRef) =>
    download(`${one(sectionId, assignmentId)}/attachments/${id(file.id)}`, file.name),

  /** Submits, or replaces the earlier submission's text and files. */
  submit: (sectionId: string, assignmentId: string, text: string, files: File[]) => {
    const form = new FormData();
    form.set("text", text);
    for (const f of files) form.append("files", f); // after the text, so the server reads it first
    return api<{ submission: Submission }>("PUT", `${one(sectionId, assignmentId)}/submission`, form).then(
      (r) => r.submission,
    );
  },
  submissions: (sectionId: string, assignmentId: string) =>
    api<Roster>("GET", `${one(sectionId, assignmentId)}/submissions`),
  downloadSubmissionFile: (sectionId: string, assignmentId: string, file: FileRef) =>
    download(`${one(sectionId, assignmentId)}/submissions/files/${id(file.id)}`, file.name),
  grade: (sectionId: string, assignmentId: string, submissionId: string, marks: number, feedback: string) =>
    api<{ submission: Submission }>("PATCH", `${one(sectionId, assignmentId)}/submissions/${id(submissionId)}/grade`, {
      marks,
      feedback,
    }).then((r) => r.submission),
  release: (sectionId: string, assignmentId: string) =>
    api<{ assignment: Assignment }>("POST", `${one(sectionId, assignmentId)}/release`).then(assignment),

  mine: () => api<{ assignments: MyAssignment[] }>("GET", "/me/assignments").then((r) => r.assignments),
};

/** Whole marks as is, otherwise up to two decimals: 17.5, 20. */
export const formatMarks = (n: number) => String(Math.round(n * 100) / 100);
