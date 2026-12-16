/** Pages a student can turn off in Settings > Features (2026-12-15). They
 * are all on by default; off removes them from More, search and the
 * sidebar. The page itself still opens from a link. Keep the ids in step
 * with parseDisplay's list (display-settings.ts). */
export const EXTRA_PAGES = [
  { id: "notes", href: "/notes", label: "Notes", hint: "Your own notes and ideas" },
  { id: "flashcards", href: "/flashcards", label: "Flashcards", hint: "Study decks for your classes" },
  { id: "scans", href: "/scans", label: "Scans", hint: "Homework you scanned" },
  { id: "files", href: "/files", label: "My files", hint: "Your files from Canvas" },
  { id: "activity", href: "/activity", label: "Recent activity", hint: "Grades, feedback and updates" },
  { id: "analytics", href: "/analytics", label: "Insights", hint: "Your workload over time" },
  { id: "office-hours", href: "/office-hours", label: "Office hours", hint: "Find a time with your teacher" },
  { id: "groups", href: "/groups", label: "Groups", hint: "Your groups and who leads them" },
  { id: "projects", href: "/projects", label: "Projects", hint: "Group projects you share" },
] as const;

export type ExtraPageId = (typeof EXTRA_PAGES)[number]["id"];

/** The extra page an href belongs to, if any ("/notes?new=1" → notes). */
export function extraPageOf(href: string | undefined): ExtraPageId | null {
  if (!href) return null;
  const path = href.split(/[?#]/)[0];
  return EXTRA_PAGES.find((p) => path === p.href || path.startsWith(`${p.href}/`))?.id ?? null;
}

export function isPageHidden(href: string | undefined, hidden: readonly string[]): boolean {
  const id = extraPageOf(href);
  return !!id && hidden.includes(id);
}
