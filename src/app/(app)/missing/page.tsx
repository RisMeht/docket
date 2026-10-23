"use client";

import { PartyPopper } from "@/components/icons";
import { FilteredAssignmentView } from "@/components/assignment/filtered-assignment-view";

export default function MissingPage() {
  return (
    <FilteredAssignmentView
      title="Missing"
      subtitle="Past due and not turned in"
      filter={(a) => a.status === "missing" || a.status === "overdue"}
      sort={(a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")}
      emptyTitle="Nothing missing"
      emptyDescription="Everything you need to turn in is either done, excused or not due yet."
      emptyIcon={<PartyPopper className="size-8 text-foreground-subtle" />}
    />
  );
}
