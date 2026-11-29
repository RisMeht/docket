/**
 * What a broadcast's button can do. Stored in the broadcast's `ctaUrl`:
 * a page ("/today"), a link ("https://…"), or an in-app action
 * ("docket:assistant"). No schema change needed.
 */
export const CTA_ACTIONS = [
  { id: "docket:updates", label: "Open What's new" },
  { id: "docket:assistant", label: "Open the assistant" },
  { id: "docket:bug", label: "Open the feedback window" },
  { id: "docket:idea", label: "Ask for a feature idea" },
  { id: "docket:study", label: "Plan study for a test" },
  { id: "docket:workload", label: "Show the next two weeks" },
  { id: "docket:search", label: "Open search" },
  { id: "docket:new-task", label: "Add a new task" },
  { id: "docket:plan-tomorrow", label: "Plan tomorrow" },
  { id: "docket:themes", label: "Open themes" },
  { id: "docket:tour", label: "Start the tutorial" },
  { id: "docket:rewards-tour", label: "Open the Rewards tutorial" },
  { id: "docket:messages", label: "Open messages from me" },
] as const;

export const CTA_PAGES = [
  { id: "/today", label: "Today" },
  { id: "/calendar", label: "Calendar" },
  { id: "/inbox", label: "Inbox" },
  { id: "/grades", label: "Grades" },
  { id: "/notes", label: "Notes" },
  { id: "/settings", label: "Settings" },
  { id: "/updates", label: "What's new" },
];


export const CTA_ACTION_IDS: readonly string[] = CTA_ACTIONS.map((a) => a.id);

export function isValidCta(url: string) {
  return /^(https?:\/\/|\/)/.test(url) || CTA_ACTION_IDS.includes(url);
}
