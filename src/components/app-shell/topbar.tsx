"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";

import { markSynced, pickAutoSync, readSyncTimes } from "@/lib/auto-sync";
import { clearOfflineData, clearScansOnDevice } from "@/lib/offline-data";
import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { DocketWordmark } from "@/components/logo";
import { UserPlus, Search, Plus, RefreshCw, LogOut, Settings, Bug, Lightbulb, Palette, Sun, Moon, ShieldCheck, Keyboard, SidebarIcon } from "@/components/icons";
import { GuideMark, GuideTag, TIER_LOOK } from "@/components/rewards/guide-mark";
import { Button } from "@/components/ui/button";
import { RewardAvatar } from "@/components/rewards/reward-avatar";
import { Flame } from "@/components/rewards/art";
import { useRewards } from "@/lib/use-rewards";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { useUiEvent } from "@/lib/ui-bus";
import { KeyboardShortcutsDialog, SearchKey, useModKey } from "@/components/app-shell/keyboard-shortcuts";
import { useSidebarPreferences } from "@/lib/sidebar-prefs";
import { GO_TO, isTyping } from "@/lib/shortcuts";
import { LivingOrb } from "@/components/agent/living-orb";
import { openUi } from "@/lib/ui-bus";
import { syncViaExtension } from "@/lib/extension-bridge";
import type { CustomizationSection } from "@/components/dashboard/customize-dialog";
import { ChristmasDialog, ChristmasTree } from "@/components/christmas-button";
import { useChristmas } from "@/lib/use-christmas";
import { useTheme } from "@/components/theme-provider";
import { useMe } from "@/lib/hooks";
import { NotificationCenter } from "@/components/app-shell/notification-center";
import { relativeSyncLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RotatingHint, SHORT_HINTS } from "@/components/app-shell/rotating-hint";
import { useInviteGems } from "@/lib/use-invite-gems";
import useSWR, { useSWRConfig } from "swr";
import { fetcher } from "@/lib/types";
import dynamic from "next/dynamic";
import { useIdlePreload, useOpenedOnce } from "@/lib/lazy";

// Windows that are closed at launch load when first opened (and in the
// background once the page is idle), instead of in front of every page's
// first paint on a phone.
const loadPalette = () => import("@/components/app-shell/command-palette");
const loadQuickAdd = () => import("@/components/app-shell/quick-add-dialog");
const loadBug = () => import("@/components/app-shell/report-bug-dialog");
const loadCustomize = () => import("@/components/dashboard/customize-dialog");
const loadPlanner = () => import("@/components/today/planner-tools");
const CommandPalette = dynamic(() => loadPalette().then((m) => m.CommandPalette), { ssr: false });
const QuickAddDialog = dynamic(() => loadQuickAdd().then((m) => m.QuickAddDialog), { ssr: false });
const ReportBugDialog = dynamic(() => loadBug().then((m) => m.ReportBugDialog), { ssr: false });
const CustomizeDashboardDialog = dynamic(() => loadCustomize().then((m) => m.CustomizeDashboardDialog), { ssr: false });
const PlannerHub = dynamic(() => loadPlanner().then((m) => m.PlannerHub), { ssr: false });

const PAGES: Record<string, { title: string; subtitle: string }> = {
  "/today": { title: "Today", subtitle: "What's due this week, sorted by day" },
  "/calendar": { title: "Calendar", subtitle: "Your classes, events and due dates" },
  "/inbox": { title: "Inbox", subtitle: "Announcements, messages and comments from your teachers" },
  "/grades": { title: "Grades", subtitle: "Your current grades in every class" },
  "/courses": { title: "Classes", subtitle: "All your Canvas classes" },
  "/starred": { title: "Starred", subtitle: "Assignments and tasks you starred" },
  "/hidden": { title: "Hidden", subtitle: "Assignments you've hidden" },
  "/notes": { title: "Notes", subtitle: "Your own notes, separate from Canvas" },
  "/analytics": { title: "Insights", subtitle: "Your workload and progress over time" },
  "/more": { title: "More", subtitle: "Everything else in Docket" },
  "/rewards": { title: "Rewards", subtitle: "Your progress, shop and collection" },
  "/guide": { title: "Guide dashboard", subtitle: "Your powers as a Docket Guide" },
  "/invite": { title: "Invite friends", subtitle: "You both get gems" },
  "/flashcards": { title: "Flashcards", subtitle: "Study a few minutes a day" },
  "/activity": { title: "Recent activity", subtitle: "Grades, feedback and updates from your classes" },
  "/files": { title: "My files", subtitle: "Your Canvas files" },
  "/scans": { title: "Scans", subtitle: "Your homework scans" },
  "/groups": { title: "Groups", subtitle: "Your Canvas groups" },
  "/office-hours": { title: "Office hours", subtitle: "Sign up for time with your teachers" },
  "/settings": { title: "Settings", subtitle: "Your account, Canvas and notifications" },
};

