"use client";

import { useState } from "react";
import { FileList } from "@/components/assignments";
import { useNow } from "@/components/classes";
import { Alert, Button, Card, Textarea } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { type Assignment, assignmentsApi, formatMarks, MAX_SUBMISSION_FILES } from "@/lib/assignments";
import { FILE_ACCEPT, MAX_FILE_MB } from "@/lib/content";
import { formatDateTime, formatSize } from "@/lib/format";
import type { Section } from "@/lib/types";

/** A student's own submission: submit, resubmit until the deadline, and see the grade once released. */
export function MySubmissionCard({
  section,
  assignment: a,
  onSubmitted,
}: {
  section: Section;
  assignment: Assignment;
  onSubmitted: () => void;
}) {
  const mine = a.mySubmission ?? null;
  const canSubmit = a.isOpen && !section.readOnly && !mine?.isGraded;
  const [editing, setEditing] = useState(!mine);
  const [text, setText] = useState(mine?.text ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tooBig = files.find((f) => f.size > MAX_FILE_MB * 1024 * 1024);
  const tooMany = files.length > MAX_SUBMISSION_FILES;
  const now = useNow();
  const late = now > new Date(a.dueAt).getTime();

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

  function submit() {
    if (mine && !confirm("Replace your earlier submission? Its text and files will be replaced by these.")) return;
    run("submit", async () => {
      await assignmentsApi.submit(section.id, a.id, text.trim(), files);
      setFiles([]);
      setEditing(false);
      onSubmitted();
      return mine ? "Your submission was replaced." : "Submitted.";
    });
  }

  return (
    <Card>
      <h2 className="mb-3 text-base font-semibold text-slate-900">Your submission</h2>
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      {mine && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Submitted {formatDateTime(mine.submittedAt)}
            {mine.isLate && <span className="font-medium text-red-600"> · late</span>}
          </p>
          {mine.text && <p className="whitespace-pre-line rounded-md bg-slate-50 p-3 text-sm text-slate-800">{mine.text}</p>}
          {mine.files.length > 0 && (
            <FileList
              files={mine.files}
              busy={busy}
              onDownload={(f) => run(`download-${f.id}`, () => assignmentsApi.downloadSubmissionFile(section.id, a.id, f))}
            />
          )}
          {mine.marks != null ? (
            <div className="rounded-md bg-emerald-50 p-4">
              <p className="text-lg font-semibold text-emerald-800">
                {formatMarks(mine.marks)} / {formatMarks(a.totalMarks)}
              </p>
              {mine.feedback && <p className="mt-1 whitespace-pre-line text-sm text-emerald-900">{mine.feedback}</p>}
              {mine.gradedBy && <p className="mt-2 text-xs text-emerald-700">Graded by {mine.gradedBy.name}</p>}
            </div>
          ) : (
            mine.isGraded && <p className="text-sm text-slate-600">Graded. Your marks will appear when your teacher releases them.</p>
          )}
        </div>
      )}

      {!mine && !canSubmit && (
        <p className="text-sm text-slate-600">
          {section.readOnly ? "This semester has ended." : "The deadline has passed and late work isn't accepted."}
        </p>
      )}

      {canSubmit && !editing && (
        <Button variant="secondary" className="mt-4" onClick={() => setEditing(true)}>
          Resubmit
        </Button>
      )}

      {canSubmit && editing && (
        <form
          className={`space-y-4 ${mine ? "mt-6 border-t border-slate-100 pt-4" : ""}`}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {late && <Alert tone="info">The deadline has passed. Your work will be accepted but marked late.</Alert>}
          <Textarea
            label="Answer (optional if you attach files)"
            name="text"
            rows={6}
            maxLength={50_000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div>
            <label htmlFor="files" className="mb-1 block text-sm font-medium text-slate-700">
              Files
            </label>
            <input
              id="files"
              type="file"
              multiple
              accept={FILE_ACCEPT}
              onChange={(e) => setFiles([...(e.target.files ?? [])])}
              className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-800 hover:file:bg-slate-200"
            />
            {files.length > 0 && (
              <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
                {files.map((f) => (
                  <li key={`${f.name}-${f.size}`}>
                    {f.name} · {formatSize(f.size)}
                  </li>
                ))}
              </ul>
            )}
            <p className={`mt-1 text-xs ${tooBig || tooMany ? "text-red-600" : "text-slate-500"}`}>
              {tooBig
                ? `${tooBig.name} is too large: the limit is ${MAX_FILE_MB} MB per file.`
                : tooMany
                  ? `Choose at most ${MAX_SUBMISSION_FILES} files.`
                  : `Up to ${MAX_SUBMISSION_FILES} files, ${MAX_FILE_MB} MB each.`}
              {mine && " Resubmitting replaces your earlier files: attach them again if you still need them."}
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={busy === "submit"} disabled={(!text.trim() && files.length === 0) || !!tooBig || tooMany}>
              {mine ? "Replace submission" : "Submit"}
            </Button>
            {mine && (
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </Card>
  );
}
