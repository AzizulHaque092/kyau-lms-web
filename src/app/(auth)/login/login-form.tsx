"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Alert, Button, Input } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { safeNext } from "@/lib/format";

export function LoginForm() {
  const { user, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in (or just signed in): go on.
  useEffect(() => {
    if (user) router.replace(user.mustChangePassword ? "/change-password" : next);
  }, [user, next, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(identifier.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
      {params.get("reset") === "1" && !error && (
        <Alert tone="success">Your password has been set. Sign in with it now.</Alert>
      )}
      {error && <Alert>{error}</Alert>}
      <Input
        label="Email or university ID"
        name="identifier"
        autoComplete="username"
        required
        autoFocus
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-brand-700 hover:underline">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" className="w-full" loading={busy} disabled={!identifier.trim() || !password}>
        Sign in
      </Button>
    </form>
  );
}
