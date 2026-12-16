/**
 * Settings sections and the search index behind "Search settings".
 * Pure data and logic so the page and tests share it.
 */

export type SectionId = "account" | "canvas" | "calendars" | "notifications" | "appearance" | "rewards" | "wellbeing" | "workspaces" | "help" | "whatsnew";

export type SectionInfo = { id: SectionId; label: string; hint: string; group: 0 | 1 | 2 };

export const SECTIONS: SectionInfo[] = [
  { id: "account", label: "Account", hint: "Name, email, time zone, family view", group: 0 },
  { id: "canvas", label: "Canvas", hint: "Your school's Canvas", group: 0 },
  { id: "calendars", label: "Calendars", hint: "Google and other calendars", group: 0 },
  { id: "notifications", label: "Notifications", hint: "Pings, the bell and email", group: 0 },
  { id: "appearance", label: "Appearance", hint: "Themes, background, glass", group: 1 },
  { id: "rewards", label: "Features", hint: "Simple or Fun, pages, streaks and rewards", group: 1 },
  { id: "wellbeing", label: "Wellbeing", hint: "Daily quote, gentle nudges, check-ins", group: 1 },
  { id: "workspaces", label: "Workspaces", hint: "Separate spaces and sharing", group: 1 },
  { id: "help", label: "Help", hint: "Tour, feedback, the app", group: 2 },
  { id: "whatsnew", label: "What's new", hint: "Recent updates", group: 2 },
];

/** Old links (?tab=connections, app, profile...) still land somewhere sensible. */
export const SECTION_ALIASES: Record<string, SectionId> = {
  connections: "canvas",
  features: "rewards",
  fun: "rewards",
  app: "appearance",
  look: "appearance",
  themes: "appearance",
  profile: "account",
  family: "account",
  delete: "account",
  email: "notifications",
  install: "help",
  guide: "help",
};

export function sectionFor(tab: string | null | undefined): SectionId | null {
  if (!tab) return null;
  if (SECTIONS.some((s) => s.id === tab)) return tab as SectionId;
  return SECTION_ALIASES[tab] ?? null;
}

/** One thing a student might look for, and where it lives. `anchor` is the
 * id of the card it's in, so a search result can scroll straight to it. */
export type SettingEntry = { label: string; section: SectionId; anchor?: string; keywords: string };

export const SETTING_ENTRIES: SettingEntry[] = [
  { label: "Daily quote", section: "wellbeing", anchor: "set-wellbeing", keywords: "quote inspiration motivation today greeting hide" },
  { label: "Break reminders and nudges", section: "wellbeing", anchor: "set-nudges", keywords: "break rest late night sleep overload stress too much" },
  { label: "Evening check-in", section: "wellbeing", anchor: "set-checkin", keywords: "mood feelings how was today emoji" },
  { label: "Name", section: "account", anchor: "set-profile", keywords: "profile display name rename" },
  { label: "Email address", section: "account", anchor: "set-profile", keywords: "sign in login verify verification" },
  { label: "Time zone", section: "account", anchor: "set-profile", keywords: "timezone clock due today missing" },
  { label: "Family view", section: "account", anchor: "set-family", keywords: "parent guardian mom dad share read only weekly email" },
  { label: "Terms and privacy", section: "account", anchor: "set-legal", keywords: "terms of service privacy policy legal data agreement" },
  { label: "Delete account", section: "account", anchor: "set-delete", keywords: "leave remove erase close account" },
  { label: "Canvas connection", section: "canvas", anchor: "settings-canvas", keywords: "lms school connect disconnect" },
  { label: "Canvas token", section: "canvas", anchor: "settings-canvas", keywords: "access token expired renew new key" },
  { label: "Sync now", section: "canvas", anchor: "settings-canvas", keywords: "refresh update pull" },
  { label: "Read-only mode", section: "canvas", anchor: "settings-canvas", keywords: "safe submit lock" },
  { label: "Google Calendar", section: "calendars", anchor: "set-gcal", keywords: "schedule events gmail" },
  { label: "Google Tasks", section: "calendars", anchor: "set-gtasks", keywords: "google tasks todo to-do lists import sync gmail" },
  { label: "Other calendars (iCal links)", section: "calendars", anchor: "set-ics", keywords: "ics outlook apple school sports feed subscribe" },
  { label: "Due dates in your calendar", section: "calendars", anchor: "set-feed", keywords: "export subscribe apple outlook feed" },
  { label: "Push notifications", section: "notifications", anchor: "set-push", keywords: "ping phone computer device alerts" },
  { label: "What gets a ping", section: "notifications", anchor: "set-notify", keywords: "bell quiet hours grades comments announcements reminders" },
  { label: "Morning email", section: "notifications", anchor: "set-email", keywords: "daily digest heads up" },
  { label: "Weekly recap", section: "notifications", anchor: "set-email", keywords: "sunday summary email" },
  { label: "Themes and background", section: "appearance", anchor: "set-look", keywords: "customize theme scene wallpaper color accent dark light mode glass" },
  { label: "Christmas mode", section: "appearance", anchor: "set-look", keywords: "holiday snow lights festive" },
  { label: "Simple or Fun", section: "rewards", anchor: "settings-rewards", keywords: "rewards on off xp streak gems shop level league games simple fun" },
  { label: "Pages", section: "rewards", anchor: "settings-pages", keywords: "hide pages notes flashcards scans files insights office hours groups projects activity features turn off" },
  { label: "How rewards work", section: "rewards", anchor: "settings-rewards", keywords: "tutorial explain" },
  { label: "Workspaces", section: "workspaces", anchor: "set-workspaces", keywords: "switch share member club job separate" },
  { label: "Replay the tour", section: "help", anchor: "set-help", keywords: "tutorial onboarding guide walkthrough" },
  { label: "Report a bug", section: "help", anchor: "set-help", keywords: "problem broken issue feedback" },
  { label: "Suggest a feature", section: "help", anchor: "set-help", keywords: "idea feedback request" },
  { label: "Keyboard shortcuts", section: "help", anchor: "set-help", keywords: "keys hotkeys" },
  { label: "Get the Docket app", section: "help", anchor: "set-install", keywords: "install home screen dock pwa phone mac" },
  { label: "What's new", section: "whatsnew", keywords: "changelog version updates release notes" },
];

/** Settings that match a search, best first: label starts with it, then
 * label contains it, then a keyword does. Every word must match. */
export function searchSettings(query: string, entries: SettingEntry[] = SETTING_ENTRIES): SettingEntry[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { e: SettingEntry; score: number; i: number }[] = [];
  entries.forEach((e, i) => {
    const label = e.label.toLowerCase();
    const section = SECTIONS.find((s) => s.id === e.section)?.label.toLowerCase() ?? "";
    const hay = `${label} ${section} ${e.keywords.toLowerCase()}`;
    if (!words.every((w) => hay.includes(w))) return;
    const first = words[0];
    const score = label.startsWith(first) ? 0 : label.split(/\s+/).some((t) => t.startsWith(first)) ? 1 : label.includes(first) ? 2 : 3;
    scored.push({ e, score, i });
  });
  return scored.sort((a, b) => a.score - b.score || a.i - b.i).map((x) => x.e);
}
