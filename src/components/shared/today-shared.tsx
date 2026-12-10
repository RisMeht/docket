"use client";

import useSWR from "swr";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Users, ChevronRight } from "@/components/icons";
import { fetcher } from "@/lib/types";
import type { MyShared } from "@/lib/shared/service";

/* Group work on Today: tasks assigned to me in shared projects, soonest
   first. Hidden when there are none or the feature is off (404). */
export function TodayShared() {
  const { data } = useSWR<{ work: MyShared[] }>("/api/shared?work=1", fetcher, { refreshInterval: (d) => (d ? 60_000 : 0), shouldRetryOnError: false, errorRetryCount: 0, revalidateOnFocus: true });
  const work = data?.work ?? [];
  if (!work.length) return null;
  const due = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : null);
  return (
    <section aria-label="Group work" className="glass rounded-[var(--radius-xl)] p-3.5">
      <h2 className="mb-1.5 flex items-center gap-2 px-1 text-[13px] font-semibold text-foreground-muted">
        <Users className="size-4" weight="duotone" /> Group work
      </h2>
      <ul className="flex flex-col">
        {work.slice(0, 5).map((w) => (
          <li key={`${w.projectId}:${w.itemId ?? "task"}`}>
            <Link href={`/projects?p=${w.projectId}`} className="hover-surface flex min-h-11 items-center gap-3 rounded-[12px] px-2 py-1.5">
              <span className={`size-2.5 shrink-0 rounded-full ${w.status === "doing" ? "bg-accent" : "border-2 border-foreground/25"}`} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{w.title}</span>
                <span className="block truncate text-[12px] text-foreground-muted">{[w.itemId ? w.projectTitle : "Shared task", due(w.dueAt)].filter(Boolean).join(" · ")}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
