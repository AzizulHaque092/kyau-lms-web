import { api } from "./api";

// One function per backend endpoint (backend/src/modules/notifications/notifications.routes.ts).

export type NotificationType =
  | "ASSIGNMENT_POSTED"
  | "ASSIGNMENT_DUE"
  | "GRADE_RELEASED"
  | "CLASS_CHANGED"
  | "CLASS_CANCELLED"
  | "CLASS_STARTING"
  | "QUIZ_PUBLISHED"
  | "LOW_ATTENDANCE";

export type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  /** A path in this app, e.g. /sections/<id>/assignments/<id>. */
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

type Page = { notifications: Notification[]; unreadCount: number; nextBefore: string | null };

export const notificationsApi = {
  list: ({ limit = 20, before, unread }: { limit?: number; before?: string; unread?: boolean } = {}) => {
    const q = new URLSearchParams({ limit: String(limit) });
    if (before) q.set("before", before);
    if (unread) q.set("unread", "true");
    return api<Page>("GET", `/notifications?${q}`);
  },
  unreadCount: () => api<{ unreadCount: number }>("GET", "/notifications/unread-count").then((r) => r.unreadCount),
  markRead: (id: string) =>
    api<{ unreadCount: number }>("PATCH", `/notifications/${encodeURIComponent(id)}/read`).then((r) => r.unreadCount),
  markAllRead: () => api<{ unreadCount: number }>("POST", "/notifications/read-all").then((r) => r.unreadCount),
};

/** "just now", "5 min ago", "3 h ago", "2 days ago" */
export function timeAgo(iso: string, now: number) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** Tells every open bell that the unread count changed (e.g. after "mark all as read" on the page). */
export const UNREAD_CHANGED = "kyau-unread-changed";
export const announceUnread = (count: number) =>
  window.dispatchEvent(new CustomEvent<number>(UNREAD_CHANGED, { detail: count }));
