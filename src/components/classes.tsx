"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { errorMessage } from "@/lib/api";
import { canJoinNow, JOIN_EARLY_MS, materialsApi } from "@/lib/content";
import { formatDateTime, formatTime } from "@/lib/format";
import type { ClassSession, ClassStatus } from "@/lib/types";
import { Badge } from "./ui";

/** The current time, updated every 30 seconds, so Join buttons open on their own. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** The status as of `now`: the server's answer goes stale while the page stays open. */
export function currentStatus(c: ClassSession, now: number): ClassStatus {
  if (c.status === "CANCELLED") return "CANCELLED";
  if (now >= new Date(c.endsAt).getTime()) return "ENDED";
  if (now >= new Date(c.startsAt).getTime()) return "LIVE";
  return "SCHEDULED";
}

const STATUS: Record<ClassStatus, { label: string; tone: "brand" | "green" | "slate" | "red" }> = {
  SCHEDULED: { label: "Scheduled", tone: "brand" },
  LIVE: { label: "Now", tone: "green" },
  ENDED: { label: "Ended", tone: "slate" },
  CANCELLED: { label: "Cancelled", tone: "red" },
};

/** "Room 301", "In person", "Online (Zoom)", "Online". */
export const classPlace = (c: ClassSession) =>
  c.mode === "IN_PERSON" ? (c.room ?? "In person") : c.onZoom ? "Online (Zoom)" : "Online";

const linkButton =
  "inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-semibold " +
  "focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * Online classes only. Join opens 10 minutes before the start (LIVE-06); for the section's
 * teachers (`early`) at any time. With a Zoom meeting the LMS created, teachers get Start (host).
 */
export function JoinButton({ c, now, early = false }: { c: ClassSession; now: number; early?: boolean }) {
  if (c.mode !== "ONLINE" || c.status === "CANCELLED" || now >= new Date(c.endsAt).getTime()) return null;
  const url = c.startUrl ?? c.joinUrl;
  if (!url) return early ? null : <span className="text-xs text-slate-500">Link not added yet</span>;
  if (c.startUrl || early || canJoinNow(c, now)) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={`${linkButton} bg-brand-600 text-white hover:bg-brand-700 focus-visible:outline-brand-600`}
      >
        {c.startUrl ? "Start" : "Join"}
      </a>
    );
  }
  const opensAt = new Date(new Date(c.startsAt).getTime() - JOIN_EARLY_MS).toISOString();
  return (
    <span className={`${linkButton} cursor-not-allowed bg-slate-100 text-slate-500`} title={`Opens at ${formatTime(opensAt)}`}>
      Join
    </span>
  );
}

/** The class's notes: links open, files download. */
function ClassMaterials({ c }: { c: ClassSession }) {
  const [error, setError] = useState<string | null>(null);
  if (c.materials.length === 0) return null;
  const chip =
    "inline-flex max-w-full items-center gap-1 truncate rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200";
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {c.materials.map((m) =>
        m.kind === "LINK" ? (
          <a key={m.id} href={m.url!} target="_blank" rel="noopener noreferrer" className={chip}>
            🔗 {m.title}
          </a>
        ) : (
          <button
            key={m.id}
            type="button"
            className={chip}
            onClick={() => materialsApi.download(c.section.id, m.id, m.fileName ?? m.title).catch((e) => setError(errorMessage(e)))}
          >
            📄 {m.title}
          </button>
        ),
      )}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}

/**
 * One class in a list. `showDate` adds the day (lists that aren't grouped by day);
 * `showCourse` adds the course (lists across sections).
 */
export function ClassItem({
  c,
  now,
  showDate = false,
  showCourse = false,
  early = false,
  actions,
}: {
  c: ClassSession;
  now: number;
  showDate?: boolean;
  showCourse?: boolean;
  early?: boolean;
  actions?: ReactNode;
}) {
  const status = currentStatus(c, now);
  const cancelled = status === "CANCELLED";
  return (
    <li className={`flex flex-wrap items-start gap-x-4 gap-y-2 py-3 ${status === "ENDED" ? "opacity-70" : ""}`}>
      <div className="w-24 shrink-0 text-sm">
        <p className={`font-semibold ${cancelled ? "text-slate-400 line-through" : "text-slate-900"}`}>{formatTime(c.startsAt)}</p>
        <p className="text-xs text-slate-500">to {formatTime(c.endsAt)}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm">
          {showCourse && (
            <Link href={`/sections/${c.section.id}`} className="font-semibold text-slate-900 hover:underline">
              {c.section.courseCode} {c.section.name}
            </Link>
          )}
          <span className={c.topic ? "font-medium text-slate-900" : "italic text-slate-500"}>
            {c.topic ?? (showCourse ? c.section.courseTitle : "Topic not set yet")}
          </span>
          {status !== "SCHEDULED" && <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>}
          {c.extra && <Badge>Extra class</Badge>}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {showDate && `${formatDateTime(c.startsAt)} · `}
          {classPlace(c)}
          {c.teachers.length > 0 && ` · ${c.teachers.map((t) => t.name).join(", ")}`}
        </p>
        {c.originalStartsAt && !cancelled && (
          <p className="mt-0.5 text-xs font-medium text-amber-700">Moved from {formatDateTime(c.originalStartsAt)}</p>
        )}
        {!cancelled && <ClassMaterials c={c} />}
      </div>
      <div className="flex items-center gap-1">
        {actions}
        <JoinButton c={c} now={now} early={early} />
      </div>
    </li>
  );
}
