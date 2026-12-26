"use client";

import { useState } from "react";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Badge, Button, Input, Select, Textarea } from "@/components/ui";
import { formatMarks } from "@/lib/assignments";
import { fromDhakaInput, toDhakaInput } from "@/lib/format";
import {
  type Question,
  QUESTION_LABELS,
  type QuestionInput,
  type QuestionType,
  type Quiz,
  type QuizInput,
  quizzesApi,
} from "@/lib/quizzes";

/** Where the quiz stands: draft, opens later, open, closed. */
export function PhaseBadge({ quiz }: { quiz: Pick<Quiz, "phase"> }) {
  switch (quiz.phase) {
    case "DRAFT":
      return <Badge>Draft</Badge>;
    case "UPCOMING":
      return <Badge tone="brand">Upcoming</Badge>;
    case "OPEN":
      return <Badge tone="green">Open now</Badge>;
    case "CLOSED":
      return <Badge>Closed</Badge>;
  }
}

/** A student's result on a quiz: best score, or what is left to do. */
export function StudentQuizStatus({ quiz }: { quiz: Quiz }) {
  const my = quiz.my;
  if (!my) return null;
  if (my.inProgressAttemptId) return <Badge tone="brand">In progress</Badge>;
  if (my.bestScore !== null) {
    return (
      <Badge tone="green">
        {formatMarks(my.bestScore)} / {formatMarks(quiz.totalMarks)}
        {my.awaitingGrading && " so far"}
      </Badge>
    );
  }
  if (quiz.phase === "CLOSED") return <Badge tone="red">Missed</Badge>;
  return null;
}

/** Create a quiz or change its settings (QUIZ-02, QUIZ-03). */
export function QuizDialog({
  sectionId,
  existing,
  onClose,
  onSaved,
}: {
  sectionId: string;
  existing?: Quiz;
  onClose: () => void;
  onSaved: (q: Quiz) => void;
}) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [instructions, setInstructions] = useState(existing?.instructions ?? "");
  const [startsAt, setStartsAt] = useState(existing ? toDhakaInput(existing.startsAt) : "");
  const [endsAt, setEndsAt] = useState(existing ? toDhakaInput(existing.endsAt) : "");
  const [timeLimit, setTimeLimit] = useState(String(existing?.timeLimitMinutes ?? 20));
  const [attempts, setAttempts] = useState(String(existing?.attemptsAllowed ?? 1));
  const [shuffleQuestions, setShuffleQuestions] = useState(existing?.shuffleQuestions ?? true);
  const [shuffleOptions, setShuffleOptions] = useState(existing?.shuffleOptions ?? true);
  const submit = useSubmit();

  function save() {
    submit.run(async () => {
      const data: QuizInput = {
        title: title.trim(),
        instructions: instructions.trim(),
        startsAt: fromDhakaInput(startsAt),
        endsAt: fromDhakaInput(endsAt),
        timeLimitMinutes: Number(timeLimit),
        attemptsAllowed: Number(attempts),
        shuffleQuestions,
        shuffleOptions,
      };
      onSaved(existing ? await quizzesApi.update(sectionId, existing.id, data) : await quizzesApi.create(sectionId, data));
    });
  }

  const check = (label: string, hint: string, value: boolean, set: (v: boolean) => void) => (
    <label className="flex items-start gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
        className="mt-0.5 size-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
      />
      <span>
        {label}
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
    </label>
  );

  return (
    <FormDialog
      title={existing ? "Quiz settings" : "New quiz"}
      submitLabel={existing ? "Save" : "Create"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!title.trim() || !startsAt || !endsAt || !(Number(timeLimit) > 0) || !(Number(attempts) > 0)}
    >
      <Input
        label="Title"
        name="title"
        value={title}
        maxLength={200}
        placeholder="Class test 1"
        onChange={(e) => setTitle(e.target.value)}
        error={submit.fieldError("title")}
      />
      <Textarea
        label="Instructions (optional)"
        name="instructions"
        rows={3}
        maxLength={5000}
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        error={submit.fieldError("instructions")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Opens (Dhaka time)"
          name="startsAt"
          type="datetime-local"
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          error={submit.fieldError("startsAt")}
        />
        <Input
          label="Closes (Dhaka time)"
          name="endsAt"
          type="datetime-local"
          value={endsAt}
          onChange={(e) => setEndsAt(e.target.value)}
          error={submit.fieldError("endsAt")}
        />
        <Input
          label="Time limit (minutes)"
          name="timeLimitMinutes"
          type="number"
          min={1}
          max={300}
          value={timeLimit}
          onChange={(e) => setTimeLimit(e.target.value)}
          error={submit.fieldError("timeLimitMinutes")}
          hint="Counted from when each student starts. An attempt also ends when the quiz closes."
        />
        <Input
          label="Attempts allowed"
          name="attemptsAllowed"
          type="number"
          min={1}
          max={10}
          value={attempts}
          onChange={(e) => setAttempts(e.target.value)}
          error={submit.fieldError("attemptsAllowed")}
          hint="The best attempt counts."
        />
      </div>
      {check("Shuffle the questions", "Each attempt gets its own order.", shuffleQuestions, setShuffleQuestions)}
      {check("Shuffle the options", "Multiple-choice options in a different order for each attempt.", shuffleOptions, setShuffleOptions)}
    </FormDialog>
  );
}

