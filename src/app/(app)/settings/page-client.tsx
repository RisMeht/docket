"use client";
import { MOTION, CALM_TRANSITION, CALM_EASE } from "@/lib/motion";

import { InstallAppPanel } from "@/components/settings/install-app-panel";
import { PushSettings } from "@/components/push/push-controls";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { Suspense, useDeferredValue, useEffect, useRef, useState, type ComponentType } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { AlertTriangle, Bug, CheckCircle2, ChevronLeft, ChevronRight, KeyRound, Keyboard, LifeBuoy, Lightbulb, RefreshCw, Unplug, PlayCircle, CalendarDays, Mail, MailWarning, UserRound, BellRing, Layers, Link2, Search, ShieldCheck, Sun, CalendarRange, Users, Star, Palette, X, Flame, Megaphone, Heart, LayoutGrid, ListChecks, type IconWeight } from "@/components/icons";
import { SettingsRow, IconTile } from "@/components/settings/grouped";
import { GroupedList, GroupedRow } from "@/components/ui/grouped-list";
import { initialsOf } from "@/components/app-shell/monogram";
import { RewardAvatar } from "@/components/rewards/reward-avatar";
import { useRewards } from "@/lib/use-rewards";
import { SlidingPill } from "@/components/motion/sliding-pill";
import { SECTIONS, sectionFor, searchSettings, type SectionId } from "@/lib/settings-sections";
import { ExternalCalendarsCard } from "@/components/settings/external-calendars-card";
import { WorkspacesCard } from "@/components/settings/workspaces-card";
import { WellbeingPanel } from "@/components/settings/wellbeing-panel";
import { SHAKE_KEY, askMotion, shakeOn } from "@/components/glitch-report";
import { SettingsCanvasConnect } from "@/components/canvas/settings-canvas-connect";
import { CanvasReadOnlyToggle } from "@/components/canvas/canvas-read-only-toggle";
import { cn } from "@/lib/utils";
import { GuideDesk } from "@/components/settings/guide-desk";
import { DeleteAccount } from "@/components/settings/delete-account";
import { TERMS_VERSION, legalDate, legalFromJson } from "@/lib/legal";
import { openUi } from "@/lib/ui-bus";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { ModePicker } from "@/components/settings/mode-picker";
import { PagesSwitches } from "@/components/settings/pages-switches";
import { GoogleTasksPanel } from "@/components/settings/google-tasks-panel";
import { useFun } from "@/lib/use-fun";
import { ChristmasSwitch } from "@/components/settings/christmas-switch";
import { WhatsNew } from "@/components/settings/whats-new";
import { VERSION } from "@/lib/changelog";
import { useUnseenUpdate } from "@/lib/use-unseen-update";
import { NotifyPrefsPanel } from "@/components/settings/notify-prefs";
import { CanvasEmailPanel, useCanvasEmail } from "@/components/settings/canvas-email-prefs";
import { CalendarFeedPanel } from "@/components/settings/calendar-feed";
import { FamilyPanel } from "@/components/settings/family-view";
import { Panel, SettingRow } from "@/components/settings/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useMe } from "@/lib/hooks";
import { canvasTokenDead } from "@/lib/canvas-auth-error";
import { relativeSyncLabel } from "@/lib/format";
import { COMMON_TIMEZONES } from "@/lib/timezones";
import { useTour } from "@/components/onboarding/tour-context";

