// NFR-12: dates are stored in UTC and shown in Dhaka time.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** Only allow same-app paths as a post-login destination (no open redirects). */
export function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/dashboard";
}

// A calendar day such as a semester's start ("2027-01-10") has no time zone: show it as is.
const dayFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
export const formatDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));

// ---- Date and time in Dhaka (UTC+6 all year, no daylight saving) -------------

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** "Fri, 15 Jan 2027, 10:00 am" */
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
/** "10:00 am" */
export const formatTime = (iso: string) => timeFormat.format(new Date(iso));

const DHAKA_OFFSET_MS = 6 * 3600_000;

/** An instant as the value of an <input type="datetime-local">, in Dhaka time. */
export const toDhakaInput = (iso: string) => new Date(new Date(iso).getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 16);

/** An <input type="datetime-local"> value, read as Dhaka time, for the API. */
export const fromDhakaInput = (local: string) => `${local}:00+06:00`;

/** "1.4 MB" */
export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const dayHeading = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
/** "Thursday, 3 December" for a Dhaka day "YYYY-MM-DD". */
export const formatDayHeading = (day: string) => dayHeading.format(new Date(`${day}T00:00:00Z`));

/** The Dhaka calendar day of an instant, "YYYY-MM-DD". */
export const dhakaDay = (iso: string) => new Date(new Date(iso).getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);

export const addDays = (day: string, days: number) =>
  new Date(new Date(`${day}T00:00:00Z`).getTime() + days * 86_400_000).toISOString().slice(0, 10);

/** "10:00" → "10:00 am" */
export function formatClock(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
