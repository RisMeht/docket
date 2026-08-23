"use client";

import { PartyPopper } from "lucide-react";
import { FilteredAssignmentView } from "@/components/assignment/filtered-assignment-view";

export default function MissingPage() {
  return (
    <FilteredAssignmentView
      filter={(a) => a.status === "missing" || a.status === "overdue"}
      sort={(a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")}
      emptyTitle="Nothing missing"
      emptyDescription="Every assignment with a submission expectation is either turned in, excused, or not due yet."
      emptyIcon={<PartyPopper className="size-8 text-foreground-subtle" />}
    />
  );
}
