"use client";

import { useState } from "react";
import type { Credential } from "@/lib/types";
import { Alert, Button } from "./ui";

/** Login details for one user, shown once after create or reset. */
export function CredentialCard({
  credential,
  ifLost = "issue a new one from the Users list.",
}: {
  credential: Credential;
  ifLost?: string;
}) {
  const [copied, setCopied] = useState(false);
  const loginId = credential.universityId ?? credential.email;
  const text = `KYAU LMS\nSign in: ${loginId}\nTemporary password: ${credential.temporaryPassword}\nYou will be asked to set your own password.`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. not https): the admin can still select the text.
    }
  }

  return (
    <div className="space-y-4">
      <Alert tone="info">
        Give these details to <strong>{credential.name}</strong>. The password is shown only now; if it is lost,{" "}
        {ifLost}
      </Alert>
      <dl className="divide-y divide-slate-200 rounded-md ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <dt className="text-sm text-slate-500">Sign in with</dt>
          <dd className="font-medium text-slate-900">{loginId}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <dt className="text-sm text-slate-500">Temporary password</dt>
          <dd className="select-all font-mono text-lg font-semibold tracking-wide text-slate-900">
            {credential.temporaryPassword}
          </dd>
        </div>
      </dl>
      <Button type="button" variant="secondary" onClick={copy}>
        {copied ? "Copied" : "Copy details"}
      </Button>
    </div>
  );
}

const csvCell = (v: string) => {
  // Quote, and stop Excel treating a value as a formula.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Saves the list as a CSV file in the browser; nothing is sent anywhere. */
export function downloadCredentials(credentials: Credential[]) {
  const lines = [
    ["name", "email", "universityId", "temporaryPassword"].join(","),
    ...credentials.map((c) => [c.name, c.email, c.universityId ?? "", c.temporaryPassword].map(csvCell).join(",")),
  ];
  const blob = new Blob([`﻿${lines.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kyau-lms-passwords-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
