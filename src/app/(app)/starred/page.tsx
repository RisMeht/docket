"use client";

import { RowList } from "@/components/motion/presence";
import { Star } from "@/components/icons";
import { AssignmentRow } from "@/components/assignment/assignment-row";
import { TaskRow } from "@/components/task/task-row";
import { useAssignmentActions, useTaskActions, useTasks } from "@/lib/hooks";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";
import { isOpenStarredAssignment, isOpenStarredTask } from "@/lib/counts";

export default function StarredPage() {
  const { assignments, timezone, isLoading, toggleComplete, toggleStar, update } = useAssignmentActions();
  const { tasks } = useTasks();

  const tz = timezone ?? "America/New_York";
  // Starred and still to do (lib/counts); done starred work is in Done.
  const starredAssignments = assignments.filter(isOpenStarredAssignment);
  const starredTasks = tasks.filter(isOpenStarredTask);
  const isEmpty = starredAssignments.length === 0 && starredTasks.length === 0;

  const { toggleComplete: toggleTask, toggleStar: toggleTaskStar, remove: deleteTask, update: updateTask } = useTaskActions();

  if (isLoading) {
    return (
      <Page>
        <PageHeading title="Starred" subtitle="What you pinned to keep an eye on" />
        <div className="h-40 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
      </Page>
    );
  }

  if (isEmpty) {
    return (
      <Page>
        <PageHeading title="Starred" subtitle="What you pinned to keep an eye on" />
        <div className="glass flex flex-col items-center gap-2 rounded-[var(--radius-lg)] px-6 py-14 text-center">
          <Star className="size-7 text-foreground-subtle" />
          <p className="text-[15px] font-semibold text-foreground">Nothing starred</p>
          <p className="max-w-sm text-[14px] text-foreground-muted">Tap the star on any assignment or task to keep it here.</p>
        </div>
      </Page>
    );
  }

  return (
    <Page>
    <PageHeading title="Starred" subtitle={`${starredAssignments.length + starredTasks.length} starred`} />
    <RowList className="glass relative flex flex-col gap-0.5 rounded-[var(--radius-lg)] p-1">
      {starredAssignments.map((a) => (
        <AssignmentRow
            leavesOnToggle
          key={a.id}
          assignment={a}
          timezone={tz}
          onToggleComplete={toggleComplete}
          onToggleStar={toggleStar}
          onUpdated={(id, patch) => update(id, patch)}
        />
      ))}
      {starredTasks.map((t) => (
        <TaskRow
            leavesOnToggle
          key={t.id}
          task={t}
          timezone={tz}
          onToggleComplete={toggleTask}
          onToggleStar={toggleTaskStar}
          onDelete={deleteTask}
          onUpdated={updateTask}
        />
      ))}
    </RowList>
    </Page>
  );
}
