"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { openUi, type UiTarget } from "@/lib/ui-bus";
import { cn } from "@/lib/utils";
import { Sun, Search, ShoppingBag, Palette, EyeOff, AlertTriangle, CheckCircle2, GraduationCap, BarChart3, CalendarClock, ChevronRight, Folder, History, Settings, Star, StickyNote, UserPlus, UsersRound, Keyboard, PlayCircle, Bug, Lightbulb, BookOpen, Layers, Megaphone } from "@/components/icons";
import { useAssignments, useMe } from "@/lib/hooks";
import { countMissing } from "@/lib/counts";
import { useRewards } from "@/lib/use-rewards";
import { relativeSyncLabel } from "@/lib/format";
import useSWR from "swr";
import { fetcher, type NoteDTO } from "@/lib/types";

type Row = { href?: string; ui?: UiTarget; label: string; icon: typeof Sun; detail?: string; desktopOnly?: boolean };

/**
 * Everything in Docket in one calm place, laid out like Apple's Reminders:
 * four tiles for the lists you check most, each with its count, then short
 * grouped lists for the rest. Every word sits on glass, and the icons are
 * the same quiet duotone set the sidebar uses.
 */
export default function MorePage() {
  const { assignments, hiddenCount } = useAssignments();
  const missing = countMissing(assignments);
  const starred = assignments.filter((a) => a.starred).length;
  const rewards = useRewards();
  const { data: me } = useMe();
  const { data: notes } = useSWR<{ notes: NoteDTO[] }>("/api/notes", fetcher, { revalidateOnFocus: false });
  const initials = (me?.user?.name ?? "").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
  const conn = me?.canvasConnection;

  const tiles: { href: string; label: string; icon: typeof Sun; count: number | null; alert?: boolean }[] = [
    { href: "/today?tab=missing", label: "Missing", icon: AlertTriangle, count: missing, alert: missing > 0 },
    { href: "/starred", label: "Starred", icon: Star, count: starred },
    { href: "/notes", label: "Notes", icon: StickyNote, count: notes?.notes.length ?? null },
    { href: "/grades", label: "Grades", icon: GraduationCap, count: null },
  ];

  const groups: { label: string; rows: Row[] }[] = [
    { label: "Your work", rows: [
      { href: "/today?tab=completed", label: "Done", icon: CheckCircle2 },
      { href: "/hidden", label: "Hidden", icon: EyeOff, detail: hiddenCount ? String(hiddenCount) : undefined },
    ] },
    { label: "School", rows: [
      { href: "/courses", label: "All classes", icon: BookOpen },
      { href: "/flashcards", label: "Flashcards", icon: Layers },
      { href: "/activity", label: "Recent activity", icon: History },
      { href: "/files", label: "My files", icon: Folder },
      { href: "/office-hours", label: "Office hours", icon: CalendarClock },
      { href: "/groups", label: "Groups", icon: UsersRound },
    ] },
    { label: "Extras", rows: [
      { href: "/rewards", label: "Rewards and shop", icon: ShoppingBag, detail: rewards.enabled ? undefined : "Off" },
      { href: "/analytics", label: "Insights", icon: BarChart3 },
      { href: "/rewards?tab=refer", label: "Invite friends", icon: UserPlus },
      { href: "/rewards?tab=guide", label: me?.user?.isGuide ? "Guide desk" : "Docket Guides", icon: Star },
    ] },
    { label: "Help", rows: [
      { href: "/settings", label: "Settings", icon: Settings },
      { ui: "themes", label: "Customize Docket", icon: Palette },
      { ui: "tour", label: "Take the tour", icon: PlayCircle },
      { ui: "shortcuts", label: "Keyboard shortcuts", icon: Keyboard, desktopOnly: true },
      { href: "/settings?tab=whatsnew", label: "What’s new", icon: Megaphone },
      { ui: "bug-report", label: "Report a bug", icon: Bug },
      { ui: "feature-request", label: "Suggest a feature", icon: Lightbulb },
    ] },
  ];

  const row = (r: Row) => {
    const body = (
      <>
        <r.icon className="size-[19px] shrink-0 text-foreground-muted transition-colors group-hover:text-accent" weight="duotone" />
        <span className="min-w-0 flex-1 truncate text-[15px] text-foreground">{r.label}</span>
        {r.detail && <span className="text-[14px] tabular-nums text-foreground-subtle">{r.detail}</span>}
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

      <button type="button" onClick={() => openUi("search")} className="glass-field flex h-12 w-full items-center gap-3 rounded-full px-4 text-left text-[16px] text-foreground-subtle transition-colors hover:text-foreground-muted">
        <Search className="size-[18px] shrink-0 text-foreground-muted" />
        <span className="min-w-0 flex-1 truncate">Search everything in Docket</span>
      </button>

      {/* Customize is a first-class thing to do, not a buried setting. */}
      <button type="button" onClick={() => openUi("themes")} className="glass group flex items-center gap-3.5 rounded-[var(--radius-lg)] p-4 text-left transition-transform active:scale-[0.98]">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-accent text-accent-foreground">
          <Palette className="size-[22px]" weight="duotone" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold text-foreground">Make Docket yours</span>
          <span className="block text-[13px] text-foreground-muted">Theme, glass, spacing and what Today shows</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
      </button>

      {/* The four lists you check most, Reminders style. */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="glass group flex flex-col justify-between gap-5 rounded-[var(--radius-lg)] p-4 transition-transform active:scale-[0.98]">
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
        {groups.map((g) => (
          <section key={g.label} className="glass overflow-hidden rounded-[var(--radius-lg)] xl:mb-4 xl:break-inside-avoid">
            <h2 className="px-4 pb-1 pt-3.5 text-[13px] font-semibold text-foreground-muted">{g.label}</h2>
            <div className="flex flex-col divide-y divide-border/60 pb-1">{g.rows.map(row)}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
