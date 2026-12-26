"use client";

import { useState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { formatMarks } from "@/lib/assignments";
import { type Attempt, type AttemptQuestion, quizzesApi } from "@/lib/quizzes";

/** The teacher marks one short answer, inline (QUIZ-04). */
export function GradeAnswer({
  sectionId,
  attempt,
  question: q,
  onGraded,
}: {
  sectionId: string;
  attempt: Attempt;
  question: AttemptQuestion;
  onGraded: (a: Attempt) => void;
}) {
  const [marks, setMarks] = useState(q.awarded != null ? String(q.awarded) : "");
  const [feedback, setFeedback] = useState(q.feedback ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const value = Number(marks);
  const valid = marks.trim() !== "" && value >= 0 && value <= q.marks;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      onGraded(await quizzesApi.grade(sectionId, attempt.quiz.id, attempt.id, q.id, value, feedback.trim()));
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <Input
          label={`Marks (out of ${formatMarks(q.marks)})`}
          name={`marks-${q.id}`}
          type="number"
          min={0}
          max={q.marks}
          step={0.25}
          inputMode="decimal"
          value={marks}
          onChange={(e) => {
            setMarks(e.target.value);
            setSaved(false);
          }}
          error={marks && !valid ? `0 to ${formatMarks(q.marks)}` : undefined}
        />
        <Input
          label="Feedback (optional)"
          name={`feedback-${q.id}`}
          maxLength={2000}
          value={feedback}
          onChange={(e) => {
            setFeedback(e.target.value);
            setSaved(false);
          }}
        />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="secondary" loading={busy} disabled={!valid}>
          Save marks
        </Button>
        {saved && <span className="text-sm text-emerald-700">Saved</span>}
      </div>
    </form>
  );
}
