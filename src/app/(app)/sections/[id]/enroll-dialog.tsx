"use client";

import { useState } from "react";
import { useUser } from "@/components/auth-provider";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { sectionsApi } from "@/lib/academic";
import { ApiError } from "@/lib/api";
import type { Section } from "@/lib/types";

const MAX = 500;

/** Bulk enrollment (ACAD-03): paste a column of university IDs or emails from the class list. */
export function EnrollDialog({
  section,
  onClose,
  onEnrolled,
}: {
  section: Section;
  onClose: () => void;
  onEnrolled: (result: { enrolled: number; alreadyEnrolled: number }) => void;
}) {
  const [text, setText] = useState("");
  const user = useUser();
  const canCreateUsers = user.role === "SUPER_ADMIN" || user.role === "ADMIN";
  const submit = useSubmit();
  // IDs and emails never contain spaces, commas or semicolons.
  const entries = text.split(/[\s,;]+/).filter(Boolean);
  const rows = submit.error instanceof ApiError ? submit.error.rows : undefined;

  return (
    <FormDialog
      title={`Enroll students in ${section.course.code} ${section.name}`}
      submitLabel={entries.length ? `Enroll ${entries.length}` : "Enroll"}
      onClose={onClose}
      onSubmit={() =>
        submit.run(async () => {
          onEnrolled(await sectionsApi.enroll(section.id, entries));
        })
      }
      busy={submit.busy}
      summary={submit.summary}
      disabled={entries.length === 0 || entries.length > MAX}
    >
      {rows && (
        <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md bg-red-50 px-3.5 py-2.5 text-sm text-red-800 ring-1 ring-red-200">
          {rows.map((r) => (
            <li key={r.row}>
              <span className="font-mono font-medium">{r.field}</span>: {r.message}
            </li>
          ))}
        </ul>
      )}
      <div>
        <label htmlFor="students" className="mb-1 block text-sm font-medium text-slate-700">
          University IDs or emails
        </label>
        <textarea
          id="students"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"CSE-0001\nCSE-0002\nrahim@kyau.edu.bd"}
          className="block w-full rounded-md border-0 px-3 py-2 font-mono text-sm text-slate-900 ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:ring-brand-600"
        />
        <p className="mt-1 text-xs text-slate-500">
          One per line, or paste a column from Excel. Up to {MAX} at a time. If any entry is wrong, nobody is enrolled;
          students already in the section are skipped. {canCreateUsers
            ? "Create missing accounts on the Users page first."
            : "Students need an LMS account first; ask the department's admin to create missing ones."}
        </p>
      </div>
    </FormDialog>
  );
}
