"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useNow } from "@/components/classes";
import { Alert, Button, Card, FullPageSpinner } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { announceUnread, type Notification, notificationsApi, timeAgo } from "@/lib/notifications";

const PAGE = 20;

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();

  useEffect(() => {
    let cancelled = false;
    notificationsApi.list({ limit: PAGE, unread: unreadOnly }).then(
      (page) => {
        if (cancelled) return;
        setItems(page.notifications);
        setNext(page.nextBefore);
        setUnread(page.unreadCount);
        setError(null);
      },
      (err) => !cancelled && setError(errorMessage(err)),
    );
    return () => {
      cancelled = true;
    };
  }, [unreadOnly]);

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const stamp = () => new Date().toISOString();
  const markRead = (n: Notification) =>
    run(n.id, async () => {
      const count = await notificationsApi.markRead(n.id);
      setUnread(count);
      announceUnread(count);
      setItems((list) => list?.map((i) => (i.id === n.id ? { ...i, readAt: stamp() } : i)) ?? null);
    });

  return (
    <div className="space-y-6">
      <title>Notifications · KYAU LMS</title>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">
            {unread ? `${unread} unread` : "All caught up"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1" role="radiogroup" aria-label="Show">
            {[false, true].map((u) => (
              <button
                key={String(u)}
                type="button"
                role="radio"
                aria-checked={unreadOnly === u}
                onClick={() => {
                  setItems(null);
                  setUnreadOnly(u);
                }}
                className={`rounded px-3 py-1 text-sm font-semibold ${unreadOnly === u ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
              >
                {u ? "Unread" : "All"}
              </button>
            ))}
          </div>
          {unread > 0 && (
            <Button
              variant="secondary"
              loading={busy === "all"}
              onClick={() =>
                run("all", async () => {
                  announceUnread(await notificationsApi.markAllRead());
                  setUnread(0);
                  setItems((list) => (unreadOnly ? [] : (list?.map((i) => ({ ...i, readAt: i.readAt ?? stamp() })) ?? null)));
                })
              }
            >
              Mark all as read
            </Button>
          )}
        </div>
      </div>

      {error && <Alert>{error}</Alert>}

      {!items ? (
        !error && <FullPageSpinner />
      ) : (
        <Card>
          {items.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              {unreadOnly ? "No unread notifications." : "No notifications yet."}
            </p>
          ) : (
            <ul className="-my-3 divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.id} className="flex gap-3 py-3">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-brand-600"}`}
                  />
                  <div className="min-w-0 flex-1">
                    {n.link ? (
                      <Link
                        href={n.link}
                        onClick={() => !n.readAt && markRead(n)}
                        className={`text-sm hover:underline ${n.readAt ? "text-slate-700" : "font-semibold text-slate-900"}`}
                      >
                        {n.title}
                      </Link>
                    ) : (
                      <p className={`text-sm ${n.readAt ? "text-slate-700" : "font-semibold text-slate-900"}`}>{n.title}</p>
                    )}
                    {n.body && <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>}
                    <p className="mt-1 text-xs text-slate-400" title={formatDateTime(n.createdAt)}>
                      {timeAgo(n.createdAt, now)}
                    </p>
                  </div>
                  {!n.readAt && (
                    <Button variant="ghost" className="self-start px-2 py-1 text-xs" loading={busy === n.id} onClick={() => markRead(n)}>
                      Mark read
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {next && (
            <div className="mt-6 flex justify-center">
              <Button
                variant="secondary"
                loading={busy === "more"}
                onClick={() =>
                  run("more", async () => {
                    const page = await notificationsApi.list({ limit: PAGE, before: next, unread: unreadOnly });
                    setItems((list) => [...(list ?? []), ...page.notifications]);
                    setNext(page.nextBefore);
                  })
                }
              >
                Load older
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
