"use client";

import { useState } from "react";
import { downloadCredentials } from "@/components/credentials";
import { useUser } from "@/components/auth-provider";
import { Dialog } from "@/components/dialog";
import { Alert, Button } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { usersApi } from "@/lib/auth";
import type { Credential, RowError } from "@/lib/types";

const TEMPLATE =
  "name,email,role,universityId,phone,department\nRahim Uddin,rahim@kyau.edu.bd,student,CSE-0001,01700000000,CSE\n";
const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`;

export function ImportDialog({ onClose, onImported }: { onClose: () => void; onImported: (count: number) => void }) {
  const isSuper = useUser().role === "SUPER_ADMIN";
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<RowError[]>([]);
  const [credentials, setCredentials] = useState<Credential[] | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setRows([]);
    if (file.size > 2 * 1024 * 1024) return setError("The file is larger than 2 MB");
    setBusy(true);
    try {
      const result = await usersApi.import(file);
      setCredentials(result.credentials);
      onImported(result.imported);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && err.rows) setRows(err.rows);
    } finally {
      setBusy(false);
    }
  }

  if (credentials) {
    const close = () => {
      if (downloaded || confirm("Close without downloading? The passwords can't be shown again.")) onClose();
    };
    return (
      <Dialog title={`Imported ${credentials.length} users`} onClose={onClose}>
        <div className="space-y-4">
          <Alert tone="info">
            Each user has a temporary password, which they replace at first sign-in. Download the list now: the
            passwords are not stored and can&apos;t be shown again. Keep the file private and delete it once
            everyone has signed in.
          </Alert>
          <div className="flex justify-end gap-2">
            <Button
              variant={downloaded ? "secondary" : "primary"}
              onClick={() => {
                downloadCredentials(credentials);
                setDownloaded(true);
              }}
            >
              Download passwords (CSV)
            </Button>
            <Button variant={downloaded ? "primary" : "ghost"} onClick={close}>
              Done
            </Button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="Import users" onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2 text-sm text-slate-600">
          <p>
            Upload a <strong>.csv</strong> or <strong>.xlsx</strong> file (up to 2 MB, 1000 rows) with the columns{" "}
            <code className="rounded bg-slate-100 px-1">name, email, role, universityId, phone, department</code>.
          </p>
          {isSuper ? (
            <p>
              Roles: super_admin, admin (Department Admin), dept_head, teacher, student. <strong>department</strong> is
              the department code, e.g. CSE; leave it empty only for super_admin.
            </p>
          ) : (
            <p>
              Roles: dept_head, teacher, student. Everyone joins your department, so the department column can be left
              out.
            </p>
          )}
          <p>
            If any row is wrong, nothing is imported. Each user gets a temporary password; you can download the list
            after the import.
          </p>
          <a href={templateHref} download="users-template.csv" className="font-medium text-brand-700 hover:underline">
            Download a template
          </a>
        </div>

        <input
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setError(null);
            setRows([]);
          }}
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
        />

        {error && <Alert>{error}</Alert>}
        {rows.length > 0 && (
          <div className="max-h-60 overflow-y-auto rounded-md ring-1 ring-slate-200">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Column</th>
                  <th className="px-3 py-2">Problem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td className="px-3 py-1.5 tabular-nums">{r.row}</td>
                    <td className="px-3 py-1.5">{r.field || "—"}</td>
                    <td className="px-3 py-1.5">{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!file}>
            Import
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
