import { BarChart3, Gift, LayoutDashboard, MessagesSquare, Power, Users } from "@/components/icons";

/* The admin's map. Six areas, each with a few views. The URL keeps the
   view id (`?s=<view>`), so every old deep link still lands in the right
   place, and the area is derived from it. */

export const AREAS = [
  {
    id: "home",
    label: "Home",
    icon: LayoutDashboard,
    views: [
      { id: "overview", label: "Overview", desc: "What needs you, how Docket is doing, and what just happened." },
      { id: "watch", label: "Live", desc: "Who's in Docket right now and everything that happened today." },
    ],
  },
  {
    id: "people",
    label: "People",
    icon: Users,
    views: [
      { id: "users", label: "Directory", desc: "Everyone on Docket. Filter, sort, save views and act on many at once." },
      { id: "retention", label: "Engagement", desc: "Who's sticking, who's slipping and who's gone quiet." },
      { id: "guides", label: "Guides", desc: "Your best students at three levels: Rising, Guide and OG." },
    ],
  },
  {
    id: "messages",
    label: "Messages",
    icon: MessagesSquare,
    views: [
      { id: "broadcasts", label: "Compose", desc: "Notifications, banners, pop-ups and messages. Pick who, when and how it looks." },
      { id: "sent", label: "Sent", desc: "Everything you've sent or scheduled, with who saw it and who acted." },
      { id: "templates", label: "Templates", desc: "Reusable messages, ready to send in two taps." },
      { id: "messages", label: "Inbox", desc: "Private conversations. Students reply from Docket." },
      { id: "feedback", label: "Feedback", desc: "Bugs, ideas and ratings from students." },
      { id: "safety", label: "Safety", desc: "Reported friend chats. The only messages Docket staff ever see." },
      { id: "email", label: "Email", desc: "Designed emails to everyone, a group, or hand-picked students." },
    ],
  },
  {
    id: "insights",
    label: "Insights",
    icon: BarChart3,
    views: [
      { id: "analytics", label: "Activity", desc: "Daily, weekly and monthly use, cohorts and trends." },
      { id: "health", label: "Health", desc: "Signups, Canvas connections, sync health and reach." },
      { id: "features", label: "Features", desc: "Which parts of Docket students actually use." },
      { id: "ai", label: "AI usage", desc: "Assistant questions, tokens and cost." },
    ],
  },
  {
    id: "growth",
    label: "Growth",
    icon: Gift,
    views: [
      { id: "growth", label: "Referrals", desc: "Invites, Ambassadors, the leaderboard and boosts." },
      { id: "rewards", label: "Rewards", desc: "Streaks, levels and gems." },
      { id: "shop", label: "Shop", desc: "Pieces, prices, rarity, collections and what's on sale when." },
      { id: "leagues", label: "Leagues", desc: "Every league this week, the ladder and prizes." },
    ],
  },
  {
    id: "system",
    label: "System",
    icon: Power,
    views: [
      { id: "site", label: "Settings", desc: "Switches, maintenance mode, accounts and tables." },
      { id: "audit", label: "Audit log", desc: "A record of every admin action." },
      { id: "reports", label: "Crash log", desc: "Crashes, errors, cut-off scans and glitch reports from students' devices." },
    ],
  },
] as const;

export type Area = (typeof AREAS)[number];
export type AreaId = Area["id"];
export type ViewId = Area["views"][number]["id"];

/** Old links (and muscle memory) for views that were renamed. */
const RENAMED: Record<string, ViewId> = { live: "watch" };

export const VIEWS = AREAS.flatMap((a) => a.views.map((v) => ({ ...v, area: a.id as AreaId, areaLabel: a.label })));

export function resolveView(asked: string | null): (typeof VIEWS)[number] {
  const id = asked && RENAMED[asked] ? RENAMED[asked] : asked;
  return VIEWS.find((v) => v.id === id) ?? VIEWS[0];
}

export function areaOf(id: AreaId) {
  return AREAS.find((a) => a.id === id)!;
}

/** The phone tab bar holds four areas; the rest live under More. */
export const PHONE_TABS: AreaId[] = ["home", "people", "messages", "insights"];
