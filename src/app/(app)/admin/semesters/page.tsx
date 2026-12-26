"use client";

import { useState } from "react";
import { useUser } from "@/components/auth-provider";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Actions, ActionsHead, Table, Td, Th } from "@/components/table";
import { Alert, Button, Card, FullPageSpinner, Input } from "@/components/ui";
import { semestersApi } from "@/lib/academic";
import { errorMessage } from "@/lib/api";
import { formatDay } from "@/lib/format";
import type { Semester } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { SemesterBadge } from "@/components/semester-badge";

export default function SemestersPage() {
  if (useUser().role !== "SUPER_ADMIN") return <Alert>Only the Super Admin can manage semesters.</Alert>;
  return <Semesters />;
}

function Semesters() {
  const semesters = useLoad(semestersApi.list, []);
  const [editing, setEditing] = useState<Semester | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(semester: Semester, action: "current" | "delete") {
    const question =
      action === "current"
        ? `Make ${semester.name} the current semester? Every semester that started before it becomes read-only.`
        : `Delete ${semester.name}?`;
    if (!confirm(question)) return;
    setBusyId(semester.id);
    setNotice(null);
    setError(null);
    try {
      if (action === "current") await semestersApi.makeCurrent(semester.id);
      else await semestersApi.remove(semester.id);
      setNotice(action === "current" ? `${semester.name} is now the current semester.` : `${semester.name} was deleted.`);
      semesters.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const list = semesters.data;
  const loadError = semesters.error;

  return (
    <div className="space-y-6">
      <title>Semesters · KYAU LMS</title>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Semesters</h1>
          <p className="mt-1 text-sm text-slate-500">
            One semester is current. Semesters that started before it are read-only.
          </p>
        </div>
        <Button onClick={() => setEditing("new")}>Add semester</Button>
      </div>

      {list && list.length > 0 && !list.some((s) => s.isCurrent) && (
        <Alert tone="info">No semester is current yet. Mark one as current so teachers and students know which one is running.</Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {(error ?? loadError) && <Alert>{error ?? loadError}</Alert>}

      <Card>
        {!list ? (
          !loadError && <FullPageSpinner />
        ) : (
          <Table
            empty={list.length === 0 && "No semesters yet."}
            head={
              <>
                <Th>Semester</Th>
                <Th>Starts</Th>
                <Th>Ends</Th>
                <Th>Status</Th>
                <ActionsHead />
              </>
            }
          >
            {list.map((s) => (
              <tr key={s.id} className={s.isPast ? "text-slate-500" : undefined}>
                <Td className="font-medium text-slate-900">{s.name}</Td>
                <Td className="whitespace-nowrap">{formatDay(s.startDate)}</Td>
                <Td className="whitespace-nowrap">{formatDay(s.endDate)}</Td>
                <Td>
                  <SemesterBadge semester={s} />
                </Td>
                <Actions>
                  {!s.isCurrent && (
                    <Button variant="ghost" className="px-2 py-1" loading={busyId === s.id} onClick={() => act(s, "current")}>
                      Make current
                    </Button>
                  )}
                  {!s.isPast && (
                    <>
                      <Button variant="ghost" className="px-2 py-1" onClick={() => setEditing(s)}>
                        Edit
                      </Button>
                      <Button variant="ghost" className="px-2 py-1" disabled={busyId === s.id} onClick={() => act(s, "delete")}>
                        Delete
                      </Button>
                    </>
                  )}
                </Actions>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {editing && (
        <SemesterDialog
          semester={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(s, created) => {
            setEditing(null);
            setError(null);
            setNotice(`${s.name} was ${created ? "added" : "updated"}.`);
            semesters.reload();
          }}
        />
      )}
    </div>
  );
}

function SemesterDialog({
  semester,
  onClose,
  onSaved,
}: {
  semester: Semester | null;
  onClose: () => void;
  onSaved: (s: Semester, created: boolean) => void;
}) {
  const [form, setForm] = useState({
    name: semester?.name ?? "",
    startDate: semester?.startDate ?? "",
    endDate: semester?.endDate ?? "",
  });
  const submit = useSubmit();
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const save = () =>
    submit.run(async () => {
      const data = { ...form, name: form.name.trim() };
      const { semester: s } = semester ? await semestersApi.update(semester.id, data) : await semestersApi.create(data);
      onSaved(s, !semester);
    });

  return (
    <FormDialog
      title={semester ? `Edit ${semester.name}` : "Add semester"}
      submitLabel={semester ? "Save changes" : "Add semester"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={!form.name.trim() || !form.startDate || !form.endDate}
    >
      <Input label="Name" name="name" placeholder="Spring 2027" value={form.name} onChange={set("name")} error={submit.fieldError("name")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Starts" name="startDate" type="date" value={form.startDate} onChange={set("startDate")} error={submit.fieldError("startDate")} />
        <Input label="Ends" name="endDate" type="date" value={form.endDate} onChange={set("endDate")} error={submit.fieldError("endDate")} />
      </div>
    </FormDialog>
  );
}
