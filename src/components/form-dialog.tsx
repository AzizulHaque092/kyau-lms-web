"use client";

import { useState } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { Dialog } from "./dialog";
import { Alert, Button } from "./ui";

/** Runs a save, keeping the server's error so fields can show their own message. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);

  async function run(save: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await save();
    } catch (err) {
      setError(err instanceof ApiError ? err : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (name: string) => (error instanceof ApiError ? error.field(name) : undefined);
  const summary = error instanceof ApiError ? (error.details ? "Check the highlighted fields" : error.message) : error;
  return { busy, error, run, fieldError, summary };
}

type Props = {
  title: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: () => void;
  busy: boolean;
  summary: string | null;
  disabled?: boolean;
  children: React.ReactNode;
};

export function FormDialog({ title, submitLabel, onClose, onSubmit, busy, summary, disabled, children }: Props) {
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        {summary && <Alert>{summary}</Alert>}
        {children}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={disabled}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
