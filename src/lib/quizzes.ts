import { api } from "./api";

// One function per backend endpoint (backend/src/modules/quizzes/quizzes.routes.ts).

export type QuestionType = "MCQ" | "TRUE_FALSE" | "SHORT_ANSWER";
export type QuizPhase = "DRAFT" | "UPCOMING" | "OPEN" | "CLOSED";

export type Standing = {
  attemptsUsed: number;
  attemptsLeft: number;
  bestScore: number | null;
  awaitingGrading: boolean;
  inProgressAttemptId: string | null;
};

export type AttemptSummary = {
  id: string;
  number: number;
  startedAt: string;
  submittedAt: string | null;
  autoSubmitted: boolean;
  score: number | null;
  pendingCount: number;
};

/** For the teacher: with the answer key. */
export type Question = {
  id: string;
  type: QuestionType;
  text: string;
  options: string[];
  correctIndex: number | null;
  modelAnswer: string | null;
  marks: number;
  position: number;
};

export type Quiz = {
  id: string;
  sectionId: string;
  title: string;
  instructions: string | null;
  startsAt: string;
  endsAt: string;
  timeLimitMinutes: number;
  attemptsAllowed: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  published: boolean;
  phase: QuizPhase;
  questionCount: number;
  totalMarks: number;
  /** Students only. */
  my?: Standing;
  attempts?: AttemptSummary[];
  /** Staff only. */
  questions?: Question[];
  locked?: boolean;
  canEdit?: boolean;
  stats?: { studentsAttempted: number; submitted: number; toGrade: number };
};

export type AttemptQuestion = {
  id: string;
  type: QuestionType;
  text: string;
  marks: number;
  /** In this attempt's order; `index` is what to send back. */
  options: { index: number; text: string }[];
  answer: { choice: number | null; text: string | null };
  /** Only once answers are revealed. */
  correctIndex?: number | null;
  awarded?: number | null;
  feedback?: string | null;
  modelAnswer?: string | null;
};

export type Attempt = {
  id: string;
  quiz: { id: string; title: string; instructions: string | null; endsAt: string; totalMarks: number };
  student?: { id: string; name: string; universityId: string | null; email: string };
  number: number;
  startedAt: string;
  deadline: string;
  serverNow: string;
  submittedAt: string | null;
  autoSubmitted: boolean;
  score: number | null;
  pendingCount: number;
  answersRevealed: boolean;
  questions: AttemptQuestion[];
};

export type Results = {
  totalMarks: number;
  students: {
    student: { id: string; name: string; universityId: string | null; email: string };
    bestScore: number | null;
    awaitingGrading: boolean;
    attempts: AttemptSummary[];
  }[];
};

export type QuizInput = {
  title: string;
  instructions: string;
  startsAt: string;
  endsAt: string;
  timeLimitMinutes: number;
  attemptsAllowed: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
};

export type QuestionInput =
  | { type: "MCQ"; text: string; options: string[]; correctIndex: number; marks: number }
  | { type: "TRUE_FALSE"; text: string; correctIndex: 0 | 1; marks: number }
  | { type: "SHORT_ANSWER"; text: string; modelAnswer: string; marks: number };

const id = (value: string) => encodeURIComponent(value);
const base = (sectionId: string) => `/sections/${id(sectionId)}/quizzes`;
const one = (sectionId: string, quizId: string) => `${base(sectionId)}/${id(quizId)}`;
const att = (sectionId: string, quizId: string, attemptId: string) => `${one(sectionId, quizId)}/attempts/${id(attemptId)}`;
const quiz = (r: { quiz: Quiz }) => r.quiz;
const attempt = (r: { attempt: Attempt }) => r.attempt;

export const quizzesApi = {
  list: (sectionId: string) => api<{ quizzes: Quiz[] }>("GET", base(sectionId)).then((r) => r.quizzes),
  get: (sectionId: string, quizId: string) => api<{ quiz: Quiz }>("GET", one(sectionId, quizId)).then(quiz),
  create: (sectionId: string, data: QuizInput) => api<{ quiz: Quiz }>("POST", base(sectionId), data).then(quiz),
  update: (sectionId: string, quizId: string, data: Partial<QuizInput>) =>
    api<{ quiz: Quiz }>("PATCH", one(sectionId, quizId), data).then(quiz),
  remove: (sectionId: string, quizId: string) => api("DELETE", one(sectionId, quizId)),
  publish: (sectionId: string, quizId: string) => api<{ quiz: Quiz }>("POST", `${one(sectionId, quizId)}/publish`).then(quiz),
  unpublish: (sectionId: string, quizId: string) =>
    api<{ quiz: Quiz }>("POST", `${one(sectionId, quizId)}/unpublish`).then(quiz),

  addQuestion: (sectionId: string, quizId: string, data: QuestionInput) =>
    api<{ quiz: Quiz }>("POST", `${one(sectionId, quizId)}/questions`, data).then(quiz),
  updateQuestion: (sectionId: string, quizId: string, questionId: string, data: QuestionInput) =>
    api<{ quiz: Quiz }>("PUT", `${one(sectionId, quizId)}/questions/${id(questionId)}`, data).then(quiz),
  removeQuestion: (sectionId: string, quizId: string, questionId: string) =>
    api<{ quiz: Quiz }>("DELETE", `${one(sectionId, quizId)}/questions/${id(questionId)}`).then(quiz),
  reorder: (sectionId: string, quizId: string, questionIds: string[]) =>
    api<{ quiz: Quiz }>("PUT", `${one(sectionId, quizId)}/questions/order`, { questionIds }).then(quiz),

  start: (sectionId: string, quizId: string) =>
    api<{ attempt: Attempt }>("POST", `${one(sectionId, quizId)}/attempts`).then(attempt),
  attempt: (sectionId: string, quizId: string, attemptId: string) =>
    api<{ attempt: Attempt }>("GET", att(sectionId, quizId, attemptId)).then(attempt),
  saveAnswer: (sectionId: string, quizId: string, attemptId: string, questionId: string, answer: { choice: number | null } | { text: string }) =>
    api("PUT", `${att(sectionId, quizId, attemptId)}/answers/${id(questionId)}`, answer),
  submit: (sectionId: string, quizId: string, attemptId: string) =>
    api<{ attempt: Attempt }>("POST", `${att(sectionId, quizId, attemptId)}/submit`).then(attempt),
  results: (sectionId: string, quizId: string) => api<Results>("GET", `${one(sectionId, quizId)}/results`),
  grade: (sectionId: string, quizId: string, attemptId: string, questionId: string, marks: number, feedback: string) =>
    api<{ attempt: Attempt }>("PATCH", `${att(sectionId, quizId, attemptId)}/answers/${id(questionId)}/grade`, {
      marks,
      feedback,
    }).then(attempt),
};

export const quizHref = (sectionId: string, quizId: string) => `/sections/${sectionId}/quizzes/${quizId}`;
export const attemptHref = (sectionId: string, quizId: string, attemptId: string) =>
  `${quizHref(sectionId, quizId)}/attempts/${attemptId}`;

export const QUESTION_LABELS: Record<QuestionType, string> = {
  MCQ: "Multiple choice",
  TRUE_FALSE: "True / false",
  SHORT_ANSWER: "Short answer",
};
