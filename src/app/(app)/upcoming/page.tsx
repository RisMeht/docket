"use client";

import { CalendarDays } from "@/components/icons";
import { FilteredAssignmentView } from "@/components/assignment/filtered-assignment-view";

export default function UpcomingPage() {
  const now = new Date().toISOString();
  return (
    <FilteredAssignmentView
      title="Upcoming"
      subtitle="Everything coming up, soonest first"
      // "upcoming" also covers past-dated items with nothing to submit
      // (never "overdue") — exclude those here since a page titled
      // "Upcoming" should only show what's actually ahead.
      filter={(a) => a.status === "due_today" || (a.status === "upcoming" && a.dueAt !== null && a.dueAt >= now)}
      sort={(a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")}
      emptyTitle="Nothing coming up"
      emptyDescription="New assignments show up here once they're on Canvas."
      emptyIcon={<CalendarDays className="size-8 text-foreground-subtle" />}
    />
  );
}
