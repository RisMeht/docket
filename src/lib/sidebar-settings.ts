/** Only known internal destinations can become sidebar links. */
export const SIDEBAR_PAGES = [
  { id: "today", href: "/today", label: "Today", hint: "Your next step and everything due", icon: "sun", tourId: "today-nav" },
  { id: "calendar", href: "/calendar", label: "Calendar", hint: "Your day, week and month", icon: "calendar", tourId: "calendar-nav" },
  { id: "inbox", href: "/inbox", label: "Inbox", hint: "Teacher messages and updates", icon: "mail", tourId: "updates-nav" },
  { id: "rewards", href: "/rewards", label: "Rewards", hint: "Progress, shop and your collection", icon: "flame", tourId: "rewards-nav" },
  { id: "friends", href: "/friends", label: "Friends", hint: "Buddy streaks and friend requests", icon: "groups" },
  { id: "grades", href: "/grades", label: "Grades", hint: "Scores and what-if grades", icon: "grades" },
  { id: "notes", href: "/notes", label: "Notes", hint: "Your own notes and ideas", icon: "notes" },
  { id: "flashcards", href: "/flashcards", label: "Flashcards", hint: "Study decks for your classes", icon: "layers" },
  { id: "starred", href: "/starred", label: "Starred", hint: "Work you want to keep close", icon: "star" },
  { id: "missing", href: "/missing", label: "Missing", hint: "Past due and unfinished", icon: "alert" },
  { id: "upcoming", href: "/upcoming", label: "Upcoming", hint: "What is coming up next", icon: "calendar" },
  { id: "completed", href: "/completed", label: "Done", hint: "Finished assignments and tasks", icon: "check" },
  { id: "files", href: "/files", label: "My files", hint: "Your files from Canvas", icon: "folder" },
  { id: "scans", href: "/scans", label: "Scans", hint: "Every homework scan you've made", icon: "camera" },
  { id: "activity", href: "/activity", label: "Recent activity", hint: "Grades, feedback and updates", icon: "history" },
  { id: "groups", href: "/groups", label: "Groups", hint: "Your groups and who leads them", icon: "groups" },
  { id: "office-hours", href: "/office-hours", label: "Office hours", hint: "Find a time with your teacher", icon: "clock" },
  { id: "analytics", href: "/analytics", label: "Insights", hint: "Your workload over time", icon: "chart" },
  { id: "hidden", href: "/hidden", label: "Hidden", hint: "Work hidden from your lists", icon: "hidden" },
  { id: "updates", href: "/updates", label: "What’s new", hint: "The latest Docket improvements", icon: "sparkles" },
] as const;

export type SidebarPageId = (typeof SIDEBAR_PAGES)[number]["id"];
export interface SidebarPreferences {
  shortcuts: SidebarPageId[];
  classOrder: string[];
  classesFirst: boolean;
  classesOpen: boolean;
  width: number;
  /** Hidden on desktop (⌘\ or the sidebar button); remembered. */
  collapsed: boolean;
  /** 2 = saved after Grades came back to the default sidebar (Nov 11). */
  v: 2;
}
export const DEFAULT_SIDEBAR: SidebarPreferences = {
  shortcuts: ["today", "calendar", "inbox", "grades", "rewards"],
  classOrder: [], classesFirst: false, classesOpen: true, width: 268, collapsed: false, v: 2,
};

export function parseSidebar(raw: string | null): SidebarPreferences {
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_SIDEBAR;
    const validIds = new Set<string>(SIDEBAR_PAGES.map(page => page.id));
    const shortcuts: SidebarPageId[] = Array.isArray(value.shortcuts)
      ? [...new Set<string>(value.shortcuts.filter((id: unknown) => typeof id === "string" && validIds.has(id)))] as SidebarPageId[]
      : [...DEFAULT_SIDEBAR.shortcuts];
    // There is always a clear way home, even after editing or damaged storage.
    if (!shortcuts.includes("today")) shortcuts.unshift("today");
    // Layouts saved before Grades was a default get it back once, after
    // Inbox. Someone who removes it later (a v2 save) keeps it removed.
    if (value.v !== 2 && Array.isArray(value.shortcuts) && !shortcuts.includes("grades")) {
      const at = shortcuts.indexOf("inbox");
      shortcuts.splice(at >= 0 ? at + 1 : shortcuts.length, 0, "grades");
    }
    return {
      shortcuts,
      classOrder: Array.isArray(value.classOrder) ? [...new Set<string>(value.classOrder.filter((id: unknown) => typeof id === "string" && id.length > 0 && id.length < 150))].slice(0, 500) : [],
      classesFirst: value.classesFirst === true,
      classesOpen: typeof value.classesOpen === "boolean" ? value.classesOpen : true,
      width: typeof value.width === "number" && Number.isFinite(value.width) ? Math.min(340, Math.max(236, Math.round(value.width))) : 268,
      collapsed: value.collapsed === true,
      v: 2,
    };
  } catch { return DEFAULT_SIDEBAR; }
}

/** Unknown/new classes retain their existing order and are never lost. */
export function orderSidebarClasses<T extends { id: string }>(courses: T[], order: string[]): T[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...courses].sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity));
}

export function moveSidebarItem<T>(items: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return items;
  const next = [...items];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}


/** Width and the hidden state are restored before the app paints; link content hydrates normally. */
export const SIDEBAR_INIT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('docket-sidebar')||'null');var w=p&&p.width;if(typeof w==='number'&&Number.isFinite(w))document.documentElement.style.setProperty('--sidebar-width',Math.min(340,Math.max(236,Math.round(w)))+'px');if(p&&p.collapsed===true)document.documentElement.setAttribute('data-sidebar','collapsed');}catch(e){}})();`;
