"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useUser } from "@/components/auth-provider";
import { useNow } from "@/components/classes";
import { PhaseBadge, QuestionDialog, QuizDialog, StudentQuizStatus } from "@/components/quizzes";
import { Actions, ActionsHead, Table, Td, Th } from "@/components/table";
import { Alert, Badge, Button, Card, FullPageSpinner, Spinner } from "@/components/ui";
import { sectionsApi } from "@/lib/academic";
import { errorMessage } from "@/lib/api";
import { formatMarks } from "@/lib/assignments";
import { formatDateTime } from "@/lib/format";
import { attemptHref, type Question, QUESTION_LABELS, type Quiz, quizzesApi } from "@/lib/quizzes";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function QuizPage() {
  const { id, quizId } = useParams<{ id: string; quizId: string }>();
  const user = useUser();
  const router = useRouter();
  const now = useNow();
  const section = useLoad(() => sectionsApi.get(id), [id]);
  const loaded = useLoad(() => quizzesApi.get(id, quizId), [id, quizId]);
  // Kept here so a save shows at once, without waiting for a reload.
  const [fresh, setFresh] = useState<Quiz | null>(null);
  const [dialog, setDialog] = useState<"settings" | { question?: Question } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadError = section.error ?? loaded.error;
  if (loadError) {
    return (
      <div className="space-y-4">
        <Alert>{loadError}</Alert>
        <Link href={`/sections/${id}`} className="text-sm font-semibold text-brand-700 hover:underline">
          ← Back to the section
        </Link>
      </div>
    );
  }
  const s = section.data;
  const q = fresh && fresh.id === loaded.data?.id ? fresh : loaded.data;
  if (!s || !q) return <FullPageSpinner />;

  const isStudent = user.role === "STUDENT";
  const canEdit = !!q.canEdit && !s.readOnly;
  const canChangeQuestions = canEdit && !q.locked;

  async function run(key: string, action: () => Promise<string | void>) {
    setBusy(key);
    setNotice(null);
    setError(null);
    try {
      const message = await action();
      if (message) setNotice(message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }
  const saved = (next: Quiz, message?: string) => {
    setFresh(next);
    if (message) setNotice(message);
  };

  return (
    <div className="space-y-6">
      <title>{`${q.title} · ${s.course.code} ${s.name} · KYAU LMS`}</title>
      <div>
        <Link href={`/sections/${s.id}`} className="text-sm font-medium text-slate-500 hover:text-slate-800">
          ← {s.course.code} · Section {s.name}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold text-slate-900">
              {q.title}
              <PhaseBadge quiz={q} />
              {isStudent && <StudentQuizStatus quiz={q} />}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Open {formatDateTime(q.startsAt)} – {formatDateTime(q.endsAt)}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {q.questionCount} question{q.questionCount === 1 ? "" : "s"} · {formatMarks(q.totalMarks)} marks ·{" "}
              {q.timeLimitMinutes} minutes · {q.attemptsAllowed} attempt{q.attemptsAllowed === 1 ? "" : "s"}
              {q.attemptsAllowed > 1 && " (best counts)"}
            </p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              {!q.published ? (
                <Button
                  loading={busy === "publish"}
                  disabled={q.questionCount === 0}
                  onClick={() =>
                    run("publish", async () => saved(await quizzesApi.publish(s.id, q.id), "Published. Students were notified."))
                  }
                >
                  Publish
                </Button>
              ) : (
                !q.locked && (
                  <Button
                    variant="secondary"
                    loading={busy === "unpublish"}
                    onClick={() =>
                      run("unpublish", async () => saved(await quizzesApi.unpublish(s.id, q.id), "Back to a draft."))
                    }
                  >
                    Unpublish
                  </Button>
                )
              )}
              <Button variant="secondary" onClick={() => setDialog("settings")}>
                Settings
              </Button>
              {!q.locked && (
                <Button
                  variant="secondary"
                  loading={busy === "delete"}
                  onClick={() => {
                    if (!confirm(`Delete "${q.title}"?`)) return;
                    run("delete", async () => {
                      await quizzesApi.remove(s.id, q.id);
                      router.replace(`/sections/${s.id}`);
                    });
                  }}
                >
                  Delete
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {s.readOnly && <Alert tone="info">{s.semester.name} has ended. This quiz is read-only.</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}
      {q.instructions && (
        <Card>
          <h2 className="mb-2 text-base font-semibold text-slate-900">Instructions</h2>
          <p className="whitespace-pre-line text-sm text-slate-800">{q.instructions}</p>
        </Card>
      )}

      {isStudent ? (
        <StudentPanel section={s} quiz={q} now={now} />
      ) : (
        <>
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">Questions</h2>
              {canChangeQuestions && <Button onClick={() => setDialog({})}>Add a question</Button>}
            </div>
            {q.locked && canEdit && (
              <Alert tone="info">Students have started this quiz, so its questions can no longer change.</Alert>
            )}
            {!q.questions?.length ? (
              <p className="text-sm text-slate-500">No questions yet.</p>
            ) : (
              <ol className="space-y-4">
                {q.questions.map((question, i) => (
                  <li key={question.id} className="rounded-md border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {i + 1}. {QUESTION_LABELS[question.type]} · {formatMarks(question.marks)} mark
                        {question.marks === 1 ? "" : "s"}
                      </p>
                      {canChangeQuestions && (
                        <div className="flex gap-1">
                          {(
                            [
                              ["↑", "Move up", i - 1],
                              ["↓", "Move down", i + 1],
                            ] as const
                          ).map(([arrow, label, to]) => (
                            <Button
                              key={label}
                              variant="ghost"
                              className="px-2 py-1"
                              aria-label={label}
                              disabled={to < 0 || to >= q.questions!.length || !!busy}
                              onClick={() => {
                                const ids = q.questions!.map((x) => x.id);
                                [ids[i], ids[to]] = [ids[to], ids[i]];
                                run(`move-${question.id}`, async () => saved(await quizzesApi.reorder(s.id, q.id, ids)));
                              }}
                            >
                              {arrow}
                            </Button>
                          ))}
                          <Button variant="ghost" className="px-2 py-1" onClick={() => setDialog({ question })}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            className="px-2 py-1"
                            loading={busy === `delete-${question.id}`}
                            onClick={() => {
                              if (!confirm("Delete this question?")) return;
                              run(`delete-${question.id}`, async () =>
                                saved(await quizzesApi.removeQuestion(s.id, q.id, question.id)),
                              );
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-sm text-slate-900">{question.text}</p>
                    {question.type !== "SHORT_ANSWER" ? (
                      <ul className="mt-2 space-y-1">
                        {question.options.map((o, j) => (
                          <li
                            key={j}
                            className={`text-sm ${j === question.correctIndex ? "font-semibold text-emerald-700" : "text-slate-600"}`}
                          >
                            {j === question.correctIndex ? "✓ " : "• "}
                            {o}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      question.modelAnswer && (
                        <p className="mt-2 text-sm text-slate-600">
                          <span className="font-medium">Model answer:</span> {question.modelAnswer}
                        </p>
                      )
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>
          {q.published && <ResultsCard section={s} quiz={q} />}
        </>
      )}

      {dialog === "settings" && (
        <QuizDialog
          sectionId={s.id}
          existing={q}
          onClose={() => setDialog(null)}
          onSaved={(next) => {
            setDialog(null);
            saved(next, "Settings were saved.");
          }}
        />
      )}
      {dialog && dialog !== "settings" && (
        <QuestionDialog
          sectionId={s.id}
          quizId={q.id}
          existing={dialog.question}
          onClose={() => setDialog(null)}
          onSaved={(next) => {
            setDialog(null);
            saved(next);
          }}
        />
      )}
    </div>
  );
}

/** Start or resume, and the student's past attempts. */
function StudentPanel({ section, quiz: q, now }: { section: Section; quiz: Quiz; now: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const my = q.my!;
  const open = q.phase === "OPEN" && !section.readOnly;
  const canStart = open && (!!my.inProgressAttemptId || my.attemptsLeft > 0);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const attempt = await quizzesApi.start(section.id, q.id);
      router.push(attemptHref(section.id, q.id, attempt.id));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const minutesToOpen = Math.ceil((new Date(q.startsAt).getTime() - now) / 60_000);

  return (
    <Card>
      <h2 className="mb-3 text-base font-semibold text-slate-900">Your attempts</h2>
      {error && <Alert>{error}</Alert>}
      {canStart ? (
        <div className="mb-4 space-y-2">
          {!my.inProgressAttemptId && (
            <p className="text-sm text-slate-600">
              You have {q.timeLimitMinutes} minutes once you start
              {new Date(q.endsAt).getTime() - now < q.timeLimitMinutes * 60_000 && ", but the quiz closes sooner"}. Your
              answers save as you go, and the quiz submits itself when time runs out.
            </p>
          )}
          <Button loading={busy} onClick={start}>
            {my.inProgressAttemptId ? "Resume" : my.attemptsUsed ? `Start attempt ${my.attemptsUsed + 1}` : "Start quiz"}
          </Button>
        </div>
      ) : (
        <p className="mb-4 text-sm text-slate-600">
          {q.phase === "UPCOMING"
            ? minutesToOpen <= 60
              ? `Opens in ${minutesToOpen} minute${minutesToOpen === 1 ? "" : "s"}.`
              : `Opens ${formatDateTime(q.startsAt)}.`
            : q.phase === "CLOSED" || section.readOnly
              ? "This quiz has closed."
              : "You have used all your attempts."}
        </p>
      )}
      {q.attempts && q.attempts.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {q.attempts.map((a) => (
            <li key={a.id}>
              <Link
                href={attemptHref(section.id, q.id, a.id)}
                className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-2 py-3 hover:bg-slate-50"
              >
                <span className="flex-1 text-sm text-slate-800">
                  Attempt {a.number} · {a.submittedAt ? `submitted ${formatDateTime(a.submittedAt)}` : "in progress"}
                  {a.autoSubmitted && " (time ran out)"}
                </span>
                {a.submittedAt && a.score !== null && (
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    {formatMarks(a.score)} / {formatMarks(q.totalMarks)}
                    {a.pendingCount > 0 && <Badge tone="brand">{a.pendingCount} awaiting grading</Badge>}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {q.phase !== "CLOSED" && q.attempts?.some((a) => a.submittedAt) && (
        <p className="mt-3 text-xs text-slate-500">The right answers are shown here once the quiz closes.</p>
      )}
    </Card>
  );
}

/** Every enrolled student, their best score, and a link to each attempt for review and grading. */
function ResultsCard({ section, quiz: q }: { section: Section; quiz: Quiz }) {
  const results = useLoad(() => quizzesApi.results(section.id, q.id), [section.id, q.id]);
  const rows = results.data?.students ?? [];

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Results</h2>
        {results.data && (
          <p className="text-sm text-slate-500">
            {rows.filter((r) => r.attempts.length).length} of {rows.length} attempted
          </p>
        )}
      </div>
      {results.error && <Alert>{results.error}</Alert>}
      {!results.data ? (
        !results.error && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : (
        <Table
          empty={rows.length === 0 && "No students enrolled."}
          head={
            <>
              <Th>Student</Th>
              <Th>Best score</Th>
              <ActionsHead />
            </>
          }
        >
          {rows.map((r) => (
            <tr key={r.student.id}>
              <Td>
                <p className="font-medium text-slate-900">{r.student.name}</p>
                <p className="text-slate-500">{r.student.universityId ?? r.student.email}</p>
              </Td>
              <Td className="whitespace-nowrap">
                {r.bestScore !== null ? (
                  <span className="flex flex-wrap items-center gap-2">
                    {formatMarks(r.bestScore)} / {formatMarks(results.data!.totalMarks)}
                    {r.awaitingGrading && <Badge tone="brand">To grade</Badge>}
                  </span>
                ) : r.attempts.length ? (
                  <span className="text-slate-500">In progress</span>
                ) : (
                  <span className="text-slate-400">Not attempted</span>
                )}
              </Td>
              <Actions>
                <span className="flex flex-wrap justify-end gap-1">
                  {r.attempts.map((a) => (
                    <Link
                      key={a.id}
                      href={attemptHref(section.id, q.id, a.id)}
                      className="rounded-md px-2 py-1 text-sm font-semibold text-brand-700 hover:bg-slate-100"
                    >
                      {r.attempts.length > 1 ? `Attempt ${a.number}` : "Review"}
                    </Link>
                  ))}
                </span>
              </Actions>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
