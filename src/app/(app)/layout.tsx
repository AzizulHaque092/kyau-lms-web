"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { FullPageSpinner } from "@/components/ui";

// usePathname suspends on routes with params unknown at build time (e.g. /sections/[id])
// while cacheComponents is on. Every page here waits for the session check anyway.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <SignedInOnly>{children}</SignedInOnly>
    </Suspense>
  );
}

// Client-side guard. It only decides what to *show*: the API checks the session and
// role on every request, so hiding a page here is never the real protection.
function SignedInOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (user === null) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (user?.mustChangePassword) router.replace("/change-password");
  }, [user, pathname, router]);

  if (!user || user.mustChangePassword) return <FullPageSpinner />;
  return <AppShell>{children}</AppShell>;
}