function usePage(): { title: string; subtitle?: string } {
  const pathname = usePathname();
  if (PAGES[pathname]) return PAGES[pathname];
  if (pathname.startsWith("/courses/")) return { title: "Class" };
  return { title: "Docket" };
}

/** True once the page has scrolled past its own heading, so the phone top
 * bar can take over the title (the iOS large-title pattern). */
/** Marks the top bar once the page has scrolled past its own heading
 * (data-past), so CSS swaps the search hint for the page title. Written
 * straight to the element: crossing the line never re-renders the bar. */
function useScrolledPastHeading(ref: React.RefObject<HTMLElement | null>) {
  const pathname = usePathname();
  useEffect(() => {
    const main = document.querySelector("main");
    const bar = ref.current;
    if (!main || !bar) return;
    let past: boolean | null = null;
    const on = () => {
      const next = main.scrollTop > 72;
      if (next === past) return;
      past = next;
      bar.toggleAttribute("data-past", next);
    };
    on();
    main.addEventListener("scroll", on, { passive: true });
    return () => main.removeEventListener("scroll", on);
  }, [pathname, ref]);
}

export function TopBar() {
  const { title } = usePage();
  const [, updateSidebar] = useSidebarPreferences();
  const mod = useModKey();
  const barRef = useRef<HTMLElement>(null);
  useScrolledPastHeading(barRef);
  const router = useRouter();
  const { data: me, mutate: mutateMe } = useMe();
  // Not useAssignments(): reading the list here re-rendered the whole bar on
  // every check-off and star. The time zone comes with your account.
  const { mutate: globalMutate } = useSWRConfig();
  const mutateAssignments = () => globalMutate("/api/assignments");
  const tz = me?.user?.timezone ?? "America/New_York";
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { theme, toggle: toggleTheme } = useTheme();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [customizeRevision, setCustomizeRevision] = useState(0);
  const [customizeSection, setCustomizeSection] = useState<CustomizationSection>("appearance");
  // Opened from anywhere through the UI bus, so remember the control that
  // opened it and hand focus back there on close (Radix only does this for
  // its own trigger).
  const customizeOpener = useRef<HTMLElement | null>(null);
  const closeCustomize = (open: boolean) => { setThemesOpen(open); if (!open) requestAnimationFrame(() => customizeOpener.current?.isConnected && customizeOpener.current.focus()); };
  const customize = (section: CustomizationSection = "appearance") => { customizeOpener.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null; setCustomizeSection(section); setCustomizeRevision(value => value + 1); setThemesOpen(true); };
  const [bugReportOpen, setBugReportOpen] = useState(false);
  const [feedbackTab, setFeedbackTab] = useState<"bug" | "idea" | "mine">("bug");
  const openFeedback = (tab: "bug" | "idea" | "mine" = "bug") => { setFeedbackTab(tab); setBugReportOpen(true); };
  useUiEvent("new-task", () => setQuickAddOpen(true));
  useUiEvent("search", () => setPaletteOpen(true));
  useUiEvent("themes", () => customize());
  useUiEvent("effects", () => customize("effects"));
  useUiEvent("sidebar", () => customize("sidebar"));
  useUiEvent("customize-today", () => customize("today"));
  useUiEvent("bug-report", () => openFeedback("bug"));
  useUiEvent("feature-request", () => openFeedback("idea"));
  useUiEvent("sync", () => void handleSync());
  const paletteMounted = useOpenedOnce(paletteOpen);
  const quickAddMounted = useOpenedOnce(quickAddOpen);
  const customizeMounted = useOpenedOnce(themesOpen);
  const bugMounted = useOpenedOnce(bugReportOpen);
  useIdlePreload(loadQuickAdd, loadPalette, loadCustomize, loadPlanner, loadBug);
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
        // The server drops a sync that another tab or device just ran
        // (skipped): nothing changed, so don't refetch every assignment.
        const body = res.ok ? ((await res.json().catch(() => null)) as { skipped?: boolean } | null) : null;
        if (res.ok && !body?.skipped) await Promise.all([mutateAssignments(), mutateMe()]);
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      // Something else (a window, a menu) already took this key.
      if (e.defaultPrevented || document.querySelector("[role=dialog][data-state=open],[role=menu][data-state=open]")) return;

      const key = e.key.toLowerCase();

      if (pendingG.current) {
        pendingG.current = false;
        if (pendingGTimer.current) clearTimeout(pendingGTimer.current);
        const dest = GO_TO.find((g) => g.key === key);
        if (dest) {
          e.preventDefault();
          router.push(dest.href);
        }
        return;
      }

      if (key === "g") {
        pendingG.current = true;
        pendingGTimer.current = setTimeout(() => {
          pendingG.current = false;
        }, 900);
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }
      // N is the one people guess; Q still works for anyone used to it.
      if (key === "n" || key === "q") {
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
    clearScansOnDevice();
    router.push("/login");
    router.refresh();
  }

  const rewards = useRewards();
  const xmas = useChristmas();
  const [xmasOpen, setXmasOpen] = useState(false);
  const inviteGems = useInviteGems().gems;
  const { data: friendCount } = useSWR<{ friends: number; requests: number; messages?: number }>("/api/friends?count=1", fetcher, { revalidateOnFocus: true, dedupingInterval: 60_000 });
  // Blank (not "?") while the account loads.
  const initials = (me?.user?.name ?? "")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      <header ref={barRef} className="group/top app-topbar sticky top-0 z-30 shrink-0 px-3 pt-[calc(0.5rem+var(--sat))] md:px-4 lg:pt-[calc(0.75rem+var(--sat))]">
        <div className="glass material-chrome flex h-14 items-center lg:h-14 gap-1.5 rounded-[var(--r-xl)] pl-1.5 pr-1.5 sm:gap-2 sm:pl-3 md:pl-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)_minmax(max-content,1fr)] lg:gap-4 lg:pr-2">
        {/* Phones and tablets: the logo, then a big search bar. Once the page
            has scrolled past its own heading the bar names the page (like
            Safari's address bar), and a tap still searches. */}
        {/* Phones: the bar is all search (the Today tab is home, so no logo).
            Tablets keep the wordmark. */}
        <Link href="/today" aria-label="Docket, go to Today" className="shrink-0 max-sm:hidden lg:hidden">
          <DocketWordmark size={24} />
        </Link>
        <div className="lg-search relative flex h-11 min-w-0 flex-1 items-center rounded-full sm:mx-2 lg:hidden">
          <button
            onClick={() => setPaletteOpen(true)}
            aria-label="Search or ask Docket"
            className="relative grid h-full min-w-0 flex-1 items-center pl-10 pr-1 text-left text-[16px] max-md:!text-[16px]"
          >
            <Search className="absolute left-3.5 size-[18px] text-foreground-muted" />
            <span className={cn("col-start-1 row-start-1 flex min-w-0 text-foreground-subtle transition-[opacity,translate] duration-200 ease-out group-data-[past]/top:-translate-y-1 group-data-[past]/top:opacity-0")}><RotatingHint hints={SHORT_HINTS} /></span>
            <span aria-hidden className={cn("col-start-1 row-start-1 truncate font-semibold tracking-tight text-foreground transition-[opacity,translate] duration-200 ease-out translate-y-1 opacity-0 group-data-[past]/top:translate-y-0 group-data-[past]/top:opacity-100")}>{title}</span>
          </button>
          <button type="button" onClick={() => openUi("assistant")} aria-label="Ask Docket" data-tour="assistant" className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-full">
            <LivingOrb state="idle" className="size-8" />
          </button>
        </div>

        {/* Wide screens. Left: the page's name, once its own heading has
            scrolled away (the macOS toolbar title). */}
        <div className="hidden min-w-0 items-center gap-1 lg:flex">
          {/* Only while the sidebar is hidden (globals.css, .sidebar-show). */}
          <button type="button" data-sidebar-toggle aria-label="Show sidebar" title={`Show sidebar (${mod === "⌘" ? "⌘\\" : "Ctrl \\"})`} onClick={() => updateSidebar({ collapsed: false })} className="sidebar-show size-9 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover-surface hover:text-foreground">
            <SidebarIcon className="size-[18px]" />
          </button>
          <span aria-hidden className={cn("min-w-0 truncate pl-1 text-[14px] font-semibold tracking-[-0.01em] text-foreground transition-[opacity,translate] duration-300 ease-out translate-y-1 opacity-0 group-data-[past]/top:translate-y-0 group-data-[past]/top:opacity-100")}>{title}</span>
        </div>

        {/* Centre: one bar to find anything or ask. Type to search; the Ask
            button (or a question and Enter) hands it to the assistant. */}
        <div data-tour="search" className="search-trigger lg-search hidden h-11 w-full min-w-0 items-center rounded-full pr-1.5 lg:flex">
          <button
            onClick={() => setPaletteOpen(true)}
            aria-label="Search or ask about assignments, classes, grades and settings"
            className="group flex h-full min-w-0 flex-1 items-center gap-2.5 pl-4 pr-2 text-[14.5px] text-foreground-subtle transition-colors hover:text-foreground-muted"
          >
            <Search className="size-[17px] shrink-0 text-foreground-muted transition-colors group-hover:text-foreground" />
            <RotatingHint />
            <SearchKey className="lg-kbd shrink-0" />
          </button>
          <button type="button" onClick={() => openUi("assistant")} className="glass-control flex h-8 shrink-0 items-center gap-1.5 rounded-full pl-1 pr-3 text-[13px] font-semibold text-foreground">
            <LivingOrb state="idle" className="size-6" />
            Ask
          </button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 lg:justify-self-end">
          <Button size="sm" onClick={() => setQuickAddOpen(true)} aria-label="New task" data-tour="new-task" className="new-task-btn h-9 gap-1.5 pl-3 pr-4 max-lg:hidden">
            <Plus className="size-4" strokeWidth={2.5} />
            <span>New task</span>
          </Button>

          {/* Customize and the bell share one capsule, like a macOS toolbar
              group. Christmas mode, the streak and the level live in the
              account menu. */}
          <div className="toolbar-group flex items-center rounded-full p-0.5 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none">
            <Button size="icon" variant="ghost" onClick={() => customize()} aria-label="Customize Docket" title="Customize Docket" data-tour="customize" className="size-8 max-sm:hidden">
              <Palette className="size-[17px]" weight="duotone" />
            </Button>
            <NotificationCenter timezone={tz} />
          </div>

          {customizeMounted && <CustomizeDashboardDialog key={customizeRevision} open={themesOpen} onOpenChange={closeCustomize} initialTab={customizeSection} />}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="relative ml-1 grid place-items-center max-lg:size-11 max-lg:ml-0 max-lg:[&>.reward-avatar]:size-9" data-tour="themes" aria-label="Your account">
                <RewardAvatar initials={initials} icon={rewards.enabled ? rewards.equipped.icon : null} frame={rewards.enabled ? rewards.equipped.frame : null} avatar={rewards.enabled ? rewards.picture : null} />
                {me?.user?.isGuide && <GuideMark tier={me.user.guideTier ?? "guide"} />}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="flex flex-col gap-0.5 normal-case">
                <span className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                  {me?.user?.name}
                  {me?.user?.isGuide && <GuideTag tier={me.user.guideTier ?? "guide"} />}
                  {me?.user?.ambassador && <span className="rounded-full bg-rose-100 px-1.5 py-px text-[12px] font-semibold text-rose-900 dark:bg-rose-400/20 dark:text-rose-200">{me.user.ambassador}</span>}
                </span>
                <span className="text-[12px] font-normal text-foreground-subtle">{me?.user?.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {rewards.enabled && rewards.progress && (
                <>
                  <DropdownMenuItem onClick={() => router.push("/rewards")} className="flex-col items-stretch gap-1.5 py-2.5" aria-label={`Rewards: ${rewards.progress.streak} day streak, level ${rewards.progress.level}`}>
                    <span className="flex items-center gap-1.5">
                      <Flame state={rewards.progress.streak === 0 ? "out" : rewards.progress.streakAtRisk ? "risk" : "lit"} className="h-4 w-3.5" />
                      <span className="t-num font-semibold">{rewards.progress.streak} day streak</span>
                      <span className="t-num ml-auto text-[12px] text-foreground-muted">{rewards.progress.levelTitle} · Level {rewards.progress.level}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(4, Math.min(100, ((rewards.progress.earned - rewards.progress.levelFrom) / Math.max(1, rewards.progress.levelTo - rewards.progress.levelFrom)) * 100))}%` }} />
                      </span>
                      <span className="t-num text-[11px] text-foreground-subtle">{rewards.progress.earned - rewards.progress.levelFrom} / {rewards.progress.levelTo - rewards.progress.levelFrom} XP</span>
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <p className="px-2.5 pb-1.5 text-[11px] text-foreground-subtle">
                {me?.canvasConnection ? relativeSyncLabel(me.canvasConnection.lastSyncedAt) : "Canvas not connected"}
              </p>
              <DropdownMenuSeparator />
              {/* On phones the header only has room for the essentials; the rest lives here. */}
              <div>
                <DropdownMenuItem onClick={handleSync} disabled={syncing}>
                  <RefreshCw className={cn("size-3.5", syncing && "animate-spin")} /> Sync with Canvas
                </DropdownMenuItem>
                <DropdownMenuItem data-tour="themes-item" onClick={() => customize()}>
                  <Palette className="size-3.5" /> Customize Docket
                </DropdownMenuItem>
                {xmas.season && (
                  <DropdownMenuItem onClick={() => setXmasOpen(true)}>
                    <span className="-m-0.5 grid size-[18px] place-items-center"><ChristmasTree /></span> Christmas mode
                    <span className="ml-auto pl-3 text-[12px] text-foreground-subtle">{xmas.on ? "On" : "Off"}</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={toggleTheme}>
                  {theme === "dark" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />} {theme === "dark" ? "Light mode" : "Dark mode"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </div>
              <DropdownMenuItem onClick={() => router.push("/settings")}>
                <Settings className="size-3.5" /> Settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/rewards?tab=invite")}>
                <UserPlus className="size-3.5 text-accent" /> Friends
                {friendCount?.requests || friendCount?.messages ? (
                  <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">{(friendCount.requests ?? 0) + (friendCount.messages ?? 0)}</span>
                ) : (
                  <span className="ml-auto pl-3 text-[12px] font-semibold text-accent">+{inviteGems} gems an invite</span>
                )}
              </DropdownMenuItem>
              {me?.user?.isGuide && (
                <DropdownMenuItem onClick={() => router.push("/guide")}>
                  {(() => {
                    const look = TIER_LOOK[me.user.guideTier ?? "guide"];
                    return <look.Icon className={cn("size-3.5", look.text)} weight="bold" />;
                  })()}{" "}
                  Guide dashboard
                </DropdownMenuItem>
              )}
              {me?.user?.isAdmin && (
                <DropdownMenuItem onClick={() => router.push("/admin")} className="text-accent">
                  <ShieldCheck className="size-3.5" /> Admin
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => openUi("shortcuts")} className="max-lg:hidden">
                <Keyboard className="size-3.5" /> Keyboard shortcuts <kbd className="ml-auto pl-3 text-[11px] text-foreground-subtle">?</kbd>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openFeedback("bug")}>
                <Bug className="size-3.5" /> Report a bug
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openFeedback("idea")}>
                <Lightbulb className="size-3.5" /> Suggest a feature
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="text-danger">
                <LogOut className="size-3.5" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        </div>
      </header>

      {paletteMounted && <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} onQuickAdd={() => setQuickAddOpen(true)} />}
      {quickAddMounted && <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />}
      <KeyboardShortcutsDialog />
      {xmas.season && <ChristmasDialog open={xmasOpen} onOpenChange={setXmasOpen} />}
      <PlannerHub />
      {bugMounted && <ReportBugDialog open={bugReportOpen} onOpenChange={setBugReportOpen} initialTab={feedbackTab} />}
    </>
  );
}
