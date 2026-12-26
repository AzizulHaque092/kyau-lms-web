"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Card, FullPageSpinner } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { formatMarks } from "@/lib/assignments";
import { formatDateTime } from "@/lib/format";
import { type Attempt, type AttemptQuestion, QUESTION_LABELS, quizHref, quizzesApi } from "@/lib/quizzes";
import { useLoad } from "@/lib/use-load";
import { GradeAnswer } from "./grade-answer";

export default function AttemptPage() {
  const { id, quizId, attemptId } = useParams<{ id: string; quizId: string; attemptId: string }>();
  const loaded = useLoad(() => quizzesApi.attempt(id, quizId, attemptId), [id, quizId, attemptId]);
  const [fresh, setFresh] = useState<Attempt | null>(null);
  const attempt = fresh ?? loaded.data;

  if (loaded.error) {
    return (
      <div className="space-y-4">
        <Alert>{loaded.error}</Alert>
        <Link href={quizHref(id, quizId)} className="text-sm font-semibold text-brand-700 hover:underline">
          ← Back to the quiz
        </Link>
      </div>
    );
  }
  if (!attempt) return <FullPageSpinner />;

  const back = (
    <Link href={quizHref(id, quizId)} className="text-sm font-medium text-slate-500 hover:text-slate-800">
      ← {attempt.quiz.title}
    </Link>
  );
  // Only its own student gets an attempt without `student`; staff always see a review.
  return !attempt.submittedAt && !attempt.student ? (
    <TakeQuiz sectionId={id} attempt={attempt} back={back} onSubmitted={setFresh} />
  ) : (
    <Review sectionId={id} attempt={attempt} back={back} onChanged={setFresh} />
  );
}

// ---- Taking (UC-04, QUIZ-05) --------------------------------------------------------------

type SaveState = "saving" | "saved" | "error";
const TEXT_SAVE_DELAY_MS = 800;

