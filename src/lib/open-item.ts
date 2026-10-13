/**
 * Opening an assignment or task window, instantly.
 *
 * The windows are driven by the URL (?assignment=, ?task=, ?comment=) so
 * links, notifications and the back button all work. But `router.push` with
 * a changed query is a real navigation: on this app's dynamic layout it asks
 * the server first, which is why windows sometimes opened late or not at
 * all. The History API updates the URL (and `useSearchParams`) right away
 * with no round trip.
 */
function apply(patch: Record<string, string | null>, mode: "push" | "replace") {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  }
  const next = url.pathname + url.search + url.hash;
  if (next === window.location.pathname + window.location.search + window.location.hash) return;
  if (mode === "push") window.history.pushState(null, "", next);
  else window.history.replaceState(null, "", next);
}

export function openAssignment(id: string, commentId?: string | number | null) {
  apply({ assignment: id, comment: commentId == null ? null : String(commentId) }, "push");
}

export function openTask(id: string) {
  apply({ task: id }, "push");
}

/** Swap which item a window shows without adding history. */
export function replaceTask(id: string) {
  apply({ task: id }, "replace");
}

export function closeAssignment() {
  apply({ assignment: null, comment: null }, "replace");
}

export function closeTask() {
  apply({ task: null }, "replace");
}
