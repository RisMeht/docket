"use client";
import { useMemo } from "react";
import { useAssignments } from "@/lib/hooks";
import { openAssignment } from "@/lib/open-item";
import { ScanIcon } from "@/components/scan/scan-icon";
import { friendlyCourseName } from "@/lib/course-name";
import { useScanDevice } from "@/lib/scan/device";

/** Assignments that take a file, not done, due in the next `days`. */
export function scannable<T extends { status: string; hidden: boolean; submissionTypes: string[]; dueAt: string | null }>(list: T[], now = Date.now(), days = 7): T[] {
  return list.filter((a) => a.status !== "completed" && a.status !== "excused" && !a.hidden && a.submissionTypes.includes("online_upload") && !!a.dueAt && Date.parse(a.dueAt) > now - 86_400_000 && Date.parse(a.dueAt) - now < days * 86_400_000);
}

/** Opens an assignment with its scanner up. */
export function openScan(id: string) {
  const u = new URL(window.location.href);
  u.searchParams.set("scan", "1");
  window.history.replaceState(window.history.state, "", u.toString());
  openAssignment(id);
}

/** In the + window: "Scan homework for…" with the work that takes a file. */
export function ScanPicker({ onPick }: { onPick: () => void }) {
  const { assignments } = useAssignments();
  const scanHere = useScanDevice();
  const list = useMemo(() => scannable(assignments).sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")).slice(0, 4), [assignments]);
  if (!scanHere || !list.length) return null;
  return (
    <div className="border-t border-border px-5 py-3 sm:px-6">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle"><ScanIcon className="size-3.5" />Scan homework for</p>
      <ul className="mt-1.5 flex flex-col">
        {list.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => { onPick(); openScan(a.id); }} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[12px] px-2 text-left text-[14px] transition-colors hover:bg-overlay-hover">
              <span className="min-w-0 truncate font-medium text-foreground">{a.name}</span>
              <span className="shrink-0 text-[12px] text-foreground-muted">{friendlyCourseName(a.course.courseCode, a.course.name)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
