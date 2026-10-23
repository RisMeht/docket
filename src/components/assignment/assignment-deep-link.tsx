"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { closeAssignment } from "@/lib/open-item";
import { AssignmentDetail } from "@/components/assignment/assignment-detail";
import { useAssignmentActions } from "@/lib/hooks";
import { useLastDefined } from "@/lib/use-last-defined";

/** Opens an assignment from the URL (?assignment=<id>) on any page — used
 * by the assistant ("open my essay") and links that point at one item. */
function DeepLink() {
  const params = useSearchParams();
  const id = params.get("assignment");
  const { assignments, timezone, toggleComplete, toggleStar, update } = useAssignmentActions({ includeHidden: true });
  const current = id ? assignments.find((a) => a.id === id) : undefined;
  const shown = useLastDefined(current);
  if (!shown) return null;

  return (
    <AssignmentDetail
      assignment={shown}
      timezone={timezone ?? "America/New_York"}
      open={!!current}
      onOpenChange={(v) => !v && closeAssignment()}
      onToggleComplete={toggleComplete}
      onToggleStar={toggleStar}
      onUpdated={(aid, patch) => update(aid, patch)}
    />
  );
}

export function AssignmentDeepLink() {
  return (
    <Suspense>
      <DeepLink />
    </Suspense>
  );
}
