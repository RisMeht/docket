import { z } from "zod";

/* The admin's own layout preferences. Shared by the API (validation) and
   the client (defaults), so nothing here may touch the database. */

export const ADMIN_PREFS_KEY = "admin:prefs";

/** Every Home widget, in the default order. */
export const HOME_WIDGETS = [
  { id: "pulse", label: "Pulse", hint: "Active today, this week, new students and retention" },
  { id: "attention", label: "Needs you", hint: "Replies, feedback, sync errors and expiring tokens" },
  { id: "live", label: "Happening now", hint: "Who's in Docket right now" },
  { id: "activity", label: "Activity trend", hint: "30 days of active students, opens, minutes or signups" },
  { id: "engagement", label: "Engagement", hint: "Health score and who's slipping" },
  { id: "timeline", label: "Today's events", hint: "Signups, finished work, feedback and replies" },
  { id: "comms", label: "Messages", hint: "What's live, what's scheduled, and how it's landing" },
  { id: "growth", label: "Growth", hint: "Invites this month and the top inviters" },
  { id: "setup", label: "Setup health", hint: "Canvas connected, extension, sync health" },
  { id: "pages", label: "Most used pages", hint: "Where students spend their time" },
] as const;
export type HomeWidgetId = (typeof HOME_WIDGETS)[number]["id"];
const WIDGET_IDS = HOME_WIDGETS.map((w) => w.id) as [HomeWidgetId, ...HomeWidgetId[]];

export const DIRECTORY_STATUSES = ["all", "online", "active", "new", "quiet", "never", "inactive"] as const;
export const DIRECTORY_CANVAS = ["any", "connected", "broken", "none"] as const;
export const DIRECTORY_SORTS = ["recent", "name", "joined", "minutes", "streak", "done"] as const;

export const directoryFilterSchema = z.object({
  q: z.string().max(80).default(""),
  status: z.enum(DIRECTORY_STATUSES).default("all"),
  canvas: z.enum(DIRECTORY_CANVAS).default("any"),
  sort: z.enum(DIRECTORY_SORTS).default("recent"),
});
export type DirectoryFilter = z.infer<typeof directoryFilterSchema>;
export const DEFAULT_FILTER: DirectoryFilter = { q: "", status: "all", canvas: "any", sort: "recent" };

export const adminPrefsSchema = z.object({
  home: z.object({ order: z.array(z.enum(WIDGET_IDS)).max(30), hidden: z.array(z.enum(WIDGET_IDS)).max(30) }).default({ order: [...WIDGET_IDS], hidden: [] }),
  views: z.array(z.object({ id: z.string().max(40), name: z.string().trim().min(1).max(40), filter: directoryFilterSchema })).max(20).default([]),
  columns: z.array(z.string().max(20)).max(12).optional(),
  density: z.enum(["comfortable", "compact"]).default("comfortable"),
  trend: z.enum(["activeUsers", "opens", "minutes", "signups"]).default("activeUsers"),
});
export type AdminPrefs = z.infer<typeof adminPrefsSchema>;

export const DEFAULT_PREFS: AdminPrefs = {
  home: { order: [...WIDGET_IDS], hidden: ["pages"] },
  views: [
    { id: "slipping", name: "Slipping", filter: { ...DEFAULT_FILTER, status: "quiet" } },
    { id: "new", name: "New this week", filter: { ...DEFAULT_FILTER, status: "new", sort: "joined" } },
    { id: "fix", name: "Canvas needs a fix", filter: { ...DEFAULT_FILTER, canvas: "broken" } },
  ],
  density: "comfortable",
  trend: "activeUsers",
};

/** Fills in anything missing (new widgets added later show up at the end). */
export function normalizePrefs(raw: unknown): AdminPrefs {
  const parsed = adminPrefsSchema.safeParse(raw);
  const p = parsed.success ? parsed.data : DEFAULT_PREFS;
  const order = [...new Set([...p.home.order, ...WIDGET_IDS])].filter((id) => WIDGET_IDS.includes(id));
  return { ...p, home: { order, hidden: p.home.hidden.filter((id) => WIDGET_IDS.includes(id)) } };
}
