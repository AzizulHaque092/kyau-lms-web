"use client";

import { useState } from "react";
import { downloadCredentials } from "@/components/credentials";
import { Dialog } from "@/components/dialog";
import { FormDialog, useSubmit } from "@/components/form-dialog";
import { Table, Td, Th } from "@/components/table";
import { Alert, Badge, Button, Spinner } from "@/components/ui";
import { type KyauPreview, type KyauResult, setupApi } from "@/lib/academic";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

const box = "size-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600";

/** Super Admin: create KYAU's faculties, departments and programs, and optionally test accounts. */
export function GenerateDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const preview = useLoad(setupApi.kyau, []);
  const [result, setResult] = useState<KyauResult | null>(null);

  if (result) return <ResultDialog result={result} onClose={onDone} />;
  if (!preview.data) {
    return (
      <Dialog title="Generate from KYAU" onClose={onClose}>
        {preview.error ? (
          <Alert>{preview.error}</Alert>
        ) : (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )}
      </Dialog>
    );
  }
  return <ChooseDialog preview={preview.data} onClose={onClose} onGenerated={setResult} />;
}

function ChooseDialog({
  preview,
  onClose,
  onGenerated,
}: {
  preview: KyauPreview;
  onClose: () => void;
  onGenerated: (r: KyauResult) => void;
}) {
  // Start with every department that isn't there yet.
  const [chosen, setChosen] = useState(
    () => new Set(preview.faculties.flatMap((f) => f.departments.filter((d) => !d.exists).map((d) => d.code))),
  );
  const [testAccounts, setTestAccounts] = useState(true);
  const submit = useSubmit();

  const toggle = (codes: string[], on: boolean) =>
    setChosen((c) => {
      const next = new Set(c);
      for (const code of codes) {
        if (on) next.add(code);
        else next.delete(code);
      }
      return next;
    });
  const all = preview.faculties.flatMap((f) => f.departments.map((d) => d.code));
  const { teachers, students } = preview.testAccounts;

  return (
    <FormDialog
      title="Generate from KYAU"
      submitLabel={`Generate ${chosen.size} department${chosen.size === 1 ? "" : "s"}`}
      onClose={onClose}
      onSubmit={() => submit.run(async () => onGenerated(await setupApi.generateKyau([...chosen], testAccounts)))}
      busy={submit.busy}
      summary={submit.summary}
      disabled={chosen.size === 0}
    >
      <p className="text-sm text-slate-600">
        Creates the chosen departments with their faculty and programs. Anything already there is kept as it is, so
        this is safe to run again.
      </p>
      <Alert tone="info">
        From the {preview.source}. Check the names and codes against the official list; you can edit them afterwards.
      </Alert>

      <div className="flex justify-end gap-2 text-sm">
        <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => toggle(all, true)}>
          Select all
        </Button>
        <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => toggle(all, false)}>
          Clear
        </Button>
      </div>

      <div className="max-h-[45vh] space-y-4 overflow-y-auto pr-1">
        {preview.faculties.map((f) => {
          const codes = f.departments.map((d) => d.code);
          const picked = codes.filter((c) => chosen.has(c)).length;
          return (
            <fieldset key={f.code} className="rounded-md p-3 ring-1 ring-slate-200">
              <legend className="px-1">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    className={box}
                    checked={picked === codes.length}
                    ref={(el) => {
                      if (el) el.indeterminate = picked > 0 && picked < codes.length;
                    }}
                    onChange={(e) => toggle(codes, e.target.checked)}
                  />
                  {f.name} ({f.code}){f.exists && <Badge>exists</Badge>}
                </label>
              </legend>
              <ul className="space-y-2">
                {f.departments.map((d) => (
                  <li key={d.code}>
                    <label className="flex items-start gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        className={`${box} mt-0.5`}
                        checked={chosen.has(d.code)}
                        onChange={(e) => toggle([d.code], e.target.checked)}
                      />
                      <span>
                        <span className="font-medium text-slate-900">{d.code}</span> · {d.name}
                        {d.exists && (
                          <span className="ml-2">
                            <Badge tone="green">exists{d.currentFaculty ? "" : " · no faculty yet"}</Badge>
                          </span>
                        )}
                        <span className="block text-xs text-slate-500">
                          {d.programs.map((p) => (p.exists ? `${p.name} ✓` : p.name)).join(" · ")}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          );
        })}
      </div>

      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          className={`${box} mt-0.5`}
          checked={testAccounts}
          onChange={(e) => setTestAccounts(e.target.checked)}
        />
        <span>
          Add test accounts
          <span className="block text-xs text-slate-500">
            Per department: a Department Admin, a Head (if it has none), {teachers} teachers and {students} students with
            random names, all under @test.kyau.local and sharing one password. Deactivate them when the real accounts
            are in.
          </span>
        </span>
      </label>
    </FormDialog>
  );
}

function ResultDialog({ result, onClose }: { result: KyauResult; onClose: () => void }) {
  const c = result.created;
  const parts = [
    [c.faculties, "faculty", "faculties"],
    [c.departments, "department", "departments"],
    [c.programs, "program", "programs"],
    [c.accounts, "test account", "test accounts"],
  ] as const;
  const made = parts.filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);

  return (
    <Dialog title="Generated" onClose={onClose}>
      <div className="space-y-4">
        <Alert tone="success">
          {made.length ? `Added ${made.join(", ")}.` : "Everything chosen was already there."}
          {c.placedInFaculty > 0 &&
            ` ${c.placedInFaculty} existing department${c.placedInFaculty === 1 ? " was" : "s were"} placed in a faculty.`}
        </Alert>
        {result.password && (
          <>
            <Alert tone="info">
              Every test account signs in with the password below, shown only now. Students can also sign in with their
              ID. Download the list before closing.
            </Alert>
            <p className="text-center">
              <span className="select-all rounded-md bg-slate-100 px-3 py-1.5 font-mono text-lg font-semibold tracking-wide text-slate-900">
                {result.password}
              </span>
            </p>
            <div className="max-h-[40vh] overflow-y-auto">
              <Table
                head={
                  <>
                    <Th>Dept.</Th>
                    <Th>Role</Th>
                    <Th>Name</Th>
                    <Th>Sign in with</Th>
                  </>
                }
              >
                {result.credentials.map((u) => (
                  <tr key={u.email}>
                    <Td>{u.department}</Td>
                    <Td>{ROLE_LABELS[u.role as Role] ?? u.role}</Td>
                    <Td className="font-medium text-slate-900">{u.name}</Td>
                    <Td className="font-mono text-xs">{u.universityId ?? u.email}</Td>
                  </tr>
                ))}
              </Table>
            </div>
          </>
        )}
        <div className="flex justify-end gap-2">
          {result.credentials.length > 0 && (
            <Button type="button" variant="secondary" onClick={() => downloadCredentials(result.credentials)}>
              Download CSV
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