function SettingsForm() {
  const { data: me, mutate } = useMe();
  const { start: startTour } = useTour();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = useState(me?.user?.name ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  // Only a fresh (re)connect plays the "Connected" entrance, not every visit.
  const [justConnected, setJustConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [gcalDisconnecting, setGcalDisconnecting] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

  useEffect(() => {
    const canvasError = searchParams.get("canvas_error");
    if (canvasError) {
      toast.error(canvasError);
      router.replace("/settings?tab=canvas");
      return;
    }
    if (searchParams.get("canvas_connected")) {
      toast.success("Canvas connected");
      mutate();
      router.replace("/settings?tab=canvas");
      return;
    }
    const tasksOk = searchParams.get("gtasks_connected");
    const tasksError = searchParams.get("gtasks_error");
    if (tasksOk || tasksError) {
      if (tasksOk) toast.success("Google Tasks connected");
      else toast.error(tasksError!);
      router.replace("/settings?tab=calendars");
      return;
    }
    const connected = searchParams.get("gcal_connected");
    const error = searchParams.get("gcal_error");
    if (connected) {
      toast.success("Google Calendar connected");
      mutate();
      router.replace("/settings?tab=calendars");
    } else if (error) {
      toast.error(error);
      router.replace("/settings?tab=calendars");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  async function disconnectGoogleCalendar() {
    setGcalDisconnecting(true);
    try {
      await fetch("/api/google-calendar/disconnect", { method: "POST" });
      await mutate();
      toast.success("Google Calendar disconnected");
    } finally {
      setGcalDisconnecting(false);
    }
  }

  async function saveProfile() {
    setSavingProfile(true);
    try {
      await fetch("/api/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      await mutate();
      toast.success("Profile updated");
    } finally {
      setSavingProfile(false);
    }
  }

  async function updateTimezone(timezone: string) {
    await fetch("/api/user", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone }),
    });
    await mutate();
    toast.success("Timezone updated");
  }


  async function resendVerification() {
    setResendingVerification(true);
    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't send that");
      toast.success("Verification email sent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send that");
    } finally {
      setResendingVerification(false);
    }
  }

  // Replacing the token while still connected. Opens by itself when the
  // token stopped working or ends within 5 days, or from ?renew=1.
  const [renewOpen, setRenewOpen] = useState(() => searchParams.get("renew") === "1");
  const c0 = me?.canvasConnection;
  const tokenBroken = canvasTokenDead(c0);
  const tokenEnding = !tokenBroken && !!c0 && c0.connectionSource === "token" && !!c0.tokenExpiresAt && DateTime.fromISO(c0.tokenExpiresAt).diffNow("days").days <= 5;
  const renewing = renewOpen || tokenBroken || tokenEnding;
  // The connect (and its first sync) runs in SettingsCanvasConnect.
  async function canvasConnected() {
    setJustConnected(true);
    setRenewOpen(false);
    toast.success("Canvas connected");
    await mutate();
  }

  async function sync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/canvas/sync?force=1", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Synced ${data.assignmentsFound} assignments`);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  async function disconnect() {
    if (!confirm("Disconnect Canvas? Your existing assignments and notes stay put, but nothing will sync anymore.")) return;
    setDisconnecting(true);
    try {
      await fetch("/api/canvas/disconnect", { method: "POST" });
      await mutate();
      toast.success("Canvas disconnected");
    } finally {
      setDisconnecting(false);
    }
  }

  // The section you tap shows at once (local state); the URL remembers it.
  // "root" is the phone's list of sections (iOS Settings), shown when no
  // section is open. Wide screens always show a section beside the list.
  const [picked, setPicked] = useState<SectionId | "root" | null>(null);
  const fromUrl = searchParams.get("gcal_connected") || searchParams.get("gcal_error") || searchParams.get("gtasks_connected") || searchParams.get("gtasks_error") ? "calendars" : sectionFor(searchParams.get("tab"));
  const explicit = picked === "root" ? null : picked ?? fromUrl;
  const tab: SectionId = explicit ?? "account";
  // The list's highlight moves first; the section's cards render just
  // behind it, in the background, so building them never stalls the glide.
  const shownTab = useDeferredValue(tab);
  const { fun: funOn } = useFun();
  const pushed = useRef(false);
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  // Browser back from a section opened on a phone returns to the list.
  useEffect(() => {
    const onPop = () => {
      pushed.current = false;
      setPicked(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function selectTab(id: SectionId, anchor?: string) {
    const url = id === "account" ? "/settings?tab=account" : `/settings?tab=${id}`;
    // From the phone list, push so Back returns to it; elsewhere replace.
    if (!explicit && !pushed.current && window.matchMedia("(max-width: 1023px)").matches) {
      window.history.pushState(null, "", url);
      pushed.current = true;
    } else {
      window.history.replaceState(null, "", url);
    }
    setPicked(id);
    setQuery("");
    setJumpTo(anchor ?? null);
    // Jump (not glide) back to the top: a smooth scroll while the cards
    // swap reads as the page lurching.
    if (!anchor) document.querySelector("main")?.scrollTo({ top: 0 });
  }
  function backToList() {
    if (pushed.current) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", "/settings");
    setPicked("root");
  }

  // A search result scrolls to its card and outlines it for a moment.
  useEffect(() => {
    if (!jumpTo || shownTab !== tab) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(jumpTo);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.remove("settings-flash");
      void el.offsetWidth;
      el.classList.add("settings-flash");
      window.setTimeout(() => el.classList.remove("settings-flash"), 1700);
      setJumpTo(null);
    }, 120);
    return () => window.clearTimeout(t);
  }, [jumpTo, shownTab, tab]);

  const conn = me?.canvasConnection;
  const canvasState: Status = !me ? "none" : !conn ? "off" : conn.lastSyncStatus === "error" ? "error" : "ok";
  const nameDirty = name.trim() !== "" && name.trim() !== (me?.user?.name ?? "");
  // The header follows the tap at once, together with the sidebar pill.
  const headTab = SECTIONS.find((x) => x.id === tab) ?? SECTIONS[0];
  const headLook = SECTION_LOOK[headTab.id];
  const navProps = { tab, explicit, onSelect: selectTab, canvasState, query, onQuery: setQuery, googleOn: !!me?.googleCalendarConnection, me };

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <div className="grid items-start gap-6 lg:grid-cols-[272px_minmax(0,1fr)]">
        {/* Wide screens: one sticky glass sidebar. Phones: the list is the
            page until you open a section (then a back button returns). */}
        <SettingsSidebar {...navProps} className="max-lg:hidden" />
        <SettingsPhoneList {...navProps} className={cn("lg:hidden", explicit && "hidden")} />

        {/* The column keeps at least a screen of height, so a short section
            never shrinks the page and yanks the scroll position. The header
            stays put and only its words change; the cards below settle in
            from partly visible, so a switch never flashes an empty page. */}
        <div className={cn("flex min-h-[calc(100dvh-7.5rem)] min-w-0 flex-col gap-5", !explicit && "max-lg:hidden")}>
            <header className="glass relative flex items-center gap-3.5 overflow-hidden rounded-[var(--radius-xl)] px-4 py-3.5 sm:px-5 sm:py-4">
              <button
                type="button"
                onClick={backToList}
                aria-label="Back to Settings"
                className="-ml-1 flex h-9 shrink-0 items-center gap-0.5 rounded-full pl-1 pr-2.5 text-[14px] font-semibold text-accent transition-colors hover:bg-overlay-hover lg:hidden"
              >
                <ChevronLeft className="size-5" /> Settings
              </button>
              <span key={`tile-${headTab.id}`} className="settings-swap max-lg:hidden">
                <IconTile icon={headLook.icon} color={headLook.color} size="lg" />
              </span>
              <div key={`title-${headTab.id}`} className="settings-swap min-w-0 flex-1 max-lg:text-right">
                <h1 className="truncate text-[20px] font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[24px]">{headTab.label}</h1>
                <p className="truncate text-[13px] text-foreground-muted max-lg:hidden">{headTab.hint}</p>
              </div>
              {tab === "canvas" && (canvasState === "ok" || canvasState === "error") && <StatusPill state={canvasState} />}
            </header>

          <div key={shownTab} className="settings-swap flex flex-col gap-5">

          {shownTab === "account" && (
            <>
              <Panel id="set-profile" icon={UserRound} title="Profile" description="How Docket greets you, and the clock it plans by.">
                <div className="divide-y divide-border border-t border-border">
                  <SettingRow label="Name">
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (nameDirty) saveProfile();
                      }}
                    >
                      <Input value={name || me?.user?.name || ""} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
                      <AnimatePresence initial={false}>
                        {nameDirty && (
                          <motion.span
                            initial={{ opacity: 0, width: 0, scale: 0.9 }}
                            animate={{ opacity: 1, width: "auto", scale: 1 }}
                            exit={{ opacity: 0, width: 0, scale: 0.9 }}
                            transition={{ duration: MOTION.content / 1000, ease: EASE }}
                            className="flex shrink-0 overflow-hidden"
                          >
                            <Button type="submit" disabled={savingProfile}>
                              {savingProfile ? "Saving…" : "Save"}
                            </Button>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </form>
                  </SettingRow>
                  <SettingRow label="Email" hint="The email you sign in with. Change where emails go under Notifications.">
                    <div className="glass-field flex h-10 items-center rounded-[var(--radius-md)] px-3 text-[14px] text-foreground-muted">
                      <span className="truncate">{me?.user ? displayEmail(me.user.email) : ""}</span>
                    </div>
                    {me?.user && !me.user.emailVerified && !me.user.email.endsWith("@docket.local") && (
                      <div className="mt-2 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-warning/25 bg-warning-soft/60 px-3 py-2">
                        <span className="flex items-center gap-1.5 text-[13px] text-foreground">
                          <MailWarning className="size-3.5 shrink-0 text-warning" /> Not verified yet
                        </span>
                        <Button size="sm" variant="secondary" onClick={resendVerification} disabled={resendingVerification}>
                          {resendingVerification ? "Sending…" : "Resend"}
                        </Button>
                      </div>
                    )}
                  </SettingRow>
                  <SettingRow label="Time zone" hint="Decides when something counts as due today, or missing.">
                    <Select value={me?.user?.timezone ?? ""} onValueChange={updateTimezone}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {COMMON_TIMEZONES.map((tz) => (
                          <SelectItem key={tz.value} value={tz.value}>
                            {tz.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </SettingRow>
                </div>
              </Panel>
              <Panel id="set-family" icon={Users} title="Family view" description="A private page and weekly email for a parent or guardian with your grades, what's due and what's missing. They can only look.">
                <FamilyPanel />
              </Panel>

              <Panel id="set-legal" icon={ShieldCheck} title="Terms and privacy" description="The rules for using Docket, and what it does with your data.">
                <GroupedList className="-mx-1" footer={(() => { const l = legalFromJson(me?.user?.workspaceEmoji); return l ? (l.v === TERMS_VERSION ? `You accepted these on ${legalDate(l.at)}.` : `You accepted the version from ${legalDate(l.v)} on ${legalDate(l.at)}.`) : undefined; })()}>
                  <GroupedRow href="/terms" title="Terms of Service" />
                  <GroupedRow href="/privacy" title="Privacy Policy" />
                </GroupedList>
              </Panel>

              {me?.user && (
                <Panel id="set-delete" icon={UserRound} title="Leave Docket" description="Delete your account and everything in it. This can't be undone.">
                  <DeleteAccount email={me.user.email} />
                </Panel>
              )}
            </>
          )}

          {shownTab === "notifications" && (
            <>
              <Panel id="set-push" icon={BellRing} title="On this device" description="Pings on your phone or computer, even with Docket closed.">
                <PushSettings />
              </Panel>
              <Panel id="set-notify" icon={BellRing} title="What's worth a ping" description="Applies to pings and the bell.">
                <NotifyPrefsPanel />
              </Panel>
              <Panel id="set-email" icon={Mail} title="Email" description="A morning heads-up and a Sunday recap.">
                <EmailSettings />
              </Panel>
              <CanvasEmailSection />
            </>
          )}

          {shownTab === "canvas" && (
            <>
              <Panel
                id="settings-canvas"
                icon={Link2}
                title="Your Canvas"
                description="Docket pulls in your classes, assignments, grades and announcements by itself."
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {conn ? (
                    <motion.div key="connected" {...SWAP} className="flex flex-col gap-4">
                      <motion.div
                        initial={justConnected ? { opacity: 0, y: 10, scale: 0.97 } : false}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: MOTION.content / 1000, ease: EASE }}
                        className="glass-control flex items-center gap-3 rounded-[16px] p-3.5"
                      >
                        <motion.span
                          initial={justConnected ? { scale: 0.3, rotate: -30 } : false}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ ...CALM_TRANSITION, delay: 0.1 }}
                          className="shrink-0"
                        >
                          <IconTile icon={conn.lastSyncStatus === "error" ? AlertTriangle : CheckCircle2} color={conn.lastSyncStatus === "error" ? "#E5484D" : "#30A46C"} />
                        </motion.span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-foreground">{conn.canvasName}</p>
                          <p className="truncate text-[12px] text-foreground-subtle">{conn.baseUrl.replace(/^https?:\/\//, "")}</p>
                        </div>
                        <span className="hidden shrink-0 text-[12px] text-foreground-subtle sm:block">{relativeSyncLabel(conn.lastSyncedAt)}</span>
                      </motion.div>
                      {conn.lastSyncStatus === "error" && conn.lastSyncError && !tokenBroken && (
                        <p className="rounded-[12px] bg-danger/10 px-3 py-2.5 text-[13px] leading-relaxed text-danger">{conn.lastSyncError}</p>
                      )}
                      {/* An expired or ending token is replaced right here: no
                          need to disconnect first (the old key is retired). */}
                      {renewing ? (
                        <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-overlay-hover/40 p-3.5">
                          <div className="flex items-start gap-3">
                            <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", tokenBroken ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning")}><KeyRound className="size-4" /></span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[16px] font-semibold text-foreground">{tokenBroken ? "Your Canvas connection expired" : tokenEnding ? "Your Canvas connection ends soon" : "Reconnect Canvas"}</p>
                              <p className="text-[13px] leading-relaxed text-foreground-muted">The Docket extension makes a fresh connection in a few seconds. Your classes, notes and progress stay exactly as they are.</p>
                            </div>
                          </div>
                          <SettingsCanvasConnect currentBaseUrl={conn.baseUrl} email={me?.user?.email} autoStart={renewOpen} onConnected={canvasConnected} onCancel={tokenBroken ? undefined : () => setRenewOpen(false)} />
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="secondary" onClick={sync} disabled={syncing}>
                          <RefreshCw className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing…" : "Sync now"}
                        </Button>
                        {!renewing && (
                          <Button size="sm" variant="secondary" onClick={() => setRenewOpen(true)}>
                            <RefreshCw /> Reconnect
                          </Button>
                        )}
                        <span className="flex-1" />
                        <Button size="sm" variant="ghost" className="text-danger" onClick={disconnect} disabled={disconnecting}>
                          <Unplug /> Disconnect
                        </Button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div key="connect" {...SWAP} className="flex flex-col gap-4">
                      <SettingsCanvasConnect email={me?.user?.email} onConnected={canvasConnected} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Panel>
              {conn && (
                <Panel icon={ShieldCheck} title="Safety" description="Keep Docket from changing anything on Canvas.">
                  <CanvasReadOnlyToggle />
                </Panel>
              )}
            </>
          )}

          {shownTab === "calendars" && (
            <>
              <Panel
                id="set-gcal"
                icon={CalendarDays}
                title="Google Calendar"
                description="See your schedule next to your homework. Docket doesn't change your events."
                action={me?.googleCalendarConnection ? <StatusPill state="ok" /> : undefined}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {me?.googleCalendarConnection ? (
                    <motion.div key="on" {...SWAP} className="glass-control flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-foreground">{me.googleCalendarConnection.googleEmail}</p>
                        <p className="text-[12px] text-foreground-subtle">Your primary calendar</p>
                      </div>
                      <Button size="sm" variant="ghost" className="text-danger" onClick={disconnectGoogleCalendar} disabled={gcalDisconnecting}>
                        <Unplug /> Disconnect
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div key="off" {...SWAP} className="flex flex-col gap-3">
                      <Button asChild className="self-start">
                        <a href="/api/google-calendar/connect">
                          <CalendarDays /> Connect Google Calendar
                        </a>
                      </Button>
                      <p className="text-[13px] leading-relaxed text-foreground-muted">
                        School account says “Access blocked”? Add it under <b className="font-semibold text-foreground">Other calendars</b> below with its iCal link instead.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Panel>

              {/* Behind the google-tasks flag until Google verifies the app. */}
              {me?.user?.googleTasks && (
              <Panel
                id="set-gtasks"
                icon={ListChecks}
                title="Google Tasks"
                description="Bring your Google Tasks lists into Docket. They stay in sync, and Docket never changes them."
              >
                <GoogleTasksPanel />
              </Panel>
              )}

              <div id="set-ics" className="rounded-[var(--radius-xl)]">
                <ExternalCalendarsCard index={1} />
              </div>
              <Panel id="set-feed" icon={CalendarDays} title="Your due dates in other calendars" description="Subscribe in Apple, Google or Outlook Calendar to see what's due there.">
                <CalendarFeedPanel />
              </Panel>
            </>
          )}

          {shownTab === "whatsnew" && <WhatsNew />}

          {shownTab === "appearance" && (
            <Panel id="set-look" icon={Palette} title="Look" description="Themes, background, glass and what shows on Today all live in one window.">
              <button
                type="button"
                onClick={() => openUi("themes")}
                className="glass-control group flex w-full items-center gap-4 rounded-[18px] p-3 text-left"
              >
                <span aria-hidden className="look-preview relative h-14 w-20 shrink-0 overflow-hidden rounded-[12px]">
                  <span className="absolute inset-x-2 top-2 h-2 rounded-full bg-white/70" />
                  <span className="absolute bottom-2 left-2 h-5 w-9 rounded-[6px] bg-white/60" />
                  <span className="absolute bottom-2 right-2 h-5 w-5 rounded-[6px] bg-white/40" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-foreground">Customize Docket</span>
                  <span className="block text-[13px] text-foreground-muted">Pick a theme, change the background, tune the glass.</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
              </button>
              <ChristmasSwitch />
            </Panel>
          )}

          {shownTab === "wellbeing" && <WellbeingPanel />}

          {shownTab === "rewards" && (
            <>
              <Panel
                id="settings-rewards"
                icon={LayoutGrid}
                title="Simple or Fun"
                description="Simple is just your planner. Fun adds streaks, rewards, leagues and friends. Switching never loses anything you've earned."
              >
                <ModePicker />
              </Panel>
              <Panel
                id="settings-pages"
                icon={Layers}
                title="Pages"
                description="Everything is on. Turn off what you don't use and it leaves More, search and the sidebar."
              >
                <PagesSwitches />
              </Panel>
              {funOn && (
                <Panel
                  id="settings-rewards-options"
                  icon={Flame}
                  title="Rewards"
                  description="How Fun looks and sounds."
                  action={
                    <Button size="sm" variant="ghost" onClick={() => openUi("rewards-tour")}>
                      How it works
                    </Button>
                  }
                >
                  <RewardsSettings hideMain />
                </Panel>
              )}
            </>
          )}

          {shownTab === "workspaces" && (
            <div id="set-workspaces" className="flex flex-col gap-5 rounded-[var(--radius-xl)]">
              <WorkspacesCard index={0} />
            </div>
          )}

          {shownTab === "help" && (
            <>
              <Panel id="set-help" icon={LifeBuoy} title="Get help" description="Not sure where something is? Ask Docket in the corner, or try one of these.">
                <GroupedList className="-mx-1">
                  {HELP_ROWS.map((r) => (
                    <GroupedRow
                      key={r.title}
                      icon={<IconTile icon={r.icon} color={r.color} />}
                      title={r.title}
                      subtitle={r.subtitle}
                      trailing={<ChevronRight className="size-3.5 shrink-0 text-foreground-subtle" weight="bold" />}
                      onClick={r.id === "tour" ? () => startTour() : () => openUi(r.id)}
                      className={r.id === "shortcuts" ? "max-md:hidden" : undefined}
                    />
                  ))}
                </GroupedList>
                <ShakeSetting />
              </Panel>
              <div id="set-install" className="rounded-[var(--radius-xl)]">
                <InstallAppPanel index={1} />
              </div>
              {me?.user?.isGuide && <Panel icon={Star} title="Guide desk" description="Guide benefits and a direct line for your ideas."><GuideDesk /></Panel>}
              <p className="text-center text-[12px] text-foreground-subtle">
                <span className="glass-text">Docket {VERSION}</span>
              </p>
            </>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}

type Status = "ok" | "error" | "off" | "none";

/** Canvas emails, only for students the canvas-emails flag lets in. */
function CanvasEmailSection() {
  const { data } = useCanvasEmail();
  if (!data?.enabled) return null;
  return (
    <Panel id="set-canvas-email" icon={Mail} title="Canvas emails" description="Grades, announcements and changes from Canvas, by email.">
      <CanvasEmailPanel />
    </Panel>
  );
}

const SECTION_LOOK: Record<SectionId, { icon: ComponentType<{ className?: string; weight?: IconWeight }>; color: string }> = {
  account: { icon: UserRound, color: "#64748B" },
  canvas: { icon: Link2, color: "#E5484D" },
  calendars: { icon: CalendarDays, color: "#30A46C" },
  notifications: { icon: BellRing, color: "#FF8A00" },
  appearance: { icon: Palette, color: "#2F7CF6" },
  rewards: { icon: LayoutGrid, color: "#A855F7" },
  wellbeing: { icon: Heart, color: "#F43F5E" },
  workspaces: { icon: Layers, color: "#14B8C9" },
  help: { icon: LifeBuoy, color: "#5B5BD6" },
  whatsnew: { icon: Megaphone, color: "#EC4899" },
};

const GROUP_LABELS = ["Connections", "Docket", "Support"] as const;

const HELP_ROWS: { id: "tour" | "bug-report" | "glitch-report" | "feature-request" | "shortcuts"; icon: ComponentType<{ className?: string; weight?: IconWeight }>; color: string; title: string; subtitle: string }[] = [
  { id: "tour", icon: PlayCircle, color: "#007AFF", title: "Replay the tour", subtitle: "A two minute walk through Docket" },
  { id: "bug-report", icon: Bug, color: "#E5484D", title: "Report a problem", subtitle: "Something broken, glitchy or confusing. Or shake your phone" },
  { id: "feature-request", icon: Lightbulb, color: "#F5A524", title: "Suggest a feature", subtitle: "Tell us what would help" },
  { id: "shortcuts", icon: Keyboard, color: "#64748B", title: "Keyboard shortcuts", subtitle: "Move faster on a computer" },
];

/** Shake to report a glitch (components/glitch-report.tsx): on by default. */
function ShakeSetting() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(shakeOn()), 0);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <label className="mt-3 flex items-center justify-between gap-3 px-1 text-[14px] text-foreground">
      <span>Shake your phone to report a glitch</span>
      <Switch
        checked={on}
        onCheckedChange={(v) => {
          setOn(v);
          try { localStorage.setItem(SHAKE_KEY, v ? "1" : "0"); } catch { /* fine */ }
          if (v) void askMotion();
        }}
      />
    </label>
  );
}

const EASE = CALM_EASE;
const SWAP = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: MOTION.content / 1000, ease: EASE },
} as const;

const displayEmail = (e: string) => (e.endsWith("@docket.local") ? "your Canvas account" : e);

function StatusDot({ state }: { state: Status }) {
  return (
    <span className="relative flex size-2">
      {state === "error" && <span className="absolute inset-0 animate-ping rounded-full bg-danger/60" />}
      <span className={cn("relative size-2 rounded-full transition-colors duration-500", state === "ok" ? "bg-success" : state === "error" ? "bg-danger" : "bg-foreground-subtle/50")} />
    </span>
  );
}

function StatusPill({ state }: { state: "ok" | "error" }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...CALM_TRANSITION, delay: 0.2 }}
      className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold", state === "ok" ? "bg-success/12 text-success" : "bg-danger/12 text-danger")}
    >
      <StatusDot state={state} /> {state === "ok" ? "Connected" : "Needs a fix"}
    </motion.span>
  );
}

type NavProps = {
  tab: SectionId;
  explicit: SectionId | null;
  onSelect: (id: SectionId, anchor?: string) => void;
  canvasState: Status;
  query: string;
  onQuery: (q: string) => void;
  googleOn: boolean;
  me: ReturnType<typeof useMe>["data"];
  className?: string;
};

/** What each row says under its name: live status where there is one. */
function useRowDetail(p: NavProps) {
  const unseenUpdate = useUnseenUpdate();
  return (id: SectionId): { detail: string; dot?: Status | "new" } => {
    if (id === "canvas") return { detail: p.canvasState === "ok" ? "Connected" : p.canvasState === "error" ? "Needs a fix" : p.canvasState === "off" ? "Not connected" : "Your school's Canvas", dot: p.canvasState === "error" ? "error" : undefined };
    if (id === "calendars") return { detail: p.googleOn ? "Google Calendar connected" : "Google and other calendars" };
    if (id === "whatsnew") return { detail: `Version ${VERSION}`, dot: unseenUpdate ? "new" : undefined };
    return { detail: SECTIONS.find((s) => s.id === id)?.hint ?? "" };
  };
}

function SearchSettings({ query, onQuery, onPick }: { query: string; onQuery: (q: string) => void; onPick: (id: SectionId, anchor?: string) => void }) {
  const { data: me } = useMe();
  const results = searchSettings(query).filter((e) => e.anchor !== "set-gtasks" || me?.user?.googleTasks);
  return (
    <>
      <label className="glass-field flex h-9 items-center gap-2 rounded-[11px] px-3">
        <Search className="size-4 shrink-0 text-foreground-subtle" />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) onPick(results[0].section, results[0].anchor);
            if (e.key === "Escape") onQuery("");
          }}
          placeholder="Search settings"
          aria-label="Search settings"
          className="min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground-subtle"
        />
        {query && (
          <button type="button" onClick={() => onQuery("")} aria-label="Clear search" className="rounded-full p-0.5 text-foreground-subtle hover:text-foreground">
            <X className="size-3.5" />
          </button>
        )}
      </label>
      <AnimatePresence initial={false}>
        {query.trim() && (
          <Collapse key="results">
            <div className="flex flex-col gap-0.5 pt-2">
              {results.length === 0 ? (
                <p className="px-3 py-3 text-[13px] text-foreground-subtle">No settings match &ldquo;{query.trim()}&rdquo;.</p>
              ) : (
                results.slice(0, 8).map((r) => {
                  const look = SECTION_LOOK[r.section];
                  return (
                    <SettingsRow
                      key={`${r.section}-${r.label}`}
                      icon={look.icon}
                      color={look.color}
                      title={r.label}
                      detail={SECTIONS.find((s) => s.id === r.section)?.label}
                      onClick={() => onPick(r.section, r.anchor)}
                    />
                  );
                })
              )}
            </div>
          </Collapse>
        )}
      </AnimatePresence>
    </>
  );
}

