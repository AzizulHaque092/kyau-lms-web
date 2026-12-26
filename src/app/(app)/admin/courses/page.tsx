"use client";

import { useEffect, useState } from "react";
import { useUser } from "@/components/auth-provider";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Actions, ActionsHead, Table, Td, Th } from "@/components/table";
import { Alert, Button, Card, FullPageSpinner, Input, Select } from "@/components/ui";
import { coursesApi, departmentsApi, programsApi } from "@/lib/academic";
import { errorMessage } from "@/lib/api";
import type { Course, Program } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export default function CoursesPage() {
  const role = useUser().role;
  if (role !== "SUPER_ADMIN" && role !== "ADMIN") return <Alert>Only admins can manage courses.</Alert>;
  return <Courses />;
}

function Courses() {
  const me = useUser();
  const isSuper = me.role === "SUPER_ADMIN";
  // A Department Admin works on their own department's courses only.
  const ownDepartmentId = isSuper ? undefined : (me.departmentId ?? undefined);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setDepartmentId] = useState("");
  const departmentId = ownDepartmentId ?? picked;
  const [editing, setEditing] = useState<Course | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const departments = useLoad(departmentsApi.list, []);
  const programs = useLoad(() => programsApi.list(ownDepartmentId), [ownDepartmentId]);
  const courses = useLoad(() => coursesApi.list({ departmentId, search: query }), [departmentId, query]);

  async function remove(course: Course) {
    if (!confirm(`Delete ${course.code} ${course.title}?`)) return;
    setNotice(null);
    setError(null);
    try {
      await coursesApi.remove(course.id);
      setNotice(`${course.code} was deleted.`);
      courses.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const loadError = courses.error ?? programs.error ?? departments.error;

  return (
    <div className="space-y-6">
      <title>Courses · KYAU LMS</title>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Courses</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isSuper ? "The course catalogue." : "Your department's courses."} Each semester, a course is taught in one or
            more sections.
          </p>
        </div>
        <Button onClick={() => setEditing("new")} disabled={!programs.data?.length}>
          Add course
        </Button>
      </div>

      {programs.data?.length === 0 && (
        <Alert tone="info">{isSuper ? "Add a department and a program" : "Add a program"} before adding courses.</Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {(error ?? loadError) && <Alert>{error ?? loadError}</Alert>}

      <Card>
        <div className={`mb-5 grid gap-3 ${isSuper ? "sm:grid-cols-[1fr_auto]" : ""}`}>
          <Input
            label="Search"
            name="search"
            type="search"
            placeholder="Code or title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {isSuper && (
            <Select label="Department" name="departmentId" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              <option value="">All departments</option>
              {departments.data?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code}
                </option>
              ))}
            </Select>
          )}
        </div>

        {!courses.data ? (
          !loadError && <FullPageSpinner />
        ) : (
          <Table
            empty={courses.data.length === 0 && "No courses match."}
            head={
              <>
                <Th>Code</Th>
                <Th>Title</Th>
                <Th>Credits</Th>
                <Th>Program</Th>
                <Th>Sections</Th>
                <ActionsHead />
              </>
            }
          >
            {courses.data.map((c) => (
              <tr key={c.id}>
                <Td className="whitespace-nowrap font-medium text-slate-900">{c.code}</Td>
                <Td>{c.title}</Td>
                <Td>{c.credits}</Td>
                <Td className="text-slate-500">{c.program.name}</Td>
                <Td>{c.sectionCount}</Td>
                <Actions>
                  <Button variant="ghost" className="px-2 py-1" onClick={() => setEditing(c)}>
                    Edit
                  </Button>
                  <Button variant="ghost" className="px-2 py-1" onClick={() => remove(c)}>
                    Delete
                  </Button>
                </Actions>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {editing && programs.data && (
        <CourseDialog
          course={editing === "new" ? null : editing}
          programs={programs.data}
          onClose={() => setEditing(null)}
          onSaved={(c, created) => {
            setEditing(null);
            setError(null);
            setNotice(`${c.code} was ${created ? "added" : "updated"}.`);
            courses.reload();
          }}
        />
      )}
    </div>
  );
}

function CourseDialog({
  course,
  programs,
  onClose,
  onSaved,
}: {
  course: Course | null;
  programs: Program[];
  onClose: () => void;
  onSaved: (c: Course, created: boolean) => void;
}) {
  const [form, setForm] = useState({
    programId: course?.program.id ?? programs[0]?.id ?? "",
    code: course?.code ?? "",
    title: course?.title ?? "",
    credits: course ? String(course.credits) : "3",
  });
  const submit = useSubmit();
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  // Group programs by department in the picker.
  const byDepartment = new Map<string, Program[]>();
  for (const p of programs) byDepartment.set(p.department.code, [...(byDepartment.get(p.department.code) ?? []), p]);

  const save = () =>
    submit.run(async () => {
      const data = { programId: form.programId, code: form.code.trim(), title: form.title.trim(), credits: Number(form.credits) };
      const { course: c } = course ? await coursesApi.update(course.id, data) : await coursesApi.create(data);
      onSaved(c, !course);
    });

  return (
    <FormDialog
      title={course ? `Edit ${course.code}` : "Add course"}
      submitLabel={course ? "Save changes" : "Add course"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!form.code.trim() || !form.title.trim() || !form.programId}
    >
      <Select label="Program" name="programId" value={form.programId} onChange={set("programId")} error={submit.fieldError("programId")}>
        {[...byDepartment].map(([code, list]) => (
          <optgroup key={code} label={code}>
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
        <Input label="Code" name="code" placeholder="CSE-311" value={form.code} onChange={set("code")} error={submit.fieldError("code")} />
        <Input
          label="Credits"
          name="credits"
          type="number"
          min={0.5}
          max={12}
          step={0.5}
          value={form.credits}
          onChange={set("credits")}
          error={submit.fieldError("credits")}
        />
      </div>
      <Input label="Title" name="title" placeholder="Database Systems" value={form.title} onChange={set("title")} error={submit.fieldError("title")} />
    </FormDialog>
  );
}
