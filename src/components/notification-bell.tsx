"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";
import {
  announceUnread,
  type Notification,
  notificationsApi,
  timeAgo,
  UNREAD_CHANGED,
} from "@/lib/notifications";
import { useNow } from "./classes";
import { Spinner } from "./ui";

const POLL_MS = 60_000;

/** The header bell: unread count, and the latest notifications in a panel. */
export function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const now = useNow();

  const refreshCount = useCallback(() => {
    notificationsApi.unreadCount().then(setUnread, () => {}); // a missed poll is retried on the next one
  }, []);

  // Poll, and look again when the tab comes back into view or the page changes.
  useEffect(() => {
    refreshCount();
    const timer = setInterval(() => document.visibilityState === "visible" && refreshCount(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refreshCount();
    const onChanged = (e: Event) => setUnread((e as CustomEvent<number>).detail);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(UNREAD_CHANGED, onChanged);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(UNREAD_CHANGED, onChanged);
    };
  }, [refreshCount, pathname]);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    setError(null);
    notificationsApi.list({ limit: 8 }).then(
      (page) => {
        setItems(page.notifications);
        setUnread(page.unreadCount);
      },
      (err) => setError(errorMessage(err)),
    );
  }

  async function openItem(n: Notification) {
    setOpen(false);
    if (!n.readAt) {
      setItems((list) => list?.map((i) => (i.id === n.id ? { ...i, readAt: new Date().toISOString() } : i)) ?? null);
      notificationsApi.markRead(n.id).then(announceUnread, () => {});
    }
    if (n.link) router.push(n.link);
  }

  async function readAll() {
    try {
      announceUnread(await notificationsApi.markAllRead());
      setItems((list) => list?.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() })) ?? null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
      >
        <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg bg-white shadow-lg ring-1 ring-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-xs font-semibold text-brand-700 hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          {error && <p className="px-4 py-3 text-sm text-red-600">{error}</p>}
          {!items && !error ? (
            <div className="flex justify-center py-6 text-brand-600">
              <Spinner />
            </div>
          ) : items && items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">Nothing yet.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items?.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50 ${n.readAt ? "" : "bg-brand-50/40"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-brand-600"}`}
                    />
                    <span className="min-w-0">
                      <span className={`block text-sm ${n.readAt ? "text-slate-700" : "font-semibold text-slate-900"}`}>
                        {n.title}
                      </span>
                      {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-slate-600">{n.body}</span>}
                      <span className="mt-1 block text-xs text-slate-400">{timeAgo(n.createdAt, now)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-slate-100 px-4 py-2.5 text-center text-sm font-semibold text-brand-700 hover:bg-slate-50"
          >
            See all
          </Link>
        </div>
      )}
    </div>
  );
}