/** Add or edit one question (QUIZ-01). */
export function QuestionDialog({
  sectionId,
  quizId,
  existing,
  onClose,
  onSaved,
}: {
  sectionId: string;
  quizId: string;
  existing?: Question;
  onClose: () => void;
  onSaved: (q: Quiz) => void;
}) {
  const [type, setType] = useState<QuestionType>(existing?.type ?? "MCQ");
  const [text, setText] = useState(existing?.text ?? "");
  const [options, setOptions] = useState<string[]>(
    existing?.type === "MCQ" ? existing.options : ["", "", "", ""],
  );
  const [correct, setCorrect] = useState(existing?.correctIndex ?? 0);
  const [modelAnswer, setModelAnswer] = useState(existing?.modelAnswer ?? "");
  const [marks, setMarks] = useState(String(existing?.marks ?? 1));
  const submit = useSubmit();

  const filled = options.map((o) => o.trim());
  const mcqValid = filled.length >= 2 && filled.every(Boolean) && correct < filled.length;

  function save() {
    submit.run(async () => {
      const common = { text: text.trim(), marks: Number(marks) };
      const data: QuestionInput =
        type === "MCQ"
          ? { ...common, type, options: filled, correctIndex: correct }
          : type === "TRUE_FALSE"
            ? { ...common, type, correctIndex: correct === 1 ? 1 : 0 }
            : { ...common, type, modelAnswer: modelAnswer.trim() };
      onSaved(
        existing
          ? await quizzesApi.updateQuestion(sectionId, quizId, existing.id, data)
          : await quizzesApi.addQuestion(sectionId, quizId, data),
      );
    });
  }

  return (
    <FormDialog
      title={existing ? "Edit question" : "Add a question"}
      submitLabel={existing ? "Save" : "Add"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!text.trim() || !(Number(marks) > 0) || (type === "MCQ" && !mcqValid)}
    >
      <Select
        label="Type"
        name="type"
        value={type}
        onChange={(e) => {
          setType(e.target.value as QuestionType);
          setCorrect(0);
        }}
      >
        {(Object.keys(QUESTION_LABELS) as QuestionType[]).map((t) => (
          <option key={t} value={t}>
            {QUESTION_LABELS[t]}
          </option>
        ))}
      </Select>
      <Textarea
        label="Question"
        name="text"
        rows={3}
        maxLength={5000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={submit.fieldError("text")}
      />

      {type === "MCQ" && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">Options: select the right one</legend>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct"
                aria-label={`Option ${i + 1} is right`}
                checked={correct === i}
                onChange={() => setCorrect(i)}
                className="size-4 border-slate-300 text-brand-600 focus:ring-brand-600"
              />
              <input
                aria-label={`Option ${i + 1}`}
                value={o}
                maxLength={500}
                placeholder={`Option ${i + 1}`}
                onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
                className="block w-full rounded-md border-0 px-3 py-1.5 text-sm text-slate-900 ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-brand-600"
              />
              <Button
                type="button"
                variant="ghost"
                className="px-2 py-1"
                disabled={options.length <= 2}
                aria-label={`Remove option ${i + 1}`}
                onClick={() => {
                  setOptions(options.filter((_, j) => j !== i));
                  if (correct >= i && correct > 0) setCorrect(correct === i ? 0 : correct - 1);
                }}
              >
                ✕
              </Button>
            </div>
          ))}
          {options.length < 8 && (
            <Button type="button" variant="secondary" className="px-3 py-1" onClick={() => setOptions([...options, ""])}>
              Add option
            </Button>
          )}
          {submit.fieldError("options") && <p className="text-sm text-red-600">{submit.fieldError("options")}</p>}
        </fieldset>
      )}

      {type === "TRUE_FALSE" && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">The right answer</legend>
          <div className="flex gap-6">
            {["True", "False"].map((label, i) => (
              <label key={label} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="radio"
                  name="tf"
                  checked={correct === i}
                  onChange={() => setCorrect(i)}
                  className="size-4 border-slate-300 text-brand-600 focus:ring-brand-600"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {type === "SHORT_ANSWER" && (
        <Textarea
          label="Model answer (optional, only you see it)"
          name="modelAnswer"
          rows={2}
          maxLength={5000}
          value={modelAnswer}
          onChange={(e) => setModelAnswer(e.target.value)}
          hint="You grade short answers yourself after students submit."
        />
      )}

      <Input
        label="Marks"
        name="marks"
        type="number"
        min={0.5}
        step={0.5}
        inputMode="decimal"
        value={marks}
        onChange={(e) => setMarks(e.target.value)}
        error={submit.fieldError("marks")}
      />
    </FormDialog>
  );
}
