"use client";

import { CheckCircle2 } from "@/components/icons";
import { FilteredAssignmentView } from "@/components/assignment/filtered-assignment-view";

export default function CompletedPage() {
  return (
    <FilteredAssignmentView
      title="Done"
      subtitle="Everything you have finished"
      filter={(a) => a.status === "completed"}
      sort={(a, b) => (b.completedAt ?? b.submittedAt ?? "").localeCompare(a.completedAt ?? a.submittedAt ?? "")}
      group="finished"
      emptyTitle="Nothing completed yet"
      emptyDescription="Assignments you finish, in Canvas or here, show up in this list."
      emptyIcon={<CheckCircle2 className="size-8 text-foreground-subtle" />}
    />
  );
}
