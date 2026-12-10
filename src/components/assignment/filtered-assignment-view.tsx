"use client";

import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion";

import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { useMemo, type ReactNode } from "react";
import { motion } from "framer-motion";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { RowList, ExitGroup, GroupList } from "@/components/motion/presence";
import { useAssignmentActions } from "@/lib/hooks";
import type { AssignmentDTO } from "@/lib/types";
import type { AssignmentStatus } from "@/lib/status";
import { DateTime } from "luxon";

interface Group {
  key: string;
  label: string;
  items: AssignmentDTO[];
}

/** Done work, by when you finished it: this week, last week, then months. */
function groupByFinished(assignments: AssignmentDTO[], timezone: string): Group[] {
  const now = DateTime.now().setZone(timezone);
  const thisWeek = now.startOf("week");
  const lastWeek = thisWeek.minus({ weeks: 1 });
  const groups = new Map<string, Group>();
  for (const a of assignments) {
    const iso = a.completedAt ?? a.submittedAt ?? a.dueAt;
    const d = iso ? DateTime.fromISO(iso).setZone(timezone) : null;
    const [key, label] = !d ? ["none", "Earlier"] : d >= thisWeek ? ["week", "This week"] : d >= lastWeek ? ["last", "Last week"] : [d.toFormat("yyyy-LL"), d.hasSame(now, "year") ? d.toFormat("LLLL") : d.toFormat("LLLL yyyy")];
    if (!groups.has(key)) groups.set(key, { key, label, items: [] });
    groups.get(key)!.items.push(a);
  }
  return [...groups.values()];
}

function groupByDueDate(assignments: AssignmentDTO[], timezone: string): Group[] {
  const groups = new Map<string, Group>();
  const now = DateTime.now().setZone(timezone);

  for (const a of assignments) {
    let key: string;
    let label: string;
    if (!a.dueAt) {
      key = "none";
      label = "No due date";
    } else {
      const dt = DateTime.fromISO(a.dueAt, { zone: "utc" }).setZone(timezone);
      key = dt.toISODate() ?? "none";
      if (dt.hasSame(now, "day")) label = "Today";
      else if (dt.hasSame(now.plus({ days: 1 }), "day")) label = "Tomorrow";
      else if (dt.hasSame(now.minus({ days: 1 }), "day")) label = "Yesterday";
      else label = dt.toFormat("EEEE, MMMM d");
    }
    if (!groups.has(key)) groups.set(key, { key, label, items: [] });
    groups.get(key)!.items.push(a);
  }

  return [...groups.values()].sort((a, b) => {
    if (a.key === "none") return 1;
    if (b.key === "none") return -1;
    return a.key.localeCompare(b.key);
  });
}

interface Props {
  title: string;
  /** A sentence under the title; the count is added in front of it. */
  subtitle?: string;
  filter: (a: AssignmentDTO) => boolean;
  sort?: (a: AssignmentDTO, b: AssignmentDTO) => number;
  /** Group by due date (true), by when it was finished ("finished"), or not at all. */
  group?: boolean | "finished";
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: ReactNode;
}

export function FilteredAssignmentView({ title, subtitle, filter, sort, group = true, emptyTitle, emptyDescription, emptyIcon }: Props) {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();

  const filtered = useMemo(() => {
    const items = assignments.filter(filter);
    return sort ? [...items].sort(sort) : items;
  }, [assignments, filter, sort]);

  const groups = useMemo(
    () => (group === "finished" ? groupByFinished(filtered, timezone ?? "America/New_York") : group ? groupByDueDate(filtered, timezone ?? "America/New_York") : [{ key: "all", label: "", items: filtered }]),
    [filtered, timezone, group]
  );

  if (isLoading) {
    return (
      <Page>
        <PageHeading title={title} subtitle={subtitle} />
        <div className="h-64 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
      </Page>
    );
  }

  if (filtered.length === 0) {
    return (
      <Page>
        <PageHeading title={title} subtitle={subtitle} />
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION.content / 1000 }}
          className="glass flex flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] px-6 py-14 text-center"
        >
          {emptyIcon}
          <p className="text-[15px] font-semibold text-foreground">{emptyTitle}</p>
          <p className="max-w-sm text-[14px] text-foreground-muted">{emptyDescription}</p>
        </motion.div>
      </Page>
    );
  }

  return (
    <Page>
    <PageHeading title={title} subtitle={`${filtered.length} ${filtered.length === 1 ? "assignment" : "assignments"}${subtitle ? `. ${subtitle}` : ""}`} />
    {/* One sheet for the whole list: days are quiet headers inside it, not
        a stack of separate cards. */}
    <div className="glass relative overflow-hidden rounded-[var(--radius-xl)]">
    <GroupList className="flex flex-col">
      {groups.map((g, i) => (
        <ExitGroup key={g.key} gap={0}>
          {/* Groups further down skip layout and paint until scrolled near
              (Done can run to hundreds of rows). Not the first two: Chrome
              draws the first frame at the size guess, so anything on screen
              must be laid out for real. */}
          <div className={cn(i >= 2 && "cv-group", i > 0 && "border-t border-[var(--hairline)]")} style={i >= 2 ? { containIntrinsicSize: `auto ${40 + g.items.length * 73}px` } : undefined}>
          {g.label && (
            <div className="flex items-baseline gap-2 px-5 pb-0.5 pt-4">
              <h2 className="text-[13px] font-semibold text-foreground-muted">{g.label}</h2>
              <span className="ml-auto text-[12px] tabular-nums text-foreground-subtle">{g.items.length}</span>
            </div>
          )}
          <RowList className="relative flex flex-col gap-0.5 p-1.5">
            {g.items.map((a) => (
              <AssignmentRow
                leavesOnToggle
                key={a.id}
                assignment={a}
                timezone={timezone ?? "America/New_York"}
                onToggleComplete={toggleComplete}
                onToggleStar={toggleStar}
                onUpdated={update}
              />
            ))}
          </RowList>
          </div>
        </ExitGroup>
      ))}
    </GroupList>
    </div>
    </Page>
  );
}

export type { AssignmentStatus };
