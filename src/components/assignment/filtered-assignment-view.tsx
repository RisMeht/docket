"use client";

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
  group?: boolean;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: ReactNode;
  /** Show hidden assignments too (the Hidden page). */
  includeHidden?: boolean;
}

export function FilteredAssignmentView({ title, subtitle, filter, sort, group = true, emptyTitle, emptyDescription, emptyIcon, includeHidden = false }: Props) {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions({ includeHidden });

  const filtered = useMemo(() => {
    const items = assignments.filter(filter);
    return sort ? [...items].sort(sort) : items;
  }, [assignments, filter, sort]);

  const groups = useMemo(
    () => (group ? groupByDueDate(filtered, timezone ?? "America/New_York") : [{ key: "all", label: "", items: filtered }]),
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
          transition={{ duration: 0.3 }}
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
    <GroupList className="stagger flex flex-col gap-4">
      {groups.map((g) => (
        <ExitGroup key={g.key} gap={16}>
          <div className="glass relative rounded-[var(--radius-lg)]">
          {g.label && (
            <div className="flex items-baseline gap-2 px-4 pb-1 pt-3.5">
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">{g.label}</h2>
              <span className="ml-auto text-[13px] tabular-nums text-foreground-subtle">{g.items.length}</span>
            </div>
          )}
          <RowList className="relative flex flex-col gap-0.5 p-1">
            {g.items.map((a) => (
              <AssignmentRow
            leavesOnToggle
                key={a.id}
                assignment={a}
                timezone={timezone ?? "America/New_York"}
                onToggleComplete={toggleComplete}
                onToggleStar={toggleStar}
                onUpdated={(id, patch) => update(id, patch)}
              />
            ))}
          </RowList>
          </div>
        </ExitGroup>
      ))}
    </GroupList>
    </Page>
  );
}

export type { AssignmentStatus };
