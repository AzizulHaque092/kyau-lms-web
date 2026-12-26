"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { authApi } from "@/lib/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldError(undefined);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError && err.field("email")) setFieldError("Enter a valid email");
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <title>Forgot password · KYAU LMS</title>
      <h1 className="text-xl font-semibold text-slate-900">Reset your password</h1>
      {sent ? (
        <div className="mt-6 space-y-4">
          <Alert tone="success">
            If an account uses <strong>{email.trim()}</strong>, we have emailed it a link. The link works for 30
            minutes.
          </Alert>
          <p className="text-sm text-slate-500">
            Didn&apos;t get it? Check your spam folder, or wait a minute and{" "}
            <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => setSent(false)}>
              try again
            </button>
            .
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <p className="text-sm text-slate-500">
            Enter your university email. New users: use this to set your first password.
          </p>
          {error && <Alert>{error}</Alert>}
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            autoFocus
            value={email}
            error={fieldError}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" className="w-full" loading={busy} disabled={!email.trim()}>
            Send reset link
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-brand-700 hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
