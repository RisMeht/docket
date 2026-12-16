"use client";
import { useDisplayPreferences } from "@/lib/display-prefs";
import { isPageHidden } from "@/lib/extra-pages";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { openUi, type UiTarget } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";
import { Sun, Crown, Flame, Target, UserRound, Users, Palette, EyeOff, AlertTriangle, CheckCircle2, GraduationCap, BookOpen, BarChart3, CalendarClock, ChevronRight, Folder, History, Settings, Star, StickyNote, UserPlus, UsersRound, Keyboard, PlayCircle, Bug, Lightbulb, Layers, Megaphone, Camera } from "@/components/icons";
import { useAssignments, useMe, useTasks } from "@/lib/hooks";
import { countMissing, countOpenStarred, countOverdueTasks } from "@/lib/counts";
import { useRewards } from "@/lib/use-rewards";
import { relativeSyncLabel } from "@/lib/format";
import useSWR from "swr";
import { useSharedList } from "@/components/shared/use-shared";
import { fetcher, type NoteDTO } from "@/lib/types";

type Row = { href?: string; ui?: UiTarget; label: string; icon: typeof Sun; detail?: string; desktopOnly?: boolean };

/**
 * Everything in Docket in one calm place, laid out like Apple's Reminders:
 * four tiles for the lists you check most, each with its count, then short
 * grouped lists for the rest, each page listed once. Every word sits on glass, and the icons are
 * the same quiet duotone set the sidebar uses.
 */