function TakeQuiz({
  sectionId,
  attempt,
  back,
  onSubmitted,
}: {
  sectionId: string;
  attempt: Attempt;
  back: React.ReactNode;
  onSubmitted: (a: Attempt) => void;
}) {
  const quizId = attempt.quiz.id;
  const [answers, setAnswers] = useState(() => new Map(attempt.questions.map((q) => [q.id, q.answer])));
  const [saves, setSaves] = useState<Map<string, SaveState>>(new Map());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inflight = useRef(new Set<Promise<unknown>>());

  // The server's clock decides: work out how far the browser's is off.
  const [offset] = useState(() => new Date(attempt.serverNow).getTime() - Date.now());
  const deadline = new Date(attempt.deadline).getTime();
  const [left, setLeft] = useState(() => deadline - (Date.now() + offset));

  const setSave = (questionId: string, state: SaveState) => setSaves((m) => new Map(m).set(questionId, state));

  const save = useCallback(
    (questionId: string, value: { choice: number | null } | { text: string }) => {
      setSave(questionId, "saving");
      const p = quizzesApi
        .saveAnswer(sectionId, quizId, attempt.id, questionId, value)
        .then(() => setSave(questionId, "saved"))
        .catch((err) => {
          setSave(questionId, "error");
          if (err instanceof ApiError && err.status === 409) setError(err.message);
        });
      inflight.current.add(p);
      p.finally(() => inflight.current.delete(p));
    },
    [sectionId, quizId, attempt.id],
  );

  /** Sends every text answer still waiting for its delay, and waits for all saves. */
  const flush = useCallback(async () => {
    for (const [questionId, timer] of timers.current) {
      clearTimeout(timer);
      timers.current.delete(questionId);
      const text = document.querySelector<HTMLTextAreaElement>(`textarea[data-question="${questionId}"]`)?.value ?? "";
      save(questionId, { text });
    }
    await Promise.allSettled([...inflight.current]);
  }, [save]);

  const submit = useCallback(
    async (auto: boolean) => {
      setSubmitting(true);
      setError(null);
      try {
        await flush();
        onSubmitted(await quizzesApi.submit(sectionId, quizId, attempt.id));
      } catch (err) {
        setError(errorMessage(err));
        setSubmitting(false);
        // When time ran out the server submits it anyway: show what it has.
        if (auto) onSubmitted(await quizzesApi.attempt(sectionId, quizId, attempt.id).catch(() => attempt));
      }
    },
    [flush, onSubmitted, sectionId, quizId, attempt],
  );

  // The timer; at zero the quiz submits itself (QUIZ-05).
  const autoSubmitted = useRef(false);
  useEffect(() => {
    const tick = setInterval(() => {
      const remaining = deadline - (Date.now() + offset);
      setLeft(remaining);
      if (remaining <= 0 && !autoSubmitted.current) {
        autoSubmitted.current = true;
        void submit(true);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [deadline, offset, submit]);

  // Warn before leaving with answers not yet saved.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (timers.current.size || inflight.current.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const unanswered = attempt.questions.filter((q) => {
    const a = answers.get(q.id);
    return q.type === "SHORT_ANSWER" ? !a?.text?.trim() : a?.choice == null;
  }).length;

  const seconds = Math.max(0, Math.ceil(left / 1000));
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const urgent = seconds <= 60;

  return (
    <div className="space-y-6">
      <title>{`${attempt.quiz.title} · KYAU LMS`}</title>
      <div>
        {back}
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">{attempt.quiz.title}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Attempt {attempt.number} · {formatMarks(attempt.quiz.totalMarks)} marks · Answers save as you go
        </p>
      </div>

      <div
        role="timer"
        aria-live={urgent ? "assertive" : "off"}
        className={`sticky top-16 z-10 flex items-center justify-between gap-3 rounded-lg px-4 py-3 shadow-sm ring-1 ${urgent ? "bg-red-50 ring-red-200" : "bg-white ring-slate-200"}`}
      >
        <span className={`font-mono text-2xl font-semibold ${urgent ? "text-red-700" : "text-slate-900"}`}>{clock}</span>
        <span className="text-sm text-slate-600">
          {unanswered ? `${unanswered} unanswered` : "All answered"}
        </span>
      </div>

      {error && <Alert>{error}</Alert>}
      {attempt.quiz.instructions && (
        <p className="whitespace-pre-line rounded-md bg-slate-50 p-4 text-sm text-slate-700">{attempt.quiz.instructions}</p>
      )}

      <ol className="space-y-4">
        {attempt.questions.map((q, i) => {
          const a = answers.get(q.id);
          const state = saves.get(q.id);
          return (
            <li key={q.id}>
              <Card>
                <div className="mb-2 flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Question {i + 1} · {formatMarks(q.marks)} mark{q.marks === 1 ? "" : "s"}
                  </p>
                  <span
                    className={`text-xs ${state === "error" ? "font-semibold text-red-600" : "text-slate-400"}`}
                    aria-live="polite"
                  >
                    {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : state === "error" ? "Not saved" : ""}
                  </span>
                </div>
                <p id={`q-${q.id}`} className="whitespace-pre-line text-slate-900">
                  {q.text}
                </p>
                {q.type === "SHORT_ANSWER" ? (
                  <textarea
                    data-question={q.id}
                    aria-labelledby={`q-${q.id}`}
                    rows={4}
                    maxLength={5000}
                    disabled={submitting}
                    defaultValue={a?.text ?? ""}
                    onChange={(e) => {
                      const text = e.target.value;
                      setAnswers((m) => new Map(m).set(q.id, { choice: null, text }));
                      clearTimeout(timers.current.get(q.id));
                      timers.current.set(
                        q.id,
                        setTimeout(() => {
                          timers.current.delete(q.id);
                          save(q.id, { text });
                        }, TEXT_SAVE_DELAY_MS),
                      );
                    }}
                    className="mt-3 block w-full rounded-md border-0 px-3 py-2 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-brand-600"
                  />
                ) : (
                  <fieldset className="mt-3 space-y-2" aria-labelledby={`q-${q.id}`}>
                    {q.options.map((o) => (
                      <label
                        key={o.index}
                        className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm ring-1 ring-inset ${a?.choice === o.index ? "bg-brand-50 ring-brand-300" : "ring-slate-200 hover:bg-slate-50"}`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          disabled={submitting}
                          checked={a?.choice === o.index}
                          onChange={() => {
                            setAnswers((m) => new Map(m).set(q.id, { choice: o.index, text: null }));
                            save(q.id, { choice: o.index });
                          }}
                          className="size-4 border-slate-300 text-brand-600 focus:ring-brand-600"
                        />
                        {o.text}
                      </label>
                    ))}
                  </fieldset>
                )}
              </Card>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          loading={submitting}
          onClick={() => {
            const warning = unanswered
              ? `${unanswered} question${unanswered === 1 ? " is" : "s are"} unanswered. Submit anyway?`
              : "Submit your answers? You can't change them afterwards.";
            if (confirm(warning)) void submit(false);
          }}
        >
          Submit
        </Button>
        <p className="text-sm text-slate-500">The quiz submits itself when the timer reaches 0:00.</p>
      </div>
    </div>
  );
}

// ---- Reviewing and grading (QUIZ-04) ------------------------------------------------------------

function Review({
  sectionId,
  attempt,
  back,
  onChanged,
}: {
  sectionId: string;
  attempt: Attempt;
  back: React.ReactNode;
  onChanged: (a: Attempt) => void;
}) {
  const isStaff = !!attempt.student;
  const canGrade = isStaff && !!attempt.submittedAt;

  return (
    <div className="space-y-6">
      <title>{`${attempt.quiz.title} · KYAU LMS`}</title>
      <div>
        {back}
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">
          {attempt.student ? `${attempt.student.name}: ` : ""}
          {attempt.quiz.title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Attempt {attempt.number} · started {formatDateTime(attempt.startedAt)}
          {attempt.submittedAt
            ? ` · submitted ${formatDateTime(attempt.submittedAt)}${attempt.autoSubmitted ? " (time ran out)" : ""}`
            : " · still in progress"}
        </p>
      </div>

      {attempt.submittedAt && attempt.score !== null && (
        <Card>
          <p className="text-3xl font-semibold text-slate-900">
            {formatMarks(attempt.score)}
            <span className="text-lg font-normal text-slate-500"> / {formatMarks(attempt.quiz.totalMarks)}</span>
          </p>
          {attempt.pendingCount > 0 && (
            <p className="mt-1 text-sm text-slate-600">
              {attempt.pendingCount} short answer{attempt.pendingCount === 1 ? "" : "s"}{" "}
              {isStaff ? "to grade below." : "still to be graded by your teacher."}
            </p>
          )}
          {!attempt.answersRevealed && (
            <p className="mt-1 text-sm text-slate-500">
              The right answers appear here when the quiz closes ({formatDateTime(attempt.quiz.endsAt)}).
            </p>
          )}
        </Card>
      )}

      <ol className="space-y-4">
        {attempt.questions.map((q, i) => (
          <li key={q.id}>
            <Card>
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Question {i + 1} · {QUESTION_LABELS[q.type]}
                </p>
                <Mark q={q} revealed={attempt.answersRevealed} submitted={!!attempt.submittedAt} />
              </div>
              <p className="whitespace-pre-line text-slate-900">{q.text}</p>
              {q.type === "SHORT_ANSWER" ? (
                <>
                  <p
                    className={`mt-3 whitespace-pre-line rounded-md p-3 text-sm ${q.answer.text ? "bg-slate-50 text-slate-800" : "bg-slate-50 italic text-slate-400"}`}
                  >
                    {q.answer.text ?? "No answer"}
                  </p>
                  {q.modelAnswer && (
                    <p className="mt-2 text-sm text-slate-600">
                      <span className="font-medium">Model answer:</span> {q.modelAnswer}
                    </p>
                  )}
                  {q.feedback && !canGrade && <p className="mt-2 text-sm text-slate-700">Feedback: {q.feedback}</p>}
                  {canGrade && (
                    <GradeAnswer sectionId={sectionId} attempt={attempt} question={q} onGraded={onChanged} />
                  )}
                </>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {q.options.map((o) => {
                    const chosen = q.answer.choice === o.index;
                    const right = attempt.answersRevealed && q.correctIndex === o.index;
                    return (
                      <li
                        key={o.index}
                        className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm ${right ? "bg-emerald-50 text-emerald-800" : chosen && attempt.answersRevealed ? "bg-red-50 text-red-800" : chosen ? "bg-brand-50 text-slate-900" : "text-slate-600"}`}
                      >
                        <span aria-hidden="true" className="w-4">
                          {chosen ? "●" : "○"}
                        </span>
                        {o.text}
                        {chosen && <span className="sr-only">(chosen)</span>}
                        {right && <span className="ml-auto text-xs font-semibold">Right answer</span>}
                      </li>
                    );
                  })}
                  {q.answer.choice === null && <li className="px-3 text-sm italic text-slate-400">No answer</li>}
                </ul>
              )}
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Mark({ q, revealed, submitted }: { q: AttemptQuestion; revealed: boolean; submitted: boolean }) {
  const out = `${formatMarks(q.marks)} mark${q.marks === 1 ? "" : "s"}`;
  if (!revealed || !submitted) return <span className="text-xs text-slate-500">{out}</span>;
  if (q.awarded == null) {
    return q.type === "SHORT_ANSWER" && q.answer.text ? <Badge tone="brand">To grade · {out}</Badge> : <Badge tone="red">0 / {formatMarks(q.marks)}</Badge>;
  }
  return (
    <Badge tone={q.awarded >= q.marks ? "green" : q.awarded > 0 ? "brand" : "red"}>
      {formatMarks(q.awarded)} / {formatMarks(q.marks)}
    </Badge>
  );
}
