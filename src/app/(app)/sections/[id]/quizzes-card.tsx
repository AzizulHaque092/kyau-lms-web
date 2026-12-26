"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhaseBadge, QuizDialog, StudentQuizStatus } from "@/components/quizzes";
import { Alert, Badge, Button, Card, Spinner } from "@/components/ui";
import { formatMarks } from "@/lib/assignments";
import { formatDateTime } from "@/lib/format";
import { quizHref, quizzesApi } from "@/lib/quizzes";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

/** The section's quizzes: teachers build them; students see what's open and their scores. */
export function QuizzesCard({ section, teaches, isStudent }: { section: Section; teaches: boolean; isStudent: boolean }) {
  const quizzes = useLoad(() => quizzesApi.list(section.id), [section.id]);
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const canEdit = teaches && !section.readOnly;

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Quizzes</h2>
        {canEdit && quizzes.data && <Button onClick={() => setCreating(true)}>New quiz</Button>}
      </div>
      {quizzes.error && <Alert>{quizzes.error}</Alert>}

      {!quizzes.data ? (
        !quizzes.error && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : quizzes.data.length === 0 ? (
        <p className="py-3 text-sm text-slate-500">No quizzes yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {quizzes.data.map((q) => (
            <li key={q.id}>
              <Link
                href={quizHref(section.id, q.id)}
                className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-2 py-3 hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                    {q.title}
                    <PhaseBadge quiz={q} />
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatDateTime(q.startsAt)} – {formatDateTime(q.endsAt)} · {q.timeLimitMinutes} min ·{" "}
                    {formatMarks(q.totalMarks)} marks
                  </p>
                </div>
                {isStudent ? (
                  <StudentQuizStatus quiz={q} />
                ) : (
                  q.stats && (
                    <span className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      {q.published && <span>{q.stats.studentsAttempted} attempted</span>}
                      {q.stats.toGrade > 0 && <Badge tone="brand">{q.stats.toGrade} to grade</Badge>}
                    </span>
                  )
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <QuizDialog
          sectionId={section.id}
          onClose={() => setCreating(false)}
          onSaved={(q) => router.push(quizHref(section.id, q.id))}
        />
      )}
    </Card>
  );
}
