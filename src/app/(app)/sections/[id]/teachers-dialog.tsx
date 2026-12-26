"use client";

import { useEffect, useState } from "react";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Button, Input } from "@/components/ui";
import { sectionsApi, teachersApi } from "@/lib/academic";
import type { Person, Section, Teacher } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

/** Pick the section's teachers (ACAD-02). Saving replaces the whole list. */
export function TeachersDialog({ section, onClose, onSaved }: { section: Section; onClose: () => void; onSaved: () => void }) {
  const [selected, setSelected] = useState<Person[]>(section.teachers);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const submit = useSubmit();

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  const found = useLoad(() => teachersApi.find(query), [query]);

  const chosen = new Set(selected.map((t) => t.id));
  const add = (t: Teacher) => setSelected((list) => [...list, t]);
  const remove = (id: string) => setSelected((list) => list.filter((t) => t.id !== id));

  return (
    <FormDialog
      title={`Teachers of ${section.course.code} ${section.name}`}
      submitLabel="Save teachers"
      onClose={onClose}
      onSubmit={() =>
        submit.run(async () => {
          await sectionsApi.setTeachers(section.id, [...chosen]);
          onSaved();
        })
      }
      busy={submit.busy}
      summary={submit.summary ?? found.error}
    >
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Assigned</p>
        {selected.length === 0 ? (
          <p className="text-sm text-slate-500">Nobody yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-md ring-1 ring-slate-200">
            {selected.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium text-slate-900">{t.name}</span> <span className="text-slate-500">{t.email}</span>
                </span>
                <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => remove(t.id)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Input
        label="Find a teacher"
        name="teacherSearch"
        type="search"
        placeholder="Name, email or ID (any department)"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-md ring-1 ring-slate-200">
        {found.data?.filter((t) => !chosen.has(t.id)).map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-medium text-slate-900">{t.name}</span>{" "}
              <span className="text-slate-500">
                {t.department && `${t.department} · `}
                {t.universityId ?? t.email}
              </span>
            </span>
            <Button type="button" variant="secondary" className="px-2 py-1" onClick={() => add(t)}>
              Add
            </Button>
          </li>
        ))}
        {found.data?.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">No active teacher matches.</li>}
      </ul>
    </FormDialog>
  );
}
