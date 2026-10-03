"use client";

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
  filter: (a: AssignmentDTO) => boolean;
  sort?: (a: AssignmentDTO, b: AssignmentDTO) => number;
  group?: boolean;
  emptyTitle: string;
  emptyDescription: string;
  emptyIcon?: ReactNode;
}

export function FilteredAssignmentView({ filter, sort, group = true, emptyTitle, emptyDescription, emptyIcon }: Props) {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();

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
      <div className="flex flex-col gap-2 p-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-[var(--radius-md)] bg-surface" />
        ))}
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="glass mx-4 my-10 flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] px-6 py-16 text-center md:mx-auto md:max-w-md"
      >
        {emptyIcon}
        <p className="text-[15px] font-medium text-foreground">{emptyTitle}</p>
        <p className="max-w-sm text-sm text-foreground-muted">{emptyDescription}</p>
      </motion.div>
    );
  }

  return (
    <GroupList className="stagger flex flex-col gap-6 p-4 md:p-6">
      {groups.map((g) => (
        <ExitGroup key={g.key} gap={24}>
          {g.label && <h2 className="glass-control mb-2 inline-flex rounded-[var(--radius-pill)] px-4 py-1.5 text-[13.5px] font-semibold text-foreground">{g.label}</h2>}
          <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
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
        </ExitGroup>
      ))}
    </GroupList>
  );
}

export type { AssignmentStatus };
