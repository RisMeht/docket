"use client";

import { EyeOff } from "@/components/icons";
import { FilteredAssignmentView } from "@/components/assignment/filtered-assignment-view";

export default function HiddenPage() {
  return (
    <FilteredAssignmentView
      title="Hidden"
      subtitle="Kept out of your lists, calendar and reminders. Unhide one to bring it back"
      filter={(a) => a.hidden}
      sort={(a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "")}
      includeHidden
      emptyTitle="Nothing hidden"
      emptyDescription="Hide an assignment you don't need to see (the eye button on its row, or in its window) and it moves here."
      emptyIcon={<EyeOff className="size-7 text-foreground-subtle" />}
    />
  );
}
