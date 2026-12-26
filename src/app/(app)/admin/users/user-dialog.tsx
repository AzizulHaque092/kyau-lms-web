"use client";

import { useState } from "react";
import { CredentialCard } from "@/components/credentials";
import { Dialog } from "@/components/dialog";
import { Alert, Button, Input, Select } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { usersApi, type UserInput } from "@/lib/auth";
import { useUser } from "@/components/auth-provider";
import { DEPARTMENT_ROLES, ROLE_LABELS, ROLES, type AdminUser, type Department, type Role } from "@/lib/types";

type Props = {
  user: AdminUser | null; // null = create
  isSelf: boolean;
  departments: Department[];
  onClose: () => void;
  onSaved: (user: AdminUser, created: boolean) => void;
};

export function UserDialog({ user, isSelf, departments, onClose, onSaved }: Props) {
  const me = useUser();
  const isSuper = me.role === "SUPER_ADMIN";
  // A Department Admin gives only department roles, always in their own department.
  const roles = isSuper ? [...ROLES] : DEPARTMENT_ROLES;
  const ownDepartment = departments.find((d) => d.id === me.departmentId);
  const [form, setForm] = useState({
    departmentId: user?.departmentId ?? (isSuper ? "" : (me.departmentId ?? "")),
    name: user?.name ?? "",
    email: user?.email ?? "",
    universityId: user?.universityId ?? "",
    role: user?.role ?? ("STUDENT" as Role),
    phone: user?.phone ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);
  const [created, setCreated] = useState<{ user: AdminUser; temporaryPassword: string } | null>(null);

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const data: UserInput = {
      name: form.name.trim(),
      email: form.email.trim(),
      universityId: form.universityId.trim() || null,
      role: form.role,
      phone: form.phone.replace(/[\s-]/g, "") || null,
      departmentId: form.role === "SUPER_ADMIN" ? null : form.departmentId || null,
    };
    try {
      if (user) {
        // Send only what changed: the server refuses role changes on your own account.
        // A department is never "removed": the server clears it when the role becomes Super Admin.
        const changes = Object.fromEntries(
          Object.entries(data).filter(
            ([k, v]) => v !== (user[k as keyof UserInput] ?? null) && !(k === "departmentId" && v === null),
          ),
        ) as Partial<UserInput>;
        if (Object.keys(changes).length === 0) return onClose();
        onSaved(await usersApi.update(user.id, changes), false);
      } else {
        setCreated(await usersApi.create(data));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err : errorMessage(err));
      setBusy(false);
    }
  }

  const fieldError = (name: string) => (error instanceof ApiError ? error.field(name) : undefined);
  const summary = error instanceof ApiError ? (error.details ? "Check the highlighted fields" : error.message) : error;

  if (created) {
    const done = () => onSaved(created.user, true);
    return (
      <Dialog title={`${created.user.name} was added`} onClose={done}>
        <CredentialCard credential={{ ...created.user, temporaryPassword: created.temporaryPassword }} />
        <div className="flex justify-end pt-4">
          <Button onClick={done}>Done</Button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={user ? `Edit ${user.name}` : "Add user"} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {summary && <Alert>{summary}</Alert>}
        <Input label="Full name" name="name" required value={form.name} onChange={set("name")} error={fieldError("name")} />
        <Input
          label="Email"
          name="email"
          type="email"
          required
          value={form.email}
          onChange={set("email")}
          error={fieldError("email")}
          hint={user ? "Changing it cancels any password link sent to the old address." : undefined}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="University ID"
            name="universityId"
            placeholder="CSE-0001"
            value={form.universityId}
            onChange={set("universityId")}
            error={fieldError("universityId")}
          />
          <Select
            label="Role"
            name="role"
            value={form.role}
            onChange={set("role")}
            disabled={isSelf}
            error={fieldError("role")}
          >
            {/* Keep the current role listed, e.g. a Department Admin viewing their own account. */}
            {(roles.includes(form.role) ? roles : [form.role, ...roles]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </div>
        {form.role !== "SUPER_ADMIN" &&
          (isSuper ? (
            <Select
              label="Department"
              name="departmentId"
              value={form.departmentId}
              onChange={set("departmentId")}
              disabled={isSelf}
              error={fieldError("departmentId")}
            >
              <option value="">Choose a department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.name}
                </option>
              ))}
            </Select>
          ) : (
            <p className="text-sm text-slate-600">
              Department: <strong>{ownDepartment?.name ?? "your department"}</strong>
            </p>
          ))}
        <Input
          label="Phone (optional)"
          name="phone"
          type="tel"
          placeholder="01700000000"
          value={form.phone}
          onChange={set("phone")}
          error={fieldError("phone")}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={busy}
            disabled={!form.name.trim() || !form.email.trim() || (form.role !== "SUPER_ADMIN" && !form.departmentId)}
          >
            {user ? "Save changes" : "Add user"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
