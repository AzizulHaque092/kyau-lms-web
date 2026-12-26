import type { Semester } from "@/lib/types";
import { Badge } from "./ui";

export function SemesterBadge({ semester }: { semester: Pick<Semester, "isCurrent" | "isPast"> }) {
  if (semester.isCurrent) return <Badge tone="green">Current</Badge>;
  if (semester.isPast) return <Badge>Ended · read-only</Badge>;
  return <Badge tone="brand">Upcoming</Badge>;
}
