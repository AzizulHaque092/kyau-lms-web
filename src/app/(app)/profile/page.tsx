"use client";

import { useRef, useState } from "react";
import { useAuth, useUser } from "@/components/auth-provider";
import { Avatar } from "@/components/avatar";
import { Alert, Button, Card, Input } from "@/components/ui";
import { ApiError, errorMessage } from "@/lib/api";
import { authApi } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";
import { ROLE_LABELS } from "@/lib/types";

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <title>My profile · KYAU LMS</title>
      <h1 className="text-2xl font-semibold text-slate-900">My profile</h1>
      <PhotoCard />
      <DetailsCard />
      <PasswordCard />
    </div>
  );
}

const MAX_PHOTO = 2 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function PhotoCard() {
  const user = useUser();
  const { setUser } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (input.current) input.current.value = "";
    if (!file) return;
    setError(null);
    if (!PHOTO_TYPES.includes(file.type)) return setError("Choose a JPEG, PNG or WebP image");
    if (file.size > MAX_PHOTO) return setError("The image is larger than 2 MB");
    setBusy(true);
    try {
      setUser(await authApi.uploadPhoto(file));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await authApi.deletePhoto();
      setUser({ ...user, photoUrl: null });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Photo" description="JPEG, PNG or WebP, up to 2 MB. It is cropped to a square.">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar user={user} size={72} />
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept={PHOTO_TYPES.join(",")}
            className="sr-only"
            id="photo"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button variant="secondary" loading={busy} onClick={() => input.current?.click()}>
            {user.photoUrl ? "Change photo" : "Upload photo"}
          </Button>
          {user.photoUrl && (
            <Button variant="ghost" disabled={busy} onClick={remove}>
              Remove
            </Button>
          )}
        </div>
      </div>
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
    </Card>
  );
}

function DetailsCard() {
  const user = useUser();
  const { setUser } = useAuth();
  const [phone, setPhone] = useState(user.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const changed = phone.trim() !== (user.phone ?? "");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const value = phone.replace(/[\s-]/g, "");
      setUser(await authApi.updateProfile({ phone: value || null }));
      setPhone(value);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError && err.field("phone") ? err.field("phone")! : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Details" description="Contact the registrar's office to change your name, email or ID.">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <Input label="Name" name="name" value={user.name} disabled readOnly />
        <Input label="Role" name="role" value={ROLE_LABELS[user.role]} disabled readOnly />
        <Input label="Email" name="email" value={user.email} disabled readOnly />
        <Input label="University ID" name="universityId" value={user.universityId ?? "—"} disabled readOnly />
        <Input
          label="Phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="01700000000"
          value={phone}
          error={error ?? undefined}
          onChange={(e) => {
            setPhone(e.target.value);
            setSaved(false);
          }}
        />
        <div className="flex items-end gap-3 sm:col-span-2">
          <Button type="submit" loading={busy} disabled={!changed}>
            Save
          </Button>
          {saved && <span className="text-sm text-emerald-700">Saved</span>}
        </div>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const problem = next ? passwordProblem(next) : null;
  const mismatch = confirm.length > 0 && confirm !== next;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await authApi.changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Password" description="Changing it signs you out on your other devices.">
      <form onSubmit={onSubmit} className="max-w-sm space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        {done && <Alert tone="success">Password changed.</Alert>}
        <Input
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <Input
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          error={problem ?? undefined}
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
        <Button type="submit" loading={busy} disabled={!current || !next || !!problem || confirm !== next}>
          Change password
        </Button>
      </form>
    </Card>
  );
}
