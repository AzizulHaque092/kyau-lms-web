"use client";

import { useEffect, useState } from "react";
import { useUser } from "@/components/auth-provider";
import { Avatar } from "@/components/avatar";
import { Alert, Badge, Button, Card, FullPageSpinner, Input, Select } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { usersApi, type UserFilters } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { CredentialCard } from "@/components/credentials";
import { Dialog } from "@/components/dialog";
import { departmentsApi } from "@/lib/academic";
import { useLoad } from "@/lib/use-load";
import {
  DEPARTMENT_ROLES,
  ROLE_LABELS,
  ROLES,
  type AdminUser,
  type Credential,
  type Role,
  type UserList,
  type UserStatus,
} from "@/lib/types";
import { ImportDialog } from "./import-dialog";
import { UserDialog } from "./user-dialog";

const LIMIT = 20;

export default function UsersPage() {
  const me = useUser();
  if (me.role !== "SUPER_ADMIN" && me.role !== "ADMIN") {
    return <Alert>Only admins can manage users.</Alert>;
  }
  return <UsersAdmin />;
}

function UsersAdmin() {
  const me = useUser();
  const isSuper = me.role === "SUPER_ADMIN";
  const departments = useLoad(departmentsApi.list, []);
  const departmentCode = new Map(departments.data?.map((d) => [d.id, d.code]));
  const [departmentId, setDepartmentId] = useState("");
  // A Department Admin sees their department's admins but can't change them.
  const canManage = (u: AdminUser) => isSuper || DEPARTMENT_ROLES.includes(u.role);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // debounced search
  const [role, setRole] = useState<Role | "">("");
  const [status, setStatus] = useState<UserStatus | "">("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<UserList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminUser | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [issued, setIssued] = useState<Credential | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const [version, setVersion] = useState(0); // bump to reload the list
  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    let cancelled = false;
    const filters: UserFilters = { search: query, role, status, departmentId, page, limit: LIMIT };
    usersApi.list(filters).then(
      (result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      },
      (err) => !cancelled && setError(errorMessage(err)),
    );
    return () => {
      cancelled = true;
    };
  }, [query, role, status, departmentId, page, version]);

  async function toggleStatus(user: AdminUser) {
    const next = user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    if (next === "INACTIVE" && !confirm(`Deactivate ${user.name}? They will be signed out everywhere.`)) return;
    setBusyId(user.id);
    setNotice(null);
    try {
      await usersApi.update(user.id, { status: next });
      setNotice(`${user.name} is now ${next === "ACTIVE" ? "active" : "deactivated"}.`);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function issuePassword(user: AdminUser) {
    if (!confirm(`Give ${user.name} a new temporary password? Their current password stops working and they are signed out.`)) {
      return;
    }
    setBusyId(user.id);
    setNotice(null);
    try {
      const temporaryPassword = await usersApi.issueTemporaryPassword(user.id);
      setIssued({ ...user, temporaryPassword });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-6">
      <title>Users · KYAU LMS</title>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Users</h1>
          <p className="mt-1 text-sm text-slate-500">
            {!isSuper && "Users of your department. "}
            New users get a temporary password, which they replace at first sign-in. Users are deactivated, never
            deleted.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setImporting(true)}>
            Import CSV / Excel
          </Button>
          <Button onClick={() => setEditing("new")}>Add user</Button>
        </div>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      <Card>
        <div className={`grid gap-3 ${isSuper ? "sm:grid-cols-[1fr_auto_auto_auto]" : "sm:grid-cols-[1fr_auto_auto]"}`}>
          <Input
            label="Search"
            name="search"
            type="search"
            placeholder="Name, email or university ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Role"
            name="role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value as Role | "");
              setPage(1);
            }}
          >
            <option value="">All roles</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
          <Select
            label="Status"
            name="status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as UserStatus | "");
              setPage(1);
            }}
          >
            <option value="">Any status</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
          {isSuper && (
            <Select
              label="Department"
              name="departmentId"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All departments</option>
              {departments.data?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code}
                </option>
              ))}
            </Select>
          )}
        </div>

        <div className="-mx-5 mt-5 overflow-x-auto sm:-mx-6">
          {!data ? (
            error ? null : <FullPageSpinner />
          ) : data.users.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No users match these filters.</p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-2.5 sm:px-6">Name</th>
                  <th className="px-3 py-2.5">University ID</th>
                  <th className="px-3 py-2.5">Role</th>
                  {isSuper && <th className="px-3 py-2.5">Dept.</th>}
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Added</th>
                  <th className="px-5 py-2.5 sm:px-6">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.users.map((u) => (
                  <tr key={u.id} className={u.status === "INACTIVE" ? "text-slate-400" : undefined}>
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-center gap-3">
                        <Avatar user={u} size={32} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900">{u.name}</p>
                          <p className="truncate text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{u.universityId ?? "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <Badge tone={u.role === "SUPER_ADMIN" || u.role === "ADMIN" ? "brand" : "slate"}>
                        {ROLE_LABELS[u.role]}
                      </Badge>
                    </td>
                    {isSuper && (
                      <td className="whitespace-nowrap px-3 py-3">
                        {u.departmentId ? (departmentCode.get(u.departmentId) ?? "—") : "—"}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-3 py-3">
                      <Badge tone={u.status === "ACTIVE" ? "green" : "red"}>
                        {u.status === "ACTIVE" ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">{formatDate(u.createdAt)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right sm:px-6">
                      {(canManage(u) || u.id === me.id) && (
                        <Button variant="ghost" className="px-2 py-1" onClick={() => setEditing(u)}>
                          Edit
                        </Button>
                      )}
                      {u.id !== me.id && canManage(u) && u.status === "ACTIVE" && (
                        <Button
                          variant="ghost"
                          className="px-2 py-1"
                          disabled={busyId === u.id}
                          onClick={() => issuePassword(u)}
                        >
                          New password
                        </Button>
                      )}
                      {u.id !== me.id && canManage(u) && (
                        <Button
                          variant="ghost"
                          className="px-2 py-1"
                          loading={busyId === u.id}
                          onClick={() => toggleStatus(u)}
                        >
                          {u.status === "ACTIVE" ? "Deactivate" : "Reactivate"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data && data.total > 0 && (
          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <p>
              {(data.page - 1) * data.limit + 1}–{Math.min(data.page * data.limit, data.total)} of {data.total}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {editing && (
        <UserDialog
          user={editing === "new" ? null : editing}
          isSelf={editing !== "new" && editing.id === me.id}
          departments={departments.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={(u, created) => {
            setEditing(null);
            setNotice(created ? `${u.name} was added.` : `${u.name} was updated.`);
            reload();
          }}
        />
      )}
      {importing && (
        <ImportDialog
          onClose={() => setImporting(false)}
          onImported={(count) => {
            setNotice(`Imported ${count} users.`);
            reload();
          }}
        />
      )}
      {issued && (
        <Dialog title="New temporary password" onClose={() => setIssued(null)}>
          <CredentialCard credential={issued} />
        </Dialog>
      )}
    </div>
  );
}
