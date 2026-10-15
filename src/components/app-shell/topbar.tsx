"use client";

import { openAssignment as openAssignmentWindow } from "@/lib/open-item";


import { markSynced, pickAutoSync, readSyncTimes } from "@/lib/auto-sync";
import { clearOfflineData } from "@/lib/offline-data";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { Search, Plus, Bell, RefreshCw, LogOut, Settings, AlertTriangle, Bug, Palette, Mail, Megaphone, MessageSquare, Sun, Moon, BarChart3, ShieldCheck, Sparkles } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { RewardAvatar } from "@/components/rewards/parts";
import { Flame, Gem } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { CommandPalette } from "@/components/app-shell/command-palette";
import { openUi, useUiEvent } from "@/lib/ui-bus";
import { QuickAddDialog } from "@/components/app-shell/quick-add-dialog";
import { KeyboardShortcutsDialog } from "@/components/app-shell/keyboard-shortcuts";
import { ReportBugDialog } from "@/components/app-shell/report-bug-dialog";
import { syncViaExtension } from "@/lib/extension-bridge";
import { isMissingLike } from "@/lib/counts";
import { useInboxFeed, feedItemHref, feedKindLabel, markFeedItemOpened } from "@/lib/inbox-feed";
import { CustomizeDashboardDialog } from "@/components/dashboard/customize-dialog";
import { useTheme } from "@/components/theme-provider";
import { useMe, useAssignments, useMyNotifications } from "@/lib/hooks";
import { relativeSyncLabel, formatDueDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAGES: Record<string, { title: string; subtitle: string }> = {
  "/today": { title: "Today", subtitle: "What's due this week, sorted by day" },
  "/upcoming": { title: "Upcoming", subtitle: "Everything coming up, soonest first" },
  "/calendar": { title: "Calendar", subtitle: "Your classes, events and due dates" },
  "/missing": { title: "Missing", subtitle: "Past due and not turned in" },
  "/completed": { title: "Done", subtitle: "Everything you've finished" },
  "/inbox": { title: "Inbox", subtitle: "Announcements, messages and comments from your teachers" },
  "/grades": { title: "Grades", subtitle: "Your current grades in every class" },
  "/courses": { title: "Classes", subtitle: "All your Canvas classes" },
  "/starred": { title: "Starred", subtitle: "Assignments and tasks you starred" },
  "/notes": { title: "Notes", subtitle: "Your own notes, separate from Canvas" },
  "/analytics": { title: "Insights", subtitle: "Your workload and progress over time" },
  "/more": { title: "More", subtitle: "Everything else in Docket" },
  "/activity": { title: "Activity", subtitle: "Grades, feedback and updates from your classes" },
  "/files": { title: "My files", subtitle: "Your Canvas files" },
  "/office-hours": { title: "Office hours", subtitle: "Sign up for time with your teachers" },
  "/settings": { title: "Settings", subtitle: "Your account, Canvas and notifications" },
};

function usePage(): { title: string; subtitle?: string } {
  const pathname = usePathname();
  if (PAGES[pathname]) return PAGES[pathname];
  if (pathname.startsWith("/courses/")) return { title: "Class" };
  return { title: "Docket" };
}

export function TopBar() {
  const { title, subtitle } = usePage();
  const router = useRouter();
  const pathname = usePathname();
  const { data: me, mutate: mutateMe } = useMe();
  const { assignments, timezone: assignmentsTimezone, mutate: mutateAssignments } = useAssignments();
  const tz = assignmentsTimezone ?? "America/New_York";
  const { notifications, mutate: mutateNotifications } = useMyNotifications();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, toggle: toggleTheme } = useTheme();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [bugReportOpen, setBugReportOpen] = useState(false);
  useUiEvent("new-task", () => setQuickAddOpen(true));
  useUiEvent("search", () => setPaletteOpen(true));
  useUiEvent("themes", () => setThemesOpen(true));
  useUiEvent("bug-report", () => setBugReportOpen(true));
  const [syncing, setSyncing] = useState(false);

  const pendingG = useRef(false);
  const pendingGTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSyncInFlight = useRef(false);

  // Background syncing is rare on purpose (see src/lib/auto-sync.ts): a
  // sync is the heaviest thing the server does, and Vercel Hobby allows 4
  // CPU hours a month for everyone. Light sync at most every 15 min, full
  // every 3 hours, only while the student is using the page, shared
  // across tabs. The sync button and pull-to-refresh are always immediate.
  const hasCanvasConnection = Boolean(me?.canvasConnection);
  const viaExtension = me?.canvasConnection?.connectionSource === "extension";

  useEffect(() => {
    if (!hasCanvasConnection) return;
    let lastInput = Date.now();
    const onInput = () => {
      lastInput = Date.now();
    };

    async function runAutoSync() {
      if (autoSyncInFlight.current || document.hidden) return;
      const kind = pickAutoSync({ now: Date.now(), lastInput, ...readSyncTimes() });
      if (!kind) return;
      // Claim it before the request so other tabs don't start one too.
      markSynced(kind);
      autoSyncInFlight.current = true;
      try {
        if (viaExtension) {
          // The extension reads Canvas in the browser; only on full ticks.
          if (kind !== "full") return;
          const r = await syncViaExtension();
          if (r?.ok) await Promise.all([mutateAssignments(), mutateMe()]);
          return;
        }
        const res = await fetch(kind === "full" ? "/api/canvas/sync" : "/api/canvas/sync-light", { method: "POST" });
        if (res.ok) await Promise.all([mutateAssignments(), mutateMe()]);
      } catch {
        // silent — the manual sync button and lastSyncedAt/lastSyncError in Settings surface real failures
      } finally {
        autoSyncInFlight.current = false;
      }
    }

    // On open and when the tab comes back (the student may have just
    // submitted something on Canvas), then on a slow interval.
    runAutoSync();
    function onVisible() {
      if (!document.hidden) {
        lastInput = Date.now();
        runAutoSync();
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(ev, onInput, { passive: true });

    const id = setInterval(runAutoSync, 60_000);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) window.removeEventListener(ev, onInput);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCanvasConnection, viaExtension]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (pendingG.current) {
        pendingG.current = false;
        if (pendingGTimer.current) clearTimeout(pendingGTimer.current);
        const dest: Record<string, string> = { t: "/today", u: "/upcoming", c: "/calendar", k: "/courses" };
        if (dest[key]) {
          e.preventDefault();
          router.push(dest[key]);
        }
        return;
      }

      if (key === "g") {
        pendingG.current = true;
        pendingGTimer.current = setTimeout(() => {
          pendingG.current = false;
        }, 800);
        return;
      }
      if (key === "q") {
        e.preventDefault();
        setQuickAddOpen(true);
        return;
      }
      if (key === "r") {
        e.preventDefault();
        handleSync();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (pendingGTimer.current) clearTimeout(pendingGTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const missing = assignments.filter((a) => isMissingLike(a) && !a.hidden);
  const dueToday = assignments.filter((a) => a.status === "due_today");
  const dueSoon = assignments.filter((a) => {
    if (a.status !== "upcoming" || !a.dueAt) return false;
    const hoursOut = (new Date(a.dueAt).getTime() - Date.now()) / 3_600_000;
    return hoursOut > 0 && hoursOut <= 48;
  });
  // Rows in the Updates menu open the assignment itself, on whatever page
  // you're on (AssignmentDeepLink in the app layout handles ?assignment=).
  const openAssignment = (id: string) => openAssignmentWindow(id);
  const unreadNotifications = notifications.filter((n) => !n.readAt).length;
  const { items: feed } = useInboxFeed();
  // A teacher comment that already has its own notification row below
  // isn't listed twice.
  const notifiedComments = new Set(notifications.map((n) => (n.batchId?.startsWith("comment:") ? n.batchId.split(":")[1] : null)));
  const newFromTeachers = feed.filter((i) => i.unread && !(i.kind === "comment" && notifiedComments.has(i.assignment.id)));
  const alertCount = missing.length + dueToday.length + unreadNotifications + newFromTeachers.length;

  async function onBellOpenChange(open: boolean) {
    if (!open || unreadNotifications === 0) return;
    // Optimistic: clear the badge immediately, then persist.
    mutateNotifications((cur) => cur && { notifications: cur.notifications.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })) }, { revalidate: false });
    await fetch("/api/notifications", { method: "POST" });
  }

  async function handleSync() {
    setSyncing(true);
    try {
      if (viaExtension) {
        const r = await syncViaExtension();
        if (!r) throw new Error("Your Canvas is connected through the Docket extension. Install or turn it on in this browser to sync here.");
        if (!r.ok) throw new Error(r.needsLogin ? "Log into Docket in this browser, then sync again." : (r.error ?? "Sync failed"));
        await Promise.all([mutateAssignments(), mutateMe()]);
        toast.success(`Synced ${r.data?.assignmentsFound ?? 0} assignments`);
        return;
      }
      const res = await fetch("/api/canvas/sync?force=1", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sync failed");
      await Promise.all([mutateAssignments(), mutateMe()]);
      toast.success(`Synced ${data.assignmentsFound ?? 0} assignments`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    clearOfflineData();
    router.push("/login");
    router.refresh();
  }

  const rewards = useRewards();
  const initials = (me?.user?.name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-30 shrink-0 px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] md:px-4">
        <div className="glass flex h-[58px] items-center justify-between rounded-[20px] pl-4 pr-2.5 md:pl-5">
        <div className="min-w-0">
          <h1 className="truncate text-[21px] font-bold leading-tight tracking-tight sm:text-[17px] sm:font-semibold">{title}</h1>
          {subtitle && <p className="hidden truncate text-[12.5px] text-foreground-muted sm:block">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPaletteOpen(true)}
            className="glass-field hidden h-9 items-center gap-2 rounded-full px-3.5 text-[13px] text-foreground-subtle transition-colors hover:text-foreground-muted sm:flex"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">Search…</span>
            <kbd className="hidden rounded border border-border-strong px-1 text-[10px] sm:inline">⌘K</kbd>
          </button>

          <Button size="sm" onClick={() => setQuickAddOpen(true)} aria-label="New task" data-tour="new-task" className="new-task-btn h-9 gap-1.5 pl-2.5 pr-3.5 sm:pr-4">
            <span className="flex size-5 items-center justify-center rounded-full bg-white/25">
              <Plus className="size-3.5" strokeWidth={3} />
            </span>
            <span className="hidden sm:inline">New task</span>
          </Button>

          <Button
            data-tour="sync"
            size="icon"
            variant="ghost"
            onClick={handleSync}
            disabled={syncing}
            aria-label="Sync with Canvas"
            title="Sync with Canvas"
            className="hidden sm:inline-flex"
          >
            <RefreshCw className={cn(syncing && "animate-spin")} />
          </Button>

          <DropdownMenu onOpenChange={onBellOpenChange}>
            <DropdownMenuTrigger asChild>
              <button className="relative flex size-9 items-center justify-center rounded-[var(--radius-md)] text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">
                <Bell className="size-4" />
                {alertCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex size-[15px] items-center justify-center rounded-full bg-danger text-[9px] font-bold text-white">
                    <AnimatedNumber value={alertCount > 9 ? "9+" : alertCount} />
                  </span>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="notification-popover max-h-[min(76dvh,620px)] w-[min(25rem,calc(100vw-1rem))] overflow-y-auto p-2.5">
              <DropdownMenuLabel className="flex items-center gap-3 rounded-2xl px-3 py-3 normal-case tracking-normal">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft text-accent"><Bell className="size-4" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-foreground">Updates</span>
                  <span className="mt-0.5 block text-[11.5px] font-normal text-foreground-muted">{alertCount ? `${alertCount} things to check` : "You’re all caught up"}</span>
                </span>
                {alertCount > 0 && <span className="rounded-full bg-accent-soft px-2 py-1 text-[11px] font-semibold tabular-nums text-accent">{alertCount > 99 ? "99+" : alertCount}</span>}
              </DropdownMenuLabel>
              {alertCount === 0 && (
                <div className="mx-1 mb-1 rounded-2xl border border-border/55 bg-surface/45 px-4 py-5 text-center">
                  <p className="text-[13px] font-medium text-foreground">Nothing needs your attention.</p>
                  <p className="mt-1 text-[11.5px] text-foreground-muted">New work and teacher messages will show here.</p>
                </div>
              )}
              {newFromTeachers.length > 0 && (
                <>
                  <DropdownMenuLabel className="px-3 pb-1 pt-3">From your teachers</DropdownMenuLabel>
                  {newFromTeachers.slice(0, 4).map((i) => (
                    <DropdownMenuItem
                      key={i.id}
                      onClick={() => {
                        markFeedItemOpened(i);
                        router.push(feedItemHref(i, pathname), { scroll: false });
                      }}
                      className="notification-menu-row mx-1 my-0.5 flex-col items-start gap-1.5 rounded-2xl border border-border/55 bg-surface/40 px-3 py-2.5"
                    >
                      <span className="flex w-full items-center gap-1.5 text-[11px] font-medium text-accent">
                        {i.kind === "message" ? <Mail className="size-3" /> : i.kind === "comment" ? <MessageSquare className="size-3" /> : <Megaphone className="size-3" />}
                        <span className="truncate">
                          {i.kind === "comment" && i.from ? `${i.from} commented` : feedKindLabel(i.kind)}
                          {i.course ? ` · ${i.course.courseCode ?? i.course.name}` : ""}
                        </span>
                      </span>
                      <span className="w-full truncate text-[13px] font-medium">{i.title}</span>
                      {i.preview && <span className="line-clamp-2 w-full whitespace-normal text-[11.5px] leading-relaxed text-foreground-muted">{i.preview}</span>}
                    </DropdownMenuItem>
                  ))}
                  {newFromTeachers.length > 4 && (
                    <DropdownMenuItem onClick={() => router.push("/inbox")} className="text-[12.5px] font-medium text-accent">
                      See all {newFromTeachers.length} in Inbox
                    </DropdownMenuItem>
                  )}
                  {(missing.length > 0 || dueToday.length > 0) && <DropdownMenuSeparator />}
                </>
              )}
              {missing.length > 0 && <DropdownMenuLabel className="px-3 pb-1 pt-3">Missing work</DropdownMenuLabel>}
              {missing.slice(0, 4).map((a) => (
                <DropdownMenuItem key={a.id} onClick={() => openAssignment(a.id)} className="notification-menu-row mx-1 my-0.5 flex-col items-start gap-1 rounded-2xl border border-border/55 bg-surface/40 px-3 py-2.5">
                  <span className="flex items-center gap-1.5 text-danger text-[11px] font-medium">
                    <AlertTriangle className="size-3" /> Missing
                  </span>
                  <span className="truncate w-full">{a.name}</span>
                </DropdownMenuItem>
              ))}
              {dueToday.length > 0 && <DropdownMenuLabel className="px-3 pb-1 pt-3">Due today</DropdownMenuLabel>}
              {dueToday.slice(0, 4).map((a) => (
                <DropdownMenuItem key={a.id} onClick={() => openAssignment(a.id)} className="notification-menu-row mx-1 my-0.5 flex-col items-start gap-1 rounded-2xl border border-border/55 bg-surface/40 px-3 py-2.5">
                  <span className="text-accent text-[11px] font-medium">Due today</span>
                  <span className="truncate w-full">{a.name}</span>
                </DropdownMenuItem>
              ))}
              {dueSoon.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="px-3 pb-1 pt-3">Coming up</DropdownMenuLabel>
                  {dueSoon.slice(0, 4).map((a) => (
                    <DropdownMenuItem key={a.id} onClick={() => openAssignment(a.id)} className="notification-menu-row mx-1 my-0.5 flex-col items-start gap-1 rounded-2xl border border-border/55 bg-surface/40 px-3 py-2.5">
                      <span className="text-foreground-muted text-[11px] font-medium">
                        {formatDueDate(a.dueAt, tz)}
                      </span>
                      <span className="truncate w-full">{a.name}</span>
                    </DropdownMenuItem>
                  ))}
                </>
              )}
              {notifications.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="px-3 pb-1 pt-3">Messages</DropdownMenuLabel>
                  {notifications.slice(0, 5).map((n) => {
                    // Teacher-comment notifications open their assignment,
                    // scrolled to that comment.
                    const [kindTag, partA, partB, partC] = n.batchId?.startsWith("comment:") || n.batchId?.startsWith("chg:") ? n.batchId.split(":") : [];
                    // comment:<assignment>:<comment>  or  chg:<kind>:<assignment>:<token>
                    const commentOn = kindTag === "comment" ? partA : kindTag === "chg" ? partB : undefined;
                    const commentId = kindTag === "comment" ? partB : undefined;
                    void partC;
                    return (
                    <DropdownMenuItem
                      key={n.id}
                      className="notification-menu-row mx-1 my-0.5 flex-col items-start gap-1 rounded-2xl border border-border/55 bg-surface/40 px-3 py-2.5"
                      onSelect={(e) => {
                        if (commentOn) openAssignmentWindow(commentOn, commentId);
                        else if (n.batchId?.startsWith("dm:")) openUi("messages");
                        else e.preventDefault();
                      }}
                    >
                      <span className="flex w-full items-center gap-1.5 font-medium text-foreground">
                        {!n.readAt && <span className="size-1.5 shrink-0 rounded-full bg-accent" />}
                        <span className="truncate">{n.title.replace(/^💬\s*/, "")}</span>
                      </span>
                      <span className="w-full text-[12px] text-foreground-muted whitespace-normal">{n.body}</span>
                    </DropdownMenuItem>
                    );
                  })}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>


          <CustomizeDashboardDialog open={themesOpen} onOpenChange={setThemesOpen} initialTab="appearance" />

          {rewards.enabled && rewards.progress && (
            <button
              onClick={() => router.push("/rewards")}
              title={`Level ${rewards.progress.level}, ${rewards.progress.streak} day streak`}
              className="ml-1 hidden h-8 items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 text-[12.5px] font-bold tabular-nums text-foreground transition-[transform,background-color] hover:bg-overlay-hover-strong active:scale-95 min-[420px]:flex"
            >
              <Flame state={rewards.progress.streak === 0 ? "out" : rewards.progress.streakAtRisk ? "risk" : "lit"} className="h-4 w-3.5" />
              {rewards.progress.streak}
              <span className="h-3.5 w-px bg-border-strong" />
              <Gem className="size-3.5" />
              <span className="text-indigo-600 dark:text-indigo-300">L{rewards.progress.level}</span>
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="ml-1" data-tour="themes">
                <RewardAvatar initials={initials} icon={rewards.enabled ? rewards.equipped.icon : null} frame={rewards.enabled ? rewards.equipped.frame : null} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="flex flex-col gap-0.5 normal-case">
                <span className="text-[13px] font-medium text-foreground">{me?.user?.name}</span>
                <span className="text-[12px] font-normal text-foreground-subtle">{me?.user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <p className="px-2.5 pb-1.5 text-[11px] text-foreground-subtle">
                {me?.canvasConnection ? relativeSyncLabel(me.canvasConnection.lastSyncedAt) : "Canvas not connected"}
              </p>
              <DropdownMenuSeparator />
              {/* On phones the header only has room for the essentials; the rest lives here. */}
              <div>
                <DropdownMenuItem className="sm:hidden" onClick={() => setPaletteOpen(true)}>
                  <Search className="size-3.5" /> Search
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleSync} disabled={syncing}>
                  <RefreshCw className={cn("size-3.5", syncing && "animate-spin")} /> Sync with Canvas
                </DropdownMenuItem>
                <DropdownMenuItem data-tour="themes-item" onClick={() => setThemesOpen(true)}>
                  <Palette className="size-3.5" /> Themes &amp; Today layout
                </DropdownMenuItem>
                <DropdownMenuItem onClick={toggleTheme}>
                  {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />} {theme === "dark" ? "Light mode" : "Dark mode"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </div>
              {rewards.enabled ? (
                <DropdownMenuItem onClick={() => router.push("/rewards")}>
                  <Sparkles className="size-3.5" /> Rewards
                </DropdownMenuItem>
              ) : (
                !rewards.shared && (
                  <DropdownMenuItem onClick={() => void rewards.setPrefs({ enabled: true })}>
                    <Sparkles className="size-3.5" /> Turn on Rewards
                  </DropdownMenuItem>
                )
              )}
              <DropdownMenuItem onClick={() => router.push("/analytics")}>
                <BarChart3 className="size-3.5" /> Insights
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/settings")}>
                <Settings className="size-3.5" /> Settings
              </DropdownMenuItem>
              {me?.user?.isAdmin && (
                <DropdownMenuItem onClick={() => router.push("/admin")} className="text-accent">
                  <ShieldCheck className="size-3.5" /> Admin
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setBugReportOpen(true)}>
                <Bug className="size-3.5" /> Report a bug
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="text-danger">
                <LogOut className="size-3.5" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        </div>
      </header>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} onQuickAdd={() => setQuickAddOpen(true)} />
      <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />
      <KeyboardShortcutsDialog />
      <ReportBugDialog open={bugReportOpen} onOpenChange={setBugReportOpen} />
    </>
  );
}
