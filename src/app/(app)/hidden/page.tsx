"use client";

import { EyeOff } from "@/components/icons";
import { FilteredAssignmentView } from "@/components/assignment/filtered-assignment-view";

export default function HiddenPage() {
  return (
    <FilteredAssignmentView
      title="Hidden"
      subtitle="Kept off Today. They still show in their class and on the calendar"
      filter={(a) => a.hidden}
      sort={(a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")}
      emptyTitle="Nothing hidden"
      emptyDescription="Hide an assignment from Today (the eye button on its row, or in its window) and it's listed here."
      emptyIcon={<EyeOff className="size-7 text-foreground-subtle" />}
    />
  );
}
