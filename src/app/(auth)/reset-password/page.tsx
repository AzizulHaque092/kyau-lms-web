import type { Metadata } from "next";
import { Suspense } from "react";
import { FullPageSpinner } from "@/components/ui";
import { ResetPasswordForm } from "./reset-form";

export const metadata: Metadata = { title: "Set password" };

// Also the "set your password" page for accounts an admin created: the backend emails
// APP_URL/reset-password?token=… in both cases.
export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Set a new password</h1>
      <Suspense fallback={<FullPageSpinner />}>
        <ResetPasswordForm />
      </Suspense>
    </>
  );
}
