"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Alert, Button, Input } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { authApi } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const { user, logout } = useAuth();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!token) {
    return (
      <div className="mt-6 space-y-4">
        <Alert>This link is incomplete. Open the link from your email again, or ask for a new one.</Alert>
        <Link href="/forgot-password" className="text-sm font-medium text-brand-700 hover:underline">
          Request a new link
        </Link>
      </div>
    );
  }

  const problem = passwordProblem(password);
  const mismatch = confirm.length > 0 && confirm !== password;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (problem || mismatch) return;
    setBusy(true);
    setError(null);
    try {
      await authApi.resetPassword(token!, password);
      // The server ended every session for this account, including this browser's.
      if (user) await logout().catch(() => {});
      router.replace("/login?reset=1");
    } catch (err) {
      setError(err instanceof ApiError && err.field("password") ? err.field("password")! : errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
      {error && (
        <Alert>
          {error}
          {error.includes("expired") && (
            <>
              {" "}
              <Link href="/forgot-password" className="font-medium underline">
                Get a new link
              </Link>
            </>
          )}
        </Alert>
      )}
      <Input
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        autoFocus
        value={password}
        error={password && problem ? problem : undefined}
        hint="At least 8 characters."
        onChange={(e) => setPassword(e.target.value)}
      />
      <Input
        label="Confirm password"
        name="confirm"
        type="password"
        autoComplete="new-password"
        required
        value={confirm}
        error={mismatch ? "Passwords don't match" : undefined}
        onChange={(e) => setConfirm(e.target.value)}
      />
      <Button type="submit" className="w-full" loading={busy} disabled={!!problem || !confirm || mismatch}>
        Set password
      </Button>
    </form>
  );
}
