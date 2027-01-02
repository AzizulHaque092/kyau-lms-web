"use client";

import { useState } from "react";
import { CredentialCard } from "@/components/credentials";
import { Dialog } from "@/components/dialog";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Button, Input } from "@/components/ui";
import { sectionsApi } from "@/lib/academic";
import type { AdminUser, Section } from "@/lib/types";

/** A teacher creates an account for a student who has none; they are enrolled in the section at once. */
export function NewStudentDialog({
  section,
  onClose,
  onAdded,
}: {
  section: Section;
  onClose: () => void;
  onAdded: (name: string) => void;
}) {
  const [form, setForm] = useState({ name: "", email: "", universityId: "", phone: "" });
  const [created, setCreated] = useState<{ user: AdminUser; temporaryPassword: string } | null>(null);
  const submit = useSubmit();
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  if (created) {
    const done = () => onAdded(created.user.name);
    return (
      <Dialog title={`${created.user.name} was added`} onClose={done}>
        <CredentialCard
          credential={{ ...created.user, temporaryPassword: created.temporaryPassword }}
          ifLost="ask the department's admin for a new one."
        />
        <div className="flex justify-end pt-4">
          <Button onClick={done}>Done</Button>
        </div>
      </Dialog>
    );
  }

  return (
    <FormDialog
      title={`Add a new student to ${section.course.code} ${section.name}`}
      submitLabel="Add student"
      onClose={onClose}
      onSubmit={() =>
        submit.run(async () => {
          setCreated(
            await sectionsApi.addNewStudent(section.id, {
              name: form.name.trim(),
              email: form.email.trim(),
              universityId: form.universityId.trim() || null,
              phone: form.phone.replace(/[\s-]/g, "") || null,
            }),
          );
        })
      }
      busy={submit.busy}
      summary={submit.summary}
      disabled={!form.name.trim() || !form.email.trim()}
    >
      <p className="text-sm text-slate-600">
        For a student without an LMS account. It is created in {section.department.name}. If they already have one, use
        Enroll students.
      </p>
      <Input label="Full name" name="name" required value={form.name} onChange={set("name")} error={submit.fieldError("name")} />
      <Input label="Email" name="email" type="email" required value={form.email} onChange={set("email")} error={submit.fieldError("email")} />
      <Input
        label="University ID"
        name="universityId"
        placeholder="CSE-0001"
        value={form.universityId}
        onChange={set("universityId")}
        error={submit.fieldError("universityId")}
      />
      <Input
        label="Phone (optional)"
        name="phone"
        type="tel"
        placeholder="01700000000"
        value={form.phone}
        onChange={set("phone")}
        error={submit.fieldError("phone")}
      />
    </FormDialog>
  );
}
