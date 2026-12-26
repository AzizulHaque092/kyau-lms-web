"use client";

import Link from "next/link";
import { useState } from "react";
import { useUser } from "@/components/auth-provider";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Actions, ActionsHead, Table, Td, Th } from "@/components/table";
import { Alert, Button, Card, FullPageSpinner, Input, Select } from "@/components/ui";
import { departmentsApi, facultiesApi, programsApi } from "@/lib/academic";
import { errorMessage } from "@/lib/api";
import type { Department, Faculty, Program } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { GenerateDialog } from "./generate-dialog";

// Super Admin: departments and every program. Department Admin: their own department's programs.
export default function DepartmentsPage() {
  const role = useUser().role;
  if (role !== "SUPER_ADMIN" && role !== "ADMIN") return <Alert>Only admins can manage programs.</Alert>;
  return <Departments />;
}

function Departments() {
  const me = useUser();
  const isSuper = me.role === "SUPER_ADMIN";
  const ownDepartmentId = isSuper ? undefined : (me.departmentId ?? undefined);

  const departments = useLoad(departmentsApi.list, []);
  const faculties = useLoad(facultiesApi.list, []);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | "new" | null>(null);
  const [generating, setGenerating] = useState(false);
  const programs = useLoad(() => programsApi.list(ownDepartmentId), [ownDepartmentId]);
  const [editingDepartment, setEditingDepartment] = useState<Department | "new" | null>(null);
  const [editingProgram, setEditingProgram] = useState<Program | "new" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = () => {
    departments.reload();
    faculties.reload();
    programs.reload();
  };

  async function remove(kind: "faculty" | "department" | "program", item: { id: string; name: string }) {
    if (!confirm(`Delete ${item.name}?`)) return;
    setNotice(null);
    setError(null);
    try {
      await { faculty: facultiesApi, department: departmentsApi, program: programsApi }[kind].remove(item.id);
      setNotice(`${item.name} was deleted.`);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const saved = (message: string) => {
    setEditingFaculty(null);
    setEditingDepartment(null);
    setEditingProgram(null);
    setError(null);
    setNotice(message);
    reload();
  };

  const loadError = departments.error ?? programs.error ?? (isSuper ? faculties.error : null);
  // Departments a program may be added to.
  const programDepartments = (departments.data ?? []).filter((d) => isSuper || d.id === me.departmentId);
  const ownDepartment = departments.data?.find((d) => d.id === me.departmentId);

  return (
    <div className="space-y-6">
      <title>{`${isSuper ? "Departments" : "Programs"} · KYAU LMS`}</title>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {isSuper ? "Faculties, departments and programs" : `Programs${ownDepartment ? ` of ${ownDepartment.code}` : ""}`}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isSuper
            ? "Each faculty has departments, each department offers programs, and each program has courses. Something still in use can't be deleted."
            : "The programs your department offers. Courses belong to a program."}
        </p>
      </div>

      {!isSuper && !me.departmentId && (
        <Alert>Your account isn&apos;t linked to a department. Ask a Super Admin to set it on the Users page.</Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {(error ?? loadError) && <Alert>{error ?? loadError}</Alert>}

      {isSuper && (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Faculties</h2>
              <p className="mt-1 text-sm text-slate-500">
                Set up KYAU&apos;s faculties, departments and programs in one go with Generate from KYAU.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditingFaculty("new")}>
                Add faculty
              </Button>
              <Button onClick={() => setGenerating(true)}>Generate from KYAU</Button>
            </div>
          </div>
          {!faculties.data ? (
            !loadError && <FullPageSpinner />
          ) : (
            <Table
              empty={faculties.data.length === 0 && "No faculties yet."}
              head={
                <>
                  <Th>Code</Th>
                  <Th>Name</Th>
                  <Th>Departments</Th>
                  <ActionsHead />
                </>
              }
            >
              {faculties.data.map((f) => (
                <tr key={f.id}>
                  <Td className="font-medium text-slate-900">{f.code}</Td>
                  <Td>{f.name}</Td>
                  <Td>{f.departmentCount}</Td>
                  <Actions>
                    <Button variant="ghost" className="px-2 py-1" onClick={() => setEditingFaculty(f)}>
                      Edit
                    </Button>
                    <Button variant="ghost" className="px-2 py-1" onClick={() => remove("faculty", f)}>
                      Delete
                    </Button>
                  </Actions>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}

      {isSuper && (
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Departments</h2>
              <p className="mt-1 text-sm text-slate-500">
                Heads and Department Admins are chosen on the{" "}
                <Link href="/admin/users" className="font-medium text-brand-700 hover:underline">
                  Users
                </Link>{" "}
                page, by giving someone that role in the department.
              </p>
            </div>
            <Button onClick={() => setEditingDepartment("new")}>Add department</Button>
          </div>
          {!departments.data ? (
            !loadError && <FullPageSpinner />
          ) : (
            <Table
              empty={departments.data.length === 0 && "No departments yet."}
              head={
                <>
                  <Th>Code</Th>
                  <Th>Name</Th>
                  <Th>Faculty</Th>
                  <Th>Head</Th>
                  <Th>Department admins</Th>
                  <Th>Programs</Th>
                  <Th>Users</Th>
                  <ActionsHead />
                </>
              }
            >
              {departments.data.map((d) => (
                <tr key={d.id}>
                  <Td className="font-medium text-slate-900">{d.code}</Td>
                  <Td>{d.name}</Td>
                  <Td>{d.faculty?.code ?? <span className="text-slate-400">None</span>}</Td>
                  <Td>{d.head?.name ?? <span className="text-slate-400">Not set</span>}</Td>
                  <Td>
                    {d.admins.length ? d.admins.map((a) => a.name).join(", ") : <span className="text-slate-400">None</span>}
                  </Td>
                  <Td>{d.programCount}</Td>
                  <Td>{d.memberCount}</Td>
                  <Actions>
                    <Button variant="ghost" className="px-2 py-1" onClick={() => setEditingDepartment(d)}>
                      Edit
                    </Button>
                    <Button variant="ghost" className="px-2 py-1" onClick={() => remove("department", d)}>
                      Delete
                    </Button>
                  </Actions>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">Programs</h2>
          <Button onClick={() => setEditingProgram("new")} disabled={programDepartments.length === 0}>
            Add program
          </Button>
        </div>
        {!programs.data ? (
          !loadError && <FullPageSpinner />
        ) : (
          <Table
            empty={programs.data.length === 0 && (isSuper ? "No programs yet. Add a department first." : "No programs yet.")}
            head={
              <>
                <Th>Program</Th>
                {isSuper && <Th>Department</Th>}
                <Th>Courses</Th>
                <ActionsHead />
              </>
            }
          >
            {programs.data.map((p) => (
              <tr key={p.id}>
                <Td className="font-medium text-slate-900">{p.name}</Td>
                {isSuper && <Td>{p.department.code}</Td>}
                <Td>{p.courseCount}</Td>
                <Actions>
                  <Button variant="ghost" className="px-2 py-1" onClick={() => setEditingProgram(p)}>
                    Edit
                  </Button>
                  <Button variant="ghost" className="px-2 py-1" onClick={() => remove("program", p)}>
                    Delete
                  </Button>
                </Actions>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {editingFaculty && (
        <FacultyDialog
          faculty={editingFaculty === "new" ? null : editingFaculty}
          onClose={() => setEditingFaculty(null)}
          onSaved={(f, created) => saved(`${f.name} was ${created ? "added" : "updated"}.`)}
        />
      )}
      {generating && (
        <GenerateDialog
          onClose={() => setGenerating(false)}
          onDone={() => {
            setGenerating(false);
            reload();
          }}
        />
      )}
      {editingDepartment && (
        <DepartmentDialog
          department={editingDepartment === "new" ? null : editingDepartment}
          faculties={faculties.data ?? []}
          onClose={() => setEditingDepartment(null)}
          onSaved={(d, created) => saved(`${d.name} was ${created ? "added" : "updated"}.`)}
        />
      )}
      {editingProgram && (
        <ProgramDialog
          program={editingProgram === "new" ? null : editingProgram}
          departments={programDepartments}
          onClose={() => setEditingProgram(null)}
          onSaved={(p, created) => saved(`${p.name} was ${created ? "added" : "updated"}.`)}
        />
      )}
    </div>
  );
}

function FacultyDialog({
  faculty,
  onClose,
  onSaved,
}: {
  faculty: Faculty | null;
  onClose: () => void;
  onSaved: (f: Faculty, created: boolean) => void;
}) {
  const [form, setForm] = useState({ name: faculty?.name ?? "", code: faculty?.code ?? "" });
  const submit = useSubmit();
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const save = () =>
    submit.run(async () => {
      const data = { name: form.name.trim(), code: form.code.trim() };
      const { faculty: f } = faculty ? await facultiesApi.update(faculty.id, data) : await facultiesApi.create(data);
      onSaved(f, !faculty);
    });

  return (
    <FormDialog
      title={faculty ? `Edit ${faculty.code}` : "Add faculty"}
      submitLabel={faculty ? "Save changes" : "Add faculty"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!form.name.trim() || !form.code.trim()}
    >
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <Input label="Code" name="code" placeholder="FSE" value={form.code} onChange={set("code")} error={submit.fieldError("code")} />
        <Input
          label="Name"
          name="name"
          placeholder="Faculty of Science & Engineering"
          value={form.name}
          onChange={set("name")}
          error={submit.fieldError("name")}
        />
      </div>
    </FormDialog>
  );
}

function DepartmentDialog({
  department,
  faculties,
  onClose,
  onSaved,
}: {
  department: Department | null;
  faculties: Faculty[];
  onClose: () => void;
  onSaved: (d: Department, created: boolean) => void;
}) {
  const [form, setForm] = useState({
    name: department?.name ?? "",
    code: department?.code ?? "",
    facultyId: department?.faculty?.id ?? "",
  });
  const submit = useSubmit();
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const save = () =>
    submit.run(async () => {
      const data = { name: form.name.trim(), code: form.code.trim(), facultyId: form.facultyId || null };
      const { department: d } = department
        ? await departmentsApi.update(department.id, data)
        : await departmentsApi.create(data);
      onSaved(d, !department);
    });

  return (
    <FormDialog
      title={department ? `Edit ${department.code}` : "Add department"}
      submitLabel={department ? "Save changes" : "Add department"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!form.name.trim() || !form.code.trim()}
    >
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <Input label="Code" name="code" placeholder="CSE" value={form.code} onChange={set("code")} error={submit.fieldError("code")} />
        <Input
          label="Name"
          name="name"
          placeholder="Computer Science and Engineering"
          value={form.name}
          onChange={set("name")}
          error={submit.fieldError("name")}
        />
      </div>
      <Select label="Faculty" name="facultyId" value={form.facultyId} onChange={set("facultyId")} error={submit.fieldError("facultyId")}>
        <option value="">None</option>
        {faculties.map((f) => (
          <option key={f.id} value={f.id}>
            {f.code} · {f.name}
          </option>
        ))}
      </Select>
    </FormDialog>
  );
}

function ProgramDialog({
  program,
  departments,
  onClose,
  onSaved,
}: {
  program: Program | null;
  departments: Department[];
  onClose: () => void;
  onSaved: (p: Program, created: boolean) => void;
}) {
  const [departmentId, setDepartmentId] = useState(program?.department.id ?? departments[0]?.id ?? "");
  const [name, setName] = useState(program?.name ?? "");
  const submit = useSubmit();

  const save = () =>
    submit.run(async () => {
      const data = { departmentId, name: name.trim() };
      const { program: p } = program ? await programsApi.update(program.id, data) : await programsApi.create(data);
      onSaved(p, !program);
    });

  return (
    <FormDialog
      title={program ? `Edit ${program.name}` : "Add program"}
      submitLabel={program ? "Save changes" : "Add program"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!name.trim() || !departmentId}
    >
      {departments.length > 1 && (
        <Select
          label="Department"
          name="departmentId"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          error={submit.fieldError("departmentId")}
        >
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} · {d.name}
            </option>
          ))}
        </Select>
      )}
      <Input
        label="Program name"
        name="name"
        placeholder="B.Sc. in Computer Science and Engineering"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={submit.fieldError("name")}
      />
    </FormDialog>
  );
}