export default function MorePage() {
  const [display] = useDisplayPreferences();
  const { assignments, hiddenCount, timezone } = useAssignments();
  const { tasks } = useTasks();
  // The same count as Today's Missing tab: missing work plus your own tasks past their date.
  const missing = countMissing(assignments) + countOverdueTasks(tasks, timezone ?? "America/New_York");
  const starred = countOpenStarred(assignments, tasks);
  const rewards = useRewards();
  const { data: me } = useMe();
  const { data: friendCount } = useSWR<{ friends: number; requests: number; messages?: number }>(rewards.enabled && !rewards.shared ? "/api/friends?count=1" : null, fetcher, { revalidateOnFocus: true, dedupingInterval: 60_000 });
  const { data: notes } = useSWR<{ notes: NoteDTO[] }>("/api/notes", fetcher, { revalidateOnFocus: false });
  const shared = useSharedList();
  const invites = shared.data?.projects.filter((p) => p.myStatus === "invited").length ?? 0;
  const sharedDetail = invites ? `${invites} invite${invites === 1 ? "" : "s"}` : undefined;
  const initials = (me?.user?.name ?? "").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
  const conn = me?.canvasConnection;

  const tiles: { href: string; label: string; icon: typeof Sun; count: number | null; alert?: boolean }[] = [
    { href: "/courses", label: "Classes", icon: BookOpen, count: null },
    { href: "/today?tab=missing", label: "Missing", icon: AlertTriangle, count: missing, alert: missing > 0 },
    { href: "/starred", label: "Starred", icon: Star, count: starred },
    { href: "/notes", label: "Notes", icon: StickyNote, count: notes?.notes.length ?? null },
    { href: "/grades", label: "Grades", icon: GraduationCap, count: null },
  ];

  // A hidden page (Settings > Features) leaves its tile; an odd one out
  // takes the full row so the grid stays even.
  const shownTiles = tiles.filter((t) => !isPageHidden(t.href, display.hiddenPages));
  // Every page appears once, in the group a student would look in. Rewards
  // has a row for each of its places, so League is one tap from here.
  const rp = rewards.progress;
  const groups: { label: string; rows: Row[] }[] = [
    ...(rewards.enabled && !rewards.shared ? [{ label: "Rewards", rows: [
      { href: "/rewards", label: "Progress", icon: Target, detail: rp ? `Level ${rp.level} · ${rp.streak} day streak` : undefined },
      { href: "/rewards?tab=league", label: "League", icon: Crown },
      { href: "/rewards?tab=invite", label: "Friends", icon: Users, detail: friendCount?.requests || friendCount?.messages ? `${(friendCount.requests ?? 0) + (friendCount.messages ?? 0)} new` : undefined },
      { href: "/rewards?tab=badges", label: "Awards", icon: Star },
      { href: "/rewards?tab=style", label: "Style", icon: UserRound, detail: `${rewards.balance.toLocaleString()} gems` },
    ] as Row[] }] : []),
    { label: "Your work", rows: [
      { href: "/today?tab=completed", label: "Done", icon: CheckCircle2 },
      { href: "/hidden", label: "Hidden", icon: EyeOff, detail: hiddenCount ? String(hiddenCount) : undefined },
      { href: "/analytics", label: "Insights", icon: BarChart3 },
    ] },
    { label: "School", rows: [
      { href: "/flashcards", label: "Flashcards", icon: Layers },
      { href: "/activity", label: "Recent activity", icon: History },
      { href: "/files", label: "My files", icon: Folder },
      { href: "/scans", label: "Scans", icon: Camera },
      { href: "/office-hours", label: "Office hours", icon: CalendarClock },
      { href: "/groups", label: "Groups", icon: UsersRound },
      ...(shared.data ? [{ href: "/projects", label: "Projects", icon: Users, detail: sharedDetail }] : []),
    ] },
    { label: "Docket", rows: [
      { ui: "themes", label: "Customize Docket", icon: Palette, detail: "Theme, effects, layout" },
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/settings?tab=whatsnew", label: "What’s new", icon: Megaphone },
      // Invites and Guides are part of Fun; Simple gets one row to turn it on.
      ...(rewards.enabled && !rewards.shared ? [{ href: "/rewards?tab=refer", label: "Invite friends", icon: UserPlus }] : []),
      ...(me?.user?.isGuide || (rewards.enabled && !rewards.shared) ? [{ href: "/rewards?tab=guide", label: me?.user?.isGuide ? "Guide desk" : "Docket Guides", icon: Star }] : []),
      ...(!rewards.enabled && !rewards.shared ? [{ href: "/settings?tab=rewards", label: "Streaks and rewards", icon: Flame, detail: "Off" }] : []),
    ] },
    { label: "Help", rows: [
      { ui: "tour", label: "Take the tour", icon: PlayCircle },
      { ui: "shortcuts", label: "Keyboard shortcuts", icon: Keyboard, desktopOnly: true },
      { ui: "bug-report", label: "Report a problem", icon: Bug, detail: "Or shake your phone" },
      { ui: "feature-request", label: "Suggest a feature", icon: Lightbulb },
    ] },
  ];

  const row = (r: Row) => {
    const body = (
      <>
        <r.icon className="size-[19px] shrink-0 text-foreground-muted transition-colors group-hover:text-accent" weight="duotone" />
        <span className="min-w-0 shrink-0 truncate text-[15px] text-foreground">{r.label}</span>
        {/* The name always shows in full; the detail gives way (iOS rows). */}
        <span className="min-w-0 flex-1 truncate text-right text-[14px] tabular-nums text-foreground-subtle">{r.detail}</span>
        <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
      </>
    );
    const cls = cn("group flex min-h-12 w-full items-center gap-3.5 px-4 text-left hover:bg-overlay-hover", r.desktopOnly && "max-lg:hidden");
    return r.ui
      ? <button key={r.label} type="button" onClick={() => openUi(r.ui!)} className={cls}>{body}</button>
      : <Link key={r.label} href={r.href!} className={cls}>{body}</Link>;
  };

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-4 pb-16 pt-5 md:px-8 md:pt-7 xl:max-w-[1080px]">
      <Link href="/settings" className="glass group flex items-center gap-3.5 rounded-[var(--radius-xl)] p-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-[16px] font-semibold text-accent-foreground">{initials}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[18px] font-semibold tracking-tight text-foreground">{me?.user?.name ?? " "}</span>
          <span className="flex items-center gap-1.5 truncate text-[13px] text-foreground-muted">
            <span className={cn("size-1.5 shrink-0 rounded-full", !conn ? "bg-foreground-subtle/50" : conn.lastSyncStatus === "error" ? "bg-danger" : "bg-success")} />
            {!me ? " " : !conn ? "Canvas not connected" : conn.lastSyncStatus === "error" ? "Canvas needs a fix" : `Canvas · ${relativeSyncLabel(conn.lastSyncedAt).toLowerCase()}`}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
      </Link>


      {/* The four lists you check most, Reminders style. */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        {shownTiles.map((t, i) => (
          <Link key={t.label} href={t.href} className={cn("glass group flex flex-col justify-between gap-5 rounded-[var(--radius-lg)] p-4 transition-transform active:scale-[0.98]", (t.href === "/courses" || (i === shownTiles.length - 1 && shownTiles.length % 2 === 0)) && "max-xl:col-span-2")}>
            <span className="flex items-start justify-between">
              <t.icon className={cn("size-6", t.alert ? "text-danger" : "text-accent")} weight="duotone" />
              {t.count !== null && <span className={cn("text-[26px] font-semibold leading-none tracking-tight tabular-nums", t.alert ? "text-danger" : "text-foreground")}>{t.count}</span>}
            </span>
            <span className="text-[15px] font-semibold text-foreground">{t.label}</span>
          </Link>
        ))}
      </div>

      {/* On wide screens the groups sit in two columns, so the page uses
          the width instead of one narrow strip down the middle. */}
      <div className="flex flex-col gap-4 xl:block xl:columns-2 xl:gap-4">
        {groups.map((g) => ({ ...g, rows: g.rows.filter((r) => !("href" in r) || !isPageHidden(r.href, display.hiddenPages)) })).filter((g) => g.rows.length).map((g) => (
          <section key={g.label} className="glass overflow-hidden rounded-[var(--radius-lg)] xl:mb-4 xl:break-inside-avoid">
            <h2 className="px-4 pb-1 pt-3.5 text-[13px] font-semibold text-foreground-muted">{g.label}</h2>
            <div className="flex flex-col divide-y divide-border/60 pb-1">{g.rows.map(row)}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
