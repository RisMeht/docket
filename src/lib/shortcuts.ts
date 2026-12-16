/**
 * Every keyboard shortcut in one place. The key handler in the top bar and
 * the shortcuts window both read this, so the list a student sees is always
 * the list that works.
 */

/** Press G, then one of these keys, to jump to a page. */
export const GO_TO: { key: string; href: string; label: string }[] = [
  { key: "t", href: "/today", label: "Today" },
  { key: "c", href: "/calendar", label: "Calendar" },
  { key: "i", href: "/inbox", label: "Inbox" },
  { key: "g", href: "/grades", label: "Grades" },
  { key: "k", href: "/courses", label: "Classes" },
  { key: "m", href: "/today?tab=missing", label: "Missing work" },
  { key: "n", href: "/notes", label: "Notes" },
  { key: "s", href: "/settings", label: "Settings" },
];

export const SHORTCUT_GROUPS: { title: string; items: { keys: string[]; label: string }[] }[] = [
  {
    title: "Find things",
    items: [
      { keys: ["⌘", "K", "or", "/"], label: "Search everything" },
      { keys: ["Tab"], label: "Ask Docket (while searching)" },
    ],
  },
  {
    title: "Go to",
    items: GO_TO.map((g) => ({ keys: ["G", g.key.toUpperCase()], label: g.label })),
  },
  {
    title: "Do things",
    items: [
      { keys: ["N"], label: "New task" },
      { keys: ["⌘", "\\"], label: "Hide or show the sidebar" },
      { keys: ["R"], label: "Sync with Canvas" },
      { keys: ["F"], label: "Full screen (in an assignment)" },
      { keys: ["?"], label: "Show these shortcuts" },
    ],
  },
];

/** True when a key press is going into a text field, so shortcuts stay out of the way. */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
}
