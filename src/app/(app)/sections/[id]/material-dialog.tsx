"use client";

import { useState } from "react";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Input, Select, Textarea } from "@/components/ui";
import { classesApi, FILE_ACCEPT, MAX_FILE_MB, materialsApi } from "@/lib/content";
import { formatDateTime, formatSize, fromDhakaInput, toDhakaInput } from "@/lib/format";
import type { Material, Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

export type MaterialMode =
  | { kind: "FILE" | "LINK"; classId?: string; existing?: undefined }
  | { kind?: undefined; classId?: undefined; existing: Material };

/** Upload a file, share a link, or edit either (CONT-01..03). */
export function MaterialDialog({
  section,
  mode,
  onClose,
  onSaved,
}: {
  section: Section;
  mode: MaterialMode;
  onClose: () => void;
  onSaved: (m: Material) => void;
}) {
  const existing = mode.existing;
  const [kind, setKind] = useState<"FILE" | "LINK">(existing?.kind ?? mode.kind!);
  const [classId, setClassId] = useState(existing?.class?.id ?? mode.classId ?? "");
  // Classes to pick from: those not yet over, plus the one it is already for.
  const classes = useLoad(() => classesApi.list(section.id), [section.id]);
  const choices = (classes.data?.classes ?? []).filter(
    (c) => c.id === classId || (c.status !== "CANCELLED" && c.status !== "ENDED"),
  );
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [url, setUrl] = useState(existing?.url ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [later, setLater] = useState(!!existing?.releaseAt);
  const [releaseAt, setReleaseAt] = useState(existing?.releaseAt ? toDhakaInput(existing.releaseAt) : "");
  const submit = useSubmit();

  const tooBig = !!file && file.size > MAX_FILE_MB * 1024 * 1024;
  const release = later && releaseAt ? fromDhakaInput(releaseAt) : null;

  function save() {
    submit.run(async () => {
      const fields = { title: title.trim(), description: description.trim(), releaseAt: release, classId: classId || null };
      const saved = existing
        ? await materialsApi.update(section.id, existing.id, kind === "LINK" ? { ...fields, url: url.trim() } : fields)
        : kind === "LINK"
          ? await materialsApi.addLink(section.id, { ...fields, url: url.trim() })
          : await materialsApi.upload(section.id, { ...fields, file: file! });
      onSaved(saved);
    });
  }

  const heading = existing ? "Edit material" : kind === "FILE" ? "Upload a file" : "Share a link";

  return (
    <FormDialog
      title={heading}
      submitLabel={existing ? "Save" : kind === "FILE" ? "Upload" : "Share"}
      onClose={onClose}
      onSubmit={save}
      busy={submit.busy}
      summary={submit.summary}
      disabled={
        !title.trim() ||
        (kind === "LINK" && !url.trim()) ||
        (kind === "FILE" && !existing && (!file || tooBig)) ||
        (later && !releaseAt)
      }
    >
      {!existing && (
        <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1" role="radiogroup" aria-label="Material type">
          {(["FILE", "LINK"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`rounded px-3 py-1.5 text-sm font-semibold ${kind === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
            >
              {k === "FILE" ? "Upload a file" : "Share a link"}
            </button>
          ))}
        </div>
      )}
      {kind === "FILE" && !existing && (
        <div>
          <label htmlFor="file" className="mb-1 block text-sm font-medium text-slate-700">
            File
          </label>
          <input
            id="file"
            type="file"
            accept={FILE_ACCEPT}
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null;
              setFile(picked);
              // Suggest the file name, without its extension, as the title.
              if (picked && !title.trim()) setTitle(picked.name.replace(/\.[^.]+$/, ""));
            }}
            className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-800 hover:file:bg-slate-200"
          />
          <p className={`mt-1 text-xs ${tooBig ? "text-red-600" : "text-slate-500"}`}>
            {file && `${formatSize(file.size)}. `}
            {tooBig
              ? `Too large: the limit is ${MAX_FILE_MB} MB. Share a Google Drive link instead.`
              : `PDF, Word, PowerPoint, Excel, text, images or zip, up to ${MAX_FILE_MB} MB.`}
          </p>
        </div>
      )}
      {kind === "FILE" && existing?.file && (
        <p className="text-sm text-slate-600">
          File: <span className="font-medium">{existing.file.name}</span>. To replace it, delete this one and upload again.
        </p>
      )}
      <Input
        label="Title"
        name="title"
        value={title}
        maxLength={200}
        placeholder="Lecture 3 notes"
        onChange={(e) => setTitle(e.target.value)}
        error={submit.fieldError("title")}
      />
      {kind === "LINK" && (
        <Input
          label="Link"
          name="url"
          type="url"
          value={url}
          placeholder="https://drive.google.com/…"
          onChange={(e) => setUrl(e.target.value)}
          error={submit.fieldError("url")}
          hint="A video, Google Drive folder, article or anything else on the web."
        />
      )}
      <Select
        label="For class (optional)"
        name="classId"
        value={classId}
        onChange={(e) => setClassId(e.target.value)}
        error={submit.fieldError("classId")}
      >
        <option value="">Not for a particular class</option>
        {choices.map((c) => (
          <option key={c.id} value={c.id}>
            {formatDateTime(c.startsAt)}
            {c.topic ? ` · ${c.topic}` : ""}
          </option>
        ))}
      </Select>
      <Textarea
        label="Description (optional)"
        name="description"
        rows={3}
        maxLength={2000}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        error={submit.fieldError("description")}
      />
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={later}
            onChange={(e) => setLater(e.target.checked)}
            className="size-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
          />
          Hide from students until a set time
        </label>
        {later && (
          <Input
            label="Show to students from (Dhaka time)"
            name="releaseAt"
            type="datetime-local"
            value={releaseAt}
            onChange={(e) => setReleaseAt(e.target.value)}
            error={submit.fieldError("releaseAt")}
          />
        )}
      </div>
    </FormDialog>
  );
}
