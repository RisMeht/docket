"use client";

import { CheckCircle2 } from "lucide-react";
import { FilteredAssignmentView } from "@/components/assignment/filtered-assignment-view";

export default function CompletedPage() {
  return (
    <FilteredAssignmentView
      filter={(a) => a.status === "completed"}
      sort={(a, b) => (b.completedAt ?? b.submittedAt ?? "").localeCompare(a.completedAt ?? a.submittedAt ?? "")}
      group={false}
      emptyTitle="Nothing completed yet"
      emptyDescription="Assignments you finish — in Canvas or manually here — will show up in this list."
      emptyIcon={<CheckCircle2 className="size-8 text-foreground-subtle" />}
    />
  );
}
