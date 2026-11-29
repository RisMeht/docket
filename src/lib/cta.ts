import { openUi, type UiTarget } from "@/lib/ui-bus";

export { CTA_ACTIONS, CTA_PAGES, isValidCta } from "@/lib/cta-actions";

const TARGETS: Record<string, UiTarget> = {
  "docket:assistant": "assistant",
  "docket:bug": "bug-report",
  "docket:idea": "feature-request",
  "docket:study": "planner-study",
  "docket:workload": "planner-workload",
  "docket:search": "search",
  "docket:new-task": "new-task",
  "docket:plan-tomorrow": "plan-tomorrow",
  "docket:themes": "themes",
  "docket:tour": "tour",
  "docket:rewards-tour": "rewards-tour",
  "docket:messages": "messages",
};

/** Runs a button's action. `push` is the router's push for pages. */
export function runCta(url: string, push: (path: string) => void) {
  if (url === "docket:updates") return push("/settings?tab=whatsnew");
  const target = TARGETS[url];
  if (target) return openUi(target);
  if (url.startsWith("/")) return push(url);
  window.open(url, "_blank", "noopener,noreferrer");
}
