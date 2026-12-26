"use client";

import { useState } from "react";
import { useNow } from "@/components/classes";
import { Alert, Badge, Button, Card, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { materialsApi } from "@/lib/content";
import { formatDate, formatDateTime, formatSize } from "@/lib/format";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";
import { MaterialDialog, type MaterialMode } from "./material-dialog";

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** Notes, slides and links. The section's teachers share them; students read what is released. */
export function MaterialsCard({
  section,
  teaches,
  version,
  onChanged,
}: {
  section: Section;
  teaches: boolean;
  version: number;
  onChanged: () => void;
}) {
  const materials = useLoad(() => materialsApi.list(section.id), [section.id, version]);
  const now = useNow();
  const [dialog, setDialog] = useState<MaterialMode | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canEdit = teaches && !section.readOnly;

  async function run(key: string, action: () => Promise<string | void>) {
    setBusy(key);
    setNotice(null);
    setError(null);
    try {
      const message = await action();
      if (message) setNotice(message);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Materials</h2>
        {canEdit && materials.data && <Button onClick={() => setDialog({ kind: "FILE" })}>Add material</Button>}
      </div>
      {notice && <Alert tone="success">{notice}</Alert>}
      {(error || materials.error) && <Alert>{error ?? materials.error}</Alert>}

      {!materials.data ? (
        !materials.error && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : materials.data.length === 0 ? (
        <p className="py-3 text-sm text-slate-500">
          {canEdit ? "Nothing shared yet. Upload lecture notes or slides, or share a link." : "Nothing shared yet."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {materials.data.map((m) => {
            const hidden = !!m.releaseAt && new Date(m.releaseAt).getTime() > now;
            return (
              <li key={m.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold uppercase text-slate-600"
                >
                  {m.kind === "LINK" ? "Link" : (m.file?.name.split(".").pop()?.slice(0, 4) ?? "File")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                    {m.title}
                    {hidden && <Badge>Hidden until {formatDateTime(m.releaseAt!)}</Badge>}
                  </p>
                  {m.description && <p className="mt-0.5 whitespace-pre-line text-sm text-slate-700">{m.description}</p>}
                  <p className="mt-0.5 text-xs text-slate-500">
                    {m.kind === "FILE" ? `${m.file!.name} · ${formatSize(m.file!.size)}` : host(m.url!)} · {m.author.name}
                    {" · "}
                    {formatDate(m.releaseAt && !hidden ? m.releaseAt : m.createdAt)}
                  </p>
                  {m.class && (
                    <p className="mt-0.5 text-xs font-medium text-brand-700">
                      For the class on {formatDateTime(m.class.startsAt)}
                      {m.class.topic && `: ${m.class.topic}`}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {canEdit && (
                    <>
                      <Button variant="ghost" className="px-2 py-1" onClick={() => setDialog({ existing: m })}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-2 py-1"
                        loading={busy === `delete-${m.id}`}
                        onClick={() => {
                          if (!confirm(`Delete "${m.title}"? Students will no longer see it.`)) return;
                          run(`delete-${m.id}`, async () => {
                            await materialsApi.remove(section.id, m.id);
                            onChanged();
                            return `"${m.title}" was deleted.`;
                          });
                        }}
                      >
                        Delete
                      </Button>
                    </>
                  )}
                  {m.kind === "LINK" ? (
                    <a
                      href={m.url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center rounded-md px-3 py-1.5 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                    >
                      Open
                    </a>
                  ) : (
                    <Button
                      variant="secondary"
                      className="px-3 py-1.5"
                      loading={busy === `download-${m.id}`}
                      onClick={() => run(`download-${m.id}`, () => materialsApi.download(section.id, m.id, m.file!.name))}
                    >
                      Download
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialog && (
        <MaterialDialog
          section={section}
          mode={dialog}
          onClose={() => setDialog(null)}
          onSaved={(m) => {
            setDialog(null);
            setError(null);
            setNotice(dialog.existing ? `"${m.title}" was updated.` : `"${m.title}" was shared.`);
            onChanged();
          }}
        />
      )}
    </Card>
  );
}
