import { api, download } from "./api";
import type { ClassMode, ClassSession, Material, RoutineSlot } from "./types";

// One function per backend endpoint (backend/src/modules/content/content.routes.ts).

const id = (value: string) => encodeURIComponent(value);
const base = (sectionId: string) => `/sections/${id(sectionId)}`;

// ---- Materials ---------------------------------------------------------------

type MaterialFields = { title: string; description: string; releaseAt: string | null; classId: string | null };
export type LinkInput = MaterialFields & { url: string };
export type FileInput = MaterialFields & { file: File };
export type MaterialUpdate = Partial<LinkInput>;

export const MAX_FILE_MB = 25;
/** Mirrors the backend's list; the server checks again. */
export const FILE_ACCEPT =
  ".pdf,.doc,.docx,.ppt,.pptx,.pps,.ppsx,.xls,.xlsx,.csv,.odt,.odp,.ods,.rtf,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,.zip,.rar,.7z";

const material = (r: { material: Material }) => r.material;

export const materialsApi = {
  list: (sectionId: string) =>
    api<{ materials: Material[] }>("GET", `${base(sectionId)}/materials`).then((r) => r.materials),
  addLink: (sectionId: string, data: LinkInput) =>
    api<{ material: Material }>("POST", `${base(sectionId)}/materials`, data).then(material),
  upload: (sectionId: string, { file, title, description, releaseAt, classId }: FileInput) => {
    const form = new FormData();
    form.set("title", title);
    form.set("description", description);
    if (releaseAt) form.set("releaseAt", releaseAt);
    if (classId) form.set("classId", classId);
    form.set("file", file); // last, so the server reads the fields first
    return api<{ material: Material }>("POST", `${base(sectionId)}/materials/upload`, form).then(material);
  },
  update: (sectionId: string, key: string, data: MaterialUpdate) =>
    api<{ material: Material }>("PATCH", `${base(sectionId)}/materials/${id(key)}`, data).then(material),
  remove: (sectionId: string, key: string) => api("DELETE", `${base(sectionId)}/materials/${id(key)}`),
  download: (sectionId: string, materialId: string, fileName: string) =>
    download(`${base(sectionId)}/materials/${id(materialId)}/file`, fileName),
};

// ---- Routine -----------------------------------------------------------------

export type SlotInput = {
  dayOfWeek: number;
  startTime: string;
  durationMinutes: number;
  mode: ClassMode;
  room: string | null;
  joinUrl: string | null;
};
type SlotResult = { slot: RoutineSlot; classesCreated: number };

export const routineApi = {
  list: (sectionId: string) =>
    api<{ slots: RoutineSlot[] }>("GET", `${base(sectionId)}/routine`).then((r) => r.slots),
  add: (sectionId: string, data: SlotInput) => api<SlotResult>("POST", `${base(sectionId)}/routine`, data),
  update: (sectionId: string, key: string, data: Partial<SlotInput>) =>
    api<SlotResult>("PATCH", `${base(sectionId)}/routine/${id(key)}`, data),
  remove: (sectionId: string, key: string) => api("DELETE", `${base(sectionId)}/routine/${id(key)}`),
};

// ---- Classes -----------------------------------------------------------------

export type ClassInput = {
  topic?: string;
  startsAt?: string;
  durationMinutes?: number;
  mode?: ClassMode;
  room?: string;
  joinUrl?: string;
  /** Make a Zoom meeting for an online class that has no link. */
  createZoom?: true;
};

const one = (r: { class: ClassSession }) => r.class;

export const classesApi = {
  list: (sectionId: string) =>
    api<{ classes: ClassSession[]; zoomEnabled: boolean }>("GET", `${base(sectionId)}/classes`),
  add: (sectionId: string, data: ClassInput) =>
    api<{ class: ClassSession }>("POST", `${base(sectionId)}/classes`, data).then(one),
  update: (sectionId: string, key: string, data: ClassInput) =>
    api<{ class: ClassSession }>("PATCH", `${base(sectionId)}/classes/${id(key)}`, data).then(one),
  cancel: (sectionId: string, key: string) =>
    api<{ class: ClassSession }>("POST", `${base(sectionId)}/classes/${id(key)}/cancel`).then(one),
};

// ---- The signed-in user's timetable --------------------------------------------

export const meApi = {
  /** Classes on `days` Dhaka days from `from` ("YYYY-MM-DD", default today), cancelled included. */
  schedule: (days: number, from?: string) =>
    api<{ from: string; days: number; today: string; classes: ClassSession[] }>(
      "GET",
      `/me/schedule?days=${days}${from ? `&from=${from}` : ""}`,
    ),
  routine: () =>
    api<{ semester: { id: string; name: string } | null; slots: RoutineSlot[] }>("GET", "/me/routine"),
};

/** Students may join from 10 minutes before the start until the end (LIVE-06). */
export const JOIN_EARLY_MS = 10 * 60_000;
export const canJoinNow = (c: ClassSession, now = Date.now()) =>
  !!c.joinUrl &&
  c.status !== "CANCELLED" &&
  now >= new Date(c.startsAt).getTime() - JOIN_EARLY_MS &&
  now < new Date(c.endsAt).getTime();
