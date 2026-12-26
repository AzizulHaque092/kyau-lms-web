"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Alert, Button, FullPageSpinner, Input } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { authApi } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";

// Where users signed in with an admin-issued temporary password are sent. The API refuses
// everything else for them until this succeeds.
export default function FirstPasswordPage() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user === null) router.replace("/login");
    else if (user && !user.mustChangePassword) router.replace("/dashboard");
  }, [user, router]);

  if (!user?.mustChangePassword) return <FullPageSpinner />;

  const problem = next ? passwordProblem(next) : null;
  const same = next.length > 0 && next === current;
  const mismatch = confirm.length > 0 && confirm !== next;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authApi.changePassword(current, next);
      setUser(await authApi.me()); // now mustChangePassword: false; the effect moves on
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <title>Set your password · KYAU LMS</title>
      <h1 className="text-xl font-semibold text-slate-900">Set your password</h1>
      <p className="mt-1 text-sm text-slate-500">
        Welcome, {user.name.split(/\s+/)[0]}. Replace the temporary password you were given with one only you know.
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Input
          label="Temporary password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <Input
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          error={problem ?? (same ? "Choose a different password" : undefined)}
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        <Input
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          error={mismatch ? "Passwords don't match" : undefined}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <Button
          type="submit"
          className="w-full"
          loading={busy}
          disabled={!current || !next || !!problem || same || confirm !== next}
        >
          Set password and continue
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <button
          type="button"
          onClick={() => logout().finally(() => router.replace("/login"))}
          className="font-medium text-slate-500 hover:underline"
        >
          Sign out
        </button>
      </p>
    </>
  );
}