function ProfileCard({ me, onClick, selected }: { me: NavProps["me"]; onClick: () => void; selected?: boolean }) {
  const user = me?.user;
  // Their own picture, as in the top bar (a chosen one always shows).
  const rewards = useRewards();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "page" : undefined}
      className="hover-surface group relative z-[1] flex w-full items-center gap-3 rounded-[12px] p-2 text-left"
    >
      <RewardAvatar initials={initialsOf(user?.name || "You")} icon={rewards.enabled ? rewards.equipped.icon : null} frame={rewards.enabled ? rewards.equipped.frame : null} avatar={rewards.enabled ? rewards.picture : null} className="size-11" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-foreground">{user?.name || "Your account"}</span>
        <span className="block truncate text-[12px] text-foreground-subtle">{user ? displayEmail(user.email) : " "}</span>
      </span>
    </button>
  );
}

/** Wide screens: one sticky glass column with a highlight that glides to
 * the open section, like the sidebar of System Settings. */
function SettingsSidebar(p: NavProps) {
  const rowDetail = useRowDetail(p);
  const searching = !!p.query.trim();

  return (
    <nav aria-label="Settings" className={cn("glass flex flex-col gap-3 rounded-[var(--radius-xl)] p-3", p.className)} style={{ position: "sticky", top: "1rem" }}>
      <h1 className="px-2 pt-1 text-[22px] font-semibold tracking-[-0.025em] text-foreground">Settings</h1>
      <SearchSettings query={p.query} onQuery={p.onQuery} onPick={p.onSelect} />
      {!searching && (
        <div className="pill-host flex flex-col gap-3">
          <SlidingPill watch={p.tab} className="rounded-[12px]" />
          <ProfileCard me={p.me} onClick={() => p.onSelect("account")} selected={p.tab === "account"} />
          {GROUP_LABELS.map((_, g) => (
            <div key={g} className="flex flex-col gap-0.5">
              {SECTIONS.filter((s) => s.group === g && s.id !== "account").map((s) => {
                const d = rowDetail(s.id);
                return (
                  <SettingsRow
                    key={s.id}
                    icon={SECTION_LOOK[s.id].icon}
                    color={SECTION_LOOK[s.id].color}
                    title={s.label}
                    selected={p.tab === s.id}
                    onClick={() => p.onSelect(s.id)}
                    trailing={d.dot ? <RowDot dot={d.dot} /> : undefined}
                    className="!min-h-10 !py-1.5"
                  />
                );
              })}
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}

/** Phones: the iOS Settings list. Each group is its own glass card. */
function SettingsPhoneList(p: NavProps) {
  const rowDetail = useRowDetail(p);
  const searching = !!p.query.trim();
  return (
    <div className={cn("flex flex-col gap-4", p.className)}>
      <div className="glass flex flex-col gap-3 rounded-[var(--radius-xl)] p-3">
        <h1 className="px-2 pt-1 text-[28px] font-semibold tracking-[-0.03em] text-foreground">Settings</h1>
        <SearchSettings query={p.query} onQuery={p.onQuery} onPick={p.onSelect} />
        {!searching && (
          <ProfileCard me={p.me} onClick={() => p.onSelect("account")} />
        )}
      </div>
      {!searching &&
        GROUP_LABELS.map((_, g) => (
          <GroupedList key={g}>
            {SECTIONS.filter((s) => s.group === g && s.id !== "account").map((s) => {
              const d = rowDetail(s.id);
              return (
                <GroupedRow
                  key={s.id}
                  icon={<IconTile icon={SECTION_LOOK[s.id].icon} color={SECTION_LOOK[s.id].color} />}
                  title={s.label}
                  subtitle={d.detail}
                  onClick={() => p.onSelect(s.id)}
                  trailing={
                    <span className="flex shrink-0 items-center gap-2">
                      {d.dot && <RowDot dot={d.dot} />}
                      <ChevronRight className="size-3.5 text-foreground-subtle" weight="bold" />
                    </span>
                  }
                />
              );
            })}
          </GroupedList>
        ))}
    </div>
  );
}

function RowDot({ dot }: { dot: Status | "new" }) {
  return dot === "new" ? <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="New" /> : <StatusDot state={dot} />;
}

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsForm />
    </Suspense>
  );
}

/** Arrives with the account data — opens smoothly rather than shoving the
 * cards below it down. */
function EmailSettings() {
  const { data: me } = useMe();
  return (
    <AnimatePresence initial={false}>
      {me?.user && (
        <Collapse key="email-settings">
          <EmailSettingsInner />
        </Collapse>
      )}
    </AnimatePresence>
  );
}

function EmailSettingsInner() {
  const { data: me, mutate } = useMe();
  const user = me?.user;
  const synthetic = user?.email.endsWith("@docket.local");
  const [address, setAddress] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const current = address ?? user?.notificationEmail ?? (synthetic ? "" : user?.email ?? "");

  async function patch(body: Record<string, unknown>, message: string) {
    const res = await fetch("/api/user", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) {
      toast.error((await res.json().catch(() => ({}))).error ?? "Couldn't save");
      return;
    }
    await mutate();
    toast.success(message);
  }

  async function sendNow(kind: "day_ahead" | "weekly") {
    setSending(kind);
    try {
      const res = await fetch("/api/email/send-self", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't send");
      toast.success(`Sent to ${data.to}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send");
    } finally {
      setSending(null);
    }
  }

  if (!user) return null;
  const rows: { key: "emailNotificationsEnabled" | "weeklySummaryEnabled"; title: string; desc: string; kind: "day_ahead" | "weekly"; icon: typeof Sun }[] = [
    { key: "emailNotificationsEnabled", title: "Morning email", desc: "What's due today, tomorrow and this week, plus anything missing.", kind: "day_ahead", icon: Sun },
    { key: "weeklySummaryEnabled", title: "Weekly recap", desc: "Sunday mornings: what you finished, what's missing, the week ahead.", kind: "weekly", icon: CalendarRange },
  ];

  return (
    <div className="divide-y divide-border border-t border-border">
      <SettingRow label="Send emails to" hint={synthetic && !user.notificationEmail ? <span className="text-warning">You signed in with Canvas, so add an address to get emails.</span> : "Your personal email is the most reliable."}>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            patch({ notificationEmail: current.trim() }, current.trim() ? "Email address saved" : "Email address cleared");
            setAddress(null);
          }}
        >
          <Input type="email" placeholder="you@school.edu" value={current} onChange={(e) => setAddress(e.target.value)} />
          <AnimatePresence initial={false}>
            {address !== null && (
              <motion.span
                initial={{ opacity: 0, width: 0, scale: 0.9 }}
                animate={{ opacity: 1, width: "auto", scale: 1 }}
                exit={{ opacity: 0, width: 0, scale: 0.9 }}
                transition={{ duration: MOTION.content / 1000, ease: EASE }}
                className="flex shrink-0 overflow-hidden"
              >
                <Button type="submit">Save</Button>
              </motion.span>
            )}
          </AnimatePresence>
        </form>
      </SettingRow>
      {rows.map((r) => {
        const on = user[r.key] ?? true;
        return (
          <div key={r.key} className="flex items-center gap-3.5 py-3.5">
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-[11px] transition-colors duration-300", on ? "bg-accent-soft text-accent" : "bg-overlay-hover text-foreground-subtle")}>
              <r.icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium text-foreground">{r.title}</span>
              <span className="block text-[12px] leading-relaxed text-foreground-subtle">{r.desc}</span>
            </span>
            <button
              onClick={() => sendNow(r.kind)}
              disabled={sending !== null}
              className="hidden h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold text-accent transition-colors hover:bg-accent-soft disabled:opacity-50 sm:block"
            >
              {sending === r.kind ? "Sending…" : "Send one now"}
            </button>
            <Switch checked={on} onCheckedChange={(v) => patch({ [r.key]: v }, v ? `${r.title} on` : `${r.title} off`)} />
          </div>
        );
      })}
      <p className="pt-3.5 text-[13px] leading-relaxed text-foreground-muted">
        <b className="text-foreground">Not seeing them?</b> Check Spam, open one and tap <b className="text-foreground">Not spam</b>, then add{" "}
        <b className="text-foreground">hello@docketplanner.me</b> to your contacts. School accounts sometimes filter outside email.
      </p>
    </div>
  );
}
