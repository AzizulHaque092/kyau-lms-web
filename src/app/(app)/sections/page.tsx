"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useUser } from "@/components/auth-provider";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { SemesterBadge } from "@/components/semester-badge";
import { Table, Td, Th } from "@/components/table";
import { Alert, Button, Card, FullPageSpinner, Input, Select } from "@/components/ui";
import { coursesApi, departmentsApi, sectionsApi, semestersApi } from "@/lib/academic";
import type { Course, Role, Semester } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

const TITLES: Record<Role, { title: string; intro: string }> = {
  SUPER_ADMIN: { title: "Sections", intro: "A section is one course taught in one semester. Open one to assign teachers and enroll students." },
  ADMIN: { title: "Sections", intro: "Sections of your department. Add one, then assign teachers and enroll students." },
  DEPT_HEAD: { title: "Sections", intro: "Sections of your department. Open one to assign teachers and enroll students." },
  TEACHER: { title: "My sections", intro: "The sections you teach." },
  STUDENT: { title: "My courses", intro: "The sections you are enrolled in." },
};

export default function SectionsPage() {
  const user = useUser();
  const isSuper = user.role === "SUPER_ADMIN";
  const canAdd = isSuper || user.role === "ADMIN";
  const semesters = useLoad(semestersApi.list, []);
  const departments = useLoad(() => (isSuper ? departmentsApi.list() : Promise.resolve([])), [isSuper]);

  // Until the user picks one: the current semester, or "" (all) if none is current;
  // null while semesters are still loading.
  const [picked, setSemesterId] = useState<string | null>(null);
  const defaultSemesterId = semesters.data ? (semesters.data.find((s) => s.isCurrent)?.id ?? "") : null;
  const semesterId = picked ?? defaultSemesterId;
  const [departmentId, setDepartmentId] = useState("");
  const [adding, setAdding] = useState(false);

  const sections = useLoad(
    () => (semesterId === null ? Promise.resolve(null) : sectionsApi.list({ semesterId, departmentId })),
    [semesterId, departmentId],
  );

  const { title, intro } = TITLES[user.role];
  const loadError = sections.error ?? semesters.error ?? departments.error;
  const list = sections.data;

  return (
    <div className="space-y-6">
      <title>{`${title} · KYAU LMS`}</title>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{intro}</p>
        </div>
        {canAdd && <Button onClick={() => setAdding(true)}>Add section</Button>}
      </div>

      {user.role === "STUDENT" && <JoinCard />}
      {loadError && <Alert>{loadError}</Alert>}

      <Card>
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label="Semester"
            name="semesterId"
            value={semesterId ?? ""}
            onChange={(e) => setSemesterId(e.target.value)}
          >
            <option value="">All semesters</option>
            {semesters.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.isCurrent ? " (current)" : ""}
              </option>
            ))}
          </Select>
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

        {!list ? (
          !loadError && <FullPageSpinner />
        ) : (
          <Table
            empty={list.length === 0 && emptyMessage(user.role)}
            head={
              <>
                <Th>Course</Th>
                <Th>Section</Th>
                <Th>Semester</Th>
                <Th>Teachers</Th>
                {user.role !== "STUDENT" && <Th>Students</Th>}
              </>
            }
          >
            {list.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <Td>
                  <Link href={`/sections/${s.id}`} className="block font-medium text-brand-700 hover:underline">
                    {s.course.code}
                  </Link>
                  <span className="text-slate-500">{s.course.title}</span>
                </Td>
                <Td className="font-medium">{s.name}</Td>
                <Td className="whitespace-nowrap">
                  <span className="mr-2">{s.semester.name}</span>
                  {!s.semester.isCurrent && <SemesterBadge semester={s.semester} />}
                </Td>
                <Td>
                  {s.teachers.length ? (
                    s.teachers.map((t) => t.name).join(", ")
                  ) : (
                    <span className="text-amber-700">Not assigned</span>
                  )}
                </Td>
                {user.role !== "STUDENT" && <Td>{s.studentCount}</Td>}
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {adding && semesters.data && (
        <AddSectionDialog
          semesters={semesters.data}
          defaultSemesterId={semesterId ?? ""}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}

function emptyMessage(role: Role) {
  if (role === "STUDENT") return "You aren't enrolled in any section for this semester. Ask your teacher for an enrollment code.";
  if (role === "TEACHER") return "You aren't assigned to any section for this semester.";
  return "No sections match.";
}

function JoinCard() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const submit = useSubmit();

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    submit.run(async () => {
      const section = await sectionsApi.join(code);
      router.push(`/sections/${section.id}`);
    });
  };

  return (
    <Card title="Join a section" description="Enter the enrollment code your teacher gave you.">
      <form onSubmit={join} className="flex flex-wrap items-start gap-3" noValidate>
        <Input
          label="Enrollment code"
          name="code"
          placeholder="K7QM-X9TA"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="w-48"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          error={submit.fieldError("code") ?? submit.summary ?? undefined}
        />
        <Button type="submit" className="mt-6" loading={submit.busy} disabled={!code.trim()}>
          Join
        </Button>
      </form>
    </Card>
  );
}

function AddSectionDialog({
  semesters,
  defaultSemesterId,
  onClose,
}: {
  semesters: Semester[];
  defaultSemesterId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const open = semesters.filter((s) => !s.isPast);
  // A Department Admin adds sections for their own department's courses only.
  const user = useUser();
  const departmentId = user.role === "SUPER_ADMIN" ? undefined : (user.departmentId ?? undefined);
  const courses = useLoad(() => coursesApi.list({ departmentId }), [departmentId]);
  const [form, setForm] = useState({
    courseId: "",
    semesterId: open.some((s) => s.id === defaultSemesterId) ? defaultSemesterId : (open[0]?.id ?? ""),
    name: "A",
  });
  const submit = useSubmit();
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const courseId = form.courseId || courses.data?.[0]?.id || "";
  const save = () =>
    submit.run(async () => {
      const section = await sectionsApi.create({ ...form, courseId, name: form.name.trim() });
      router.push(`/sections/${section.id}`);
    });

  return (
    <FormDialog
      title="Add section"
      submitLabel="Add section"
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary ?? courses.error}
      disabled={!courseId || !form.semesterId || !form.name.trim()}
    >
      {open.length === 0 && <Alert tone="info">Add a semester first. Sections can&apos;t be added to semesters that have ended.</Alert>}
      {courses.data?.length === 0 && <Alert tone="info">Add a course first.</Alert>}
      <Select label="Course" name="courseId" value={courseId} onChange={set("courseId")} error={submit.fieldError("courseId")}>
        {courses.data?.map((c: Course) => (
          <option key={c.id} value={c.id}>
            {c.code} · {c.title}
          </option>
        ))}
      </Select>
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
        <Select label="Semester" name="semesterId" value={form.semesterId} onChange={set("semesterId")} error={submit.fieldError("semesterId")}>
          {open.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Input label="Section" name="name" placeholder="A" value={form.name} onChange={set("name")} error={submit.fieldError("name")} />
      </div>
    </FormDialog>
  );
}
