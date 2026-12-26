"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AssignmentDialog, dueIn, StudentStatus } from "@/components/assignments";
import { useNow } from "@/components/classes";
import { Alert, Badge, Button, Card, Spinner } from "@/components/ui";
import { assignmentsApi, formatMarks } from "@/lib/assignments";
import { formatDateTime } from "@/lib/format";
import type { Section } from "@/lib/types";
import { useLoad } from "@/lib/use-load";

/** The section's assignments: teachers create them; students see their own status. */
export function AssignmentsCard({ section, teaches, isStudent }: { section: Section; teaches: boolean; isStudent: boolean }) {
  const assignments = useLoad(() => assignmentsApi.list(section.id), [section.id]);
  const now = useNow();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const canEdit = teaches && !section.readOnly;
  const href = (assignmentId: string) => `/sections/${section.id}/assignments/${assignmentId}`;

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Assignments</h2>
        {canEdit && assignments.data && <Button onClick={() => setCreating(true)}>New assignment</Button>}
      </div>
      {assignments.error && <Alert>{assignments.error}</Alert>}

      {!assignments.data ? (
        !assignments.error && (
          <div className="flex justify-center py-6 text-brand-600">
            <Spinner />
          </div>
        )
      ) : assignments.data.length === 0 ? (
        <p className="py-3 text-sm text-slate-500">No assignments yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {assignments.data.map((a) => {
            const overdue = now > new Date(a.dueAt).getTime();
            return (
              <li key={a.id}>
                <Link
                  href={href(a.id)}
                  className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-2 py-3 hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{a.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Due {formatDateTime(a.dueAt)}
                      {!overdue && ` · ${dueIn(a.dueAt, now)}`} · {formatMarks(a.totalMarks)} marks
                      {a.allowLate && " · late work accepted"}
                    </p>
                  </div>
                  {isStudent ? (
                    <StudentStatus assignment={a} now={now} />
                  ) : (
                    a.stats && (
                      <span className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span>
                          {a.stats.submitted}/{a.stats.students} submitted
                        </span>
                        {a.stats.submitted > a.stats.graded ? (
                          <Badge tone="brand">{a.stats.submitted - a.stats.graded} to grade</Badge>
                        ) : (
                          a.gradesReleased && <Badge tone="green">Grades released</Badge>
                        )}
                      </span>
                    )
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {creating && (
        <AssignmentDialog
          sectionId={section.id}
          onClose={() => setCreating(false)}
          onSaved={(a) => router.push(href(a.id))}
        />
      )}
    </Card>
  );
}
