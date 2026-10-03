"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AssignmentDetail } from "@/components/assignment/assignment-detail";
import { useAssignmentActions } from "@/lib/hooks";
import { useLastDefined } from "@/lib/use-last-defined";

/** Opens an assignment from the URL (?assignment=<id>) on any page — used
 * by the assistant ("open my essay") and links that point at one item. */
function DeepLink() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const id = params.get("assignment");
  const { assignments, timezone, toggleComplete, toggleStar, update } = useAssignmentActions();
  const current = id ? assignments.find((a) => a.id === id) : undefined;
  const shown = useLastDefined(current);
  if (!shown) return null;

  function close() {
    const next = new URLSearchParams(params.toString());
    next.delete("assignment");
    next.delete("comment");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <AssignmentDetail
      assignment={shown}
      timezone={timezone ?? "America/New_York"}
      open={!!current}
      onOpenChange={(v) => !v && close()}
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
