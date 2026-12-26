"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useUser, useAuth } from "./auth-provider";
import { Avatar } from "./avatar";
import { NotificationBell } from "./notification-bell";
import { ROLE_LABELS, type Role } from "@/lib/types";

type NavItem = { href: string; label: string; roles?: Role[] };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/sections", label: "Sections", roles: ["SUPER_ADMIN", "ADMIN", "DEPT_HEAD"] },
  { href: "/sections", label: "My sections", roles: ["TEACHER"] },
  { href: "/sections", label: "My courses", roles: ["STUDENT"] },
  { href: "/schedule", label: "My schedule", roles: ["TEACHER", "STUDENT"] },
  { href: "/admin/users", label: "Users", roles: ["SUPER_ADMIN", "ADMIN"] },
  { href: "/admin/departments", label: "Departments", roles: ["SUPER_ADMIN"] },
  { href: "/admin/departments", label: "Programs", roles: ["ADMIN"] },
  { href: "/admin/courses", label: "Courses", roles: ["SUPER_ADMIN", "ADMIN"] },
  { href: "/admin/semesters", label: "Semesters", roles: ["SUPER_ADMIN"] },
  { href: "/profile", label: "My profile" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const user = useUser();
  const { logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const items = NAV.filter((i) => !i.roles || i.roles.includes(user.role));

  async function signOut() {
    await logout().catch(() => {});
    router.replace("/login");
  }

  const links = items.map((item) => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={
          "block rounded-md px-3 py-2 text-sm font-medium " +
          (active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")
        }
      >
        {item.label}
      </Link>
    );
  });

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
          <button
            type="button"
            className="-ml-1 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex size-7 items-center justify-center rounded-md bg-brand-600 text-sm font-bold text-white">
              K
            </span>
            KYAU LMS
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <NotificationBell />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-tight text-slate-900">{user.name}</p>
              <p className="text-xs text-slate-500">{ROLE_LABELS[user.role]}</p>
            </div>
            <Avatar user={user} size={34} />
            <button
              type="button"
              onClick={signOut}
              className="rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Sign out
            </button>
          </div>
        </div>
        {open && <nav className="space-y-1 border-t border-slate-200 px-4 py-3 md:hidden">{links}</nav>}
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-8 px-4 py-6 md:py-8">
        <nav className="hidden w-48 shrink-0 space-y-1 md:block">{links}</nav>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
