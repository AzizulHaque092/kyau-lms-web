import { apiAsset } from "@/lib/api";
import type { User } from "@/lib/types";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

// A plain <img>: the photo needs the user's cookies, which next/image's optimizer
// (running on the Next.js server) would not send.
export function Avatar({ user, size = 36 }: { user: Pick<User, "name" | "photoUrl">; size?: number }) {
  if (user.photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={apiAsset(user.photoUrl)}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full bg-slate-200 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(user.name)}
    </span>
  );
}
