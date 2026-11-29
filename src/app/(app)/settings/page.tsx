"use client";
import { MOTION, CALM_TRANSITION, CALM_EASE } from "@/lib/motion";

import { InstallAppPanel } from "@/components/settings/install-app-panel";
import { PushSettings } from "@/components/push/push-controls";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { Suspense, useDeferredValue, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { CheckCircle2, KeyRound, RefreshCw, Unplug, PlayCircle, CalendarDays, Mail, MailWarning, UserRound, BellRing, Layers, Link2, Sparkles, Sun, CalendarRange, Users, Star, Palette } from "@/components/icons";
import { ExternalCalendarsCard } from "@/components/settings/external-calendars-card";
import { WorkspacesCard } from "@/components/settings/workspaces-card";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { CanvasReadOnlyToggle } from "@/components/canvas/canvas-read-only-toggle";
import { cn } from "@/lib/utils";
import { PageHeading } from "@/components/page-heading";
import { GuideDesk } from "@/components/settings/guide-desk";
import { DeleteAccount } from "@/components/settings/delete-account";
import { openUi } from "@/lib/ui-bus";
import { RewardsSettings } from "@/components/rewards/settings-panel";
import { ChristmasSwitch } from "@/components/settings/christmas-switch";
import { WhatsNew } from "@/components/settings/whats-new";
import { VERSION } from "@/lib/changelog";
import { useUnseenUpdate } from "@/lib/use-unseen-update";
import { NotifyPrefsPanel } from "@/components/settings/notify-prefs";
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

  const [baseUrl, setBaseUrl] = useState("");
  const [token, setToken] = useState("");
  const [connecting, setConnecting] = useState(false);
  // Only a fresh (re)connect plays the "Connected" entrance, not every visit.
  const [justConnected, setJustConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [gcalDisconnecting, setGcalDisconnecting] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

  // Swapping the long connect form for the shorter progress view shrinks the
  // page, which clamps the scroller to the bottom. Re-anchor on the card so
  // the sync animation stays in view.
  useLayoutEffect(() => {
    if (!connecting) return;
    document.getElementById("settings-canvas")?.scrollIntoView({ behavior: "auto", block: "center" });
  }, [connecting]);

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

  const [tokenExpiresOn, setTokenExpiresOn] = useState<string | null>(null);
  // Replacing the token while still connected. Opens by itself when the
  // token stopped working or ends within 5 days, or from ?renew=1.
  const [renewOpen, setRenewOpen] = useState(() => searchParams.get("renew") === "1");
  const c0 = me?.canvasConnection;
  const tokenBroken = canvasTokenDead(c0);
  const tokenEnding = !tokenBroken && !!c0 && c0.connectionSource === "token" && !!c0.tokenExpiresAt && DateTime.fromISO(c0.tokenExpiresAt).diffNow("days").days <= 5;
  const renewing = !connecting && (renewOpen || tokenBroken || tokenEnding);
  async function connectCanvas() {
    if (connecting) return;
    setConnecting(true);
    try {
      const res = await fetch("/api/canvas/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: baseUrl || me?.canvasConnection?.baseUrl || "", token, ...(tokenExpiresOn ? { expiresOn: tokenExpiresOn } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect");
      toast.success(`Connected as ${data.canvasName}. Synced ${data.sync.assignmentsFound} assignments.`);
      setBaseUrl("");
      setToken("");
      setJustConnected(true);
      setRenewOpen(false);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't connect to Canvas");
    } finally {
      setConnecting(false);
    }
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

  // The tab you tap shows at once (local state); the URL just remembers it.
  const [picked, setPicked] = useState<TabId | null>(null);
  const tab = picked ?? currentTab(searchParams);
  // The menu pill moves first; the tab's cards render just behind it, in
  // the background, so building them never stalls the glide.
  const shownTab = useDeferredValue(tab);
  function selectTab(id: TabId) {
    setPicked(id);
    window.history.replaceState(null, "", id === "account" ? "/settings" : `/settings?tab=${id}`);
    document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
  }
  const conn = me?.canvasConnection;
  const canvasState: Status = !me ? "none" : !conn ? "off" : conn.lastSyncStatus === "error" ? "error" : "ok";
  const nameDirty = name.trim() !== "" && name.trim() !== (me?.user?.name ?? "");

  return (
    <div className="mx-auto w-full max-w-[1080px] px-4 pb-16 pt-5 md:px-8 md:pt-7">
      <PageHeading
        title="Settings"
        subtitle={me?.user ? <p>Signed in as <span className="font-medium text-foreground">{displayEmail(me.user.email)}</span></p> : undefined}
      />

      <div className="mt-5 grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <SettingsNav tab={tab} onSelect={selectTab} canvasState={canvasState} />

        {/* Each tab's cards animate themselves in; keyed so a switch replays it. */}
        <div key={shownTab} className="flex min-w-0 flex-col gap-5">
          {shownTab === "account" && (
            <>
              <Panel icon={UserRound} title="Profile" description="Your name and time zone." index={0}>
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
                  <SettingRow label="Timezone" hint="Decides when something counts as due today, or missing.">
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
              <Panel icon={Users} tint="var(--success)" title="Family view" description="A read-only page and weekly email for a parent or guardian." index={1}>
                <FamilyPanel />
              </Panel>

              {me?.user && (
                <Panel icon={UserRound} title="Leave Docket" description="Delete your account and everything in it." index={2}>
                  <DeleteAccount email={me.user.email} />
                </Panel>
              )}
            </>
          )}

          {shownTab === "notifications" && (
            <>
              <Panel icon={BellRing} tint="var(--warning)" title="On this device" description="Pings on your phone or computer, even with Docket closed." index={0}>
                <PushSettings />
              </Panel>
              <Panel icon={BellRing} tint="var(--accent)" title="What's worth a ping" description="Applies to pings and the bell." index={1}>
                <NotifyPrefsPanel />
              </Panel>
              <Panel icon={Mail} tint="var(--accent)" title="Email" description="A morning heads-up and a Sunday recap." index={2}>
                <EmailSettings />
              </Panel>
            </>
          )}

          {shownTab === "canvas" && (
            <>
              <Panel
                id="settings-canvas"
                icon={Link2}
                tint="var(--danger)"
                title="Canvas"
                description="Docket pulls in your classes, assignments, grades and announcements by itself."
                index={0}
                action={canvasState === "ok" || canvasState === "error" ? <StatusPill state={canvasState} /> : undefined}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {conn ? (
                    <motion.div key="connected" {...SWAP} className="flex flex-col gap-4">
                      <motion.div
                        initial={justConnected ? { opacity: 0, y: 10, scale: 0.97 } : false}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: MOTION.content / 1000, ease: EASE }}
                        className="flex items-center gap-3 rounded-[16px] border border-success/20 bg-success-soft/40 p-3.5"
                      >
                        <motion.span
                          initial={justConnected ? { scale: 0.3, rotate: -30 } : false}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ ...CALM_TRANSITION, delay: 0.1 }}
                          className="shrink-0"
                        >
                          <CheckCircle2 className="size-5 text-success" />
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
                              <p className="text-[16px] font-semibold text-foreground">{tokenBroken ? "Your Canvas token expired" : "Get a new Canvas token"}</p>
                              <p className="text-[13px] leading-relaxed text-foreground-muted">Follow the steps below to make a new one. It takes about a minute, and your classes, notes and progress stay exactly as they are.</p>
                            </div>
                          </div>
                          <CanvasConnectFields baseUrl={baseUrl || conn.baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onConnect={connectCanvas} onExpiresOnChange={setTokenExpiresOn} submitLabel="Save new token" />
                          {!tokenBroken && <button type="button" onClick={() => setRenewOpen(false)} className="self-start text-[13px] font-semibold text-foreground-muted hover:text-foreground">Cancel</button>}
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        {!renewing && (
                          <Button size="sm" variant="secondary" onClick={() => setRenewOpen(true)}>
                            <KeyRound /> New token
                          </Button>
                        )}
                        <Button size="sm" variant="secondary" onClick={sync} disabled={syncing}>
                          <RefreshCw className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing…" : "Sync now"}
                        </Button>
                        <Button size="sm" variant="ghost" className="text-danger" onClick={disconnect} disabled={disconnecting}>
                          <Unplug /> Disconnect
                        </Button>
                      </div>
                      <CanvasReadOnlyToggle />
                    </motion.div>
                  ) : connecting ? (
                    <motion.div key="connecting" {...SWAP}>
                      <CanvasSyncProgress />
                    </motion.div>
                  ) : (
                    <motion.div key="connect" {...SWAP} className="flex flex-col gap-4">
                      <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onConnect={connectCanvas} onExpiresOnChange={setTokenExpiresOn} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Panel>

            </>
          )}

          {shownTab === "calendars" && (
            <>
              <Panel
                icon={CalendarDays}
                tint="var(--success)"
                title="Google Calendar"
                description="See your schedule next to your homework. Docket doesn't change your events."
                index={1}
                action={me?.googleCalendarConnection ? <StatusPill state="ok" /> : undefined}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {me?.googleCalendarConnection ? (
                    <motion.div key="on" {...SWAP} className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-border bg-overlay-hover/40 p-3.5">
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

              <ExternalCalendarsCard index={1} />
              <Panel icon={CalendarDays} tint="var(--accent)" title="Your due dates in other calendars" description="Subscribe in Apple, Google or Outlook Calendar to see what's due there." index={2}>
                <CalendarFeedPanel />
              </Panel>

            </>
          )}

          {shownTab === "whatsnew" && <WhatsNew />}

          {shownTab === "app" && (
            <>
              <Panel icon={Palette} title="Look" description="Background, colors, glass and what shows on Today." index={0}>
                <Button variant="secondary" onClick={() => openUi("themes")}>
                  <Palette /> Customize Docket
                </Button>
                <ChristmasSwitch />
              </Panel>
              <Panel id="settings-rewards" icon={Sparkles} title="Rewards" description="XP, streaks, gems and the shop. All optional: turn them off and Docket is just your planner." index={1}>
                <RewardsSettings />
              </Panel>
              <WorkspacesCard index={2} />
              <InstallAppPanel index={3} />
              <Panel icon={PlayCircle} title="Help" description="Not sure where something is? Ask Docket in the corner, or take a quick tour." index={4}>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => startTour()}>
                    <PlayCircle /> Replay the tour
                  </Button>
                  <Button variant="ghost" onClick={() => openUi("rewards-tour")}>
                    How rewards work
                  </Button>
                </div>
              </Panel>
              {me?.user?.isGuide && <Panel icon={Star} tint="#f59e0b" title="Guide desk" description="Guide benefits and a direct line for your ideas." index={4}><GuideDesk /></Panel>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

type TabId = "account" | "canvas" | "calendars" | "notifications" | "app" | "whatsnew";
type Status = "ok" | "error" | "off" | "none";

const TABS: { id: TabId; label: string; hint: string; icon: typeof UserRound }[] = [
  { id: "account", label: "Account", hint: "Name, email, family view", icon: UserRound },
  { id: "canvas", label: "Canvas", hint: "Your school's Canvas", icon: Link2 },
  { id: "calendars", label: "Calendars", hint: "Google and other calendars", icon: CalendarDays },
  { id: "notifications", label: "Notifications", hint: "Phone, email, quiet hours", icon: BellRing },
  { id: "app", label: "Docket", hint: "Look, rewards, help", icon: Layers },
  { id: "whatsnew", label: "What's new", hint: `Version ${VERSION}`, icon: Sparkles },
];
/** Old links (?tab=connections, help, workspaces) still land somewhere sensible. */
const TAB_ALIASES: Record<string, TabId> = { connections: "canvas", workspaces: "app", help: "app", rewards: "app" };

const EASE = CALM_EASE;
const SWAP = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: MOTION.content / 1000, ease: EASE },
} as const;

function currentTab(params: URLSearchParams | ReturnType<typeof useSearchParams>): TabId {
  const t = params.get("tab");
  if (params.get("gcal_connected") || params.get("gcal_error")) return "calendars";
  if (TABS.some((x) => x.id === t)) return t as TabId;
  if (t && TAB_ALIASES[t]) return TAB_ALIASES[t];
  return "account";
}

const displayEmail = (e: string) => (e.endsWith("@docket.local") ? "your Canvas account" : e);

function StatusDot({ state }: { state: Status }) {
  return (
    <span className="relative flex size-2.5">
      {state === "error" && <span className="absolute inset-0 animate-ping rounded-full bg-danger/60" />}
      <span
        className={cn(
          "relative size-2.5 rounded-full transition-colors duration-500",
          state === "ok" ? "bg-success" : state === "error" ? "bg-danger" : "bg-foreground-subtle/50"
        )}
      />
    </span>
  );
}

function StatusPill({ state }: { state: "ok" | "error" }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...CALM_TRANSITION, delay: 0.2 }}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
        state === "ok" ? "bg-success/12 text-success" : "bg-danger/12 text-danger"
      )}
    >
      <StatusDot state={state} /> {state === "ok" ? "Connected" : "Needs a fix"}
    </motion.span>
  );
}

/** Tab menu: a sticky glass list on wide screens, a swipeable row on
 * phones. One pill glides to whichever tab you pick. */
function SettingsNav({ tab, onSelect, canvasState }: { tab: TabId; onSelect: (id: TabId) => void; canvasState: Status }) {
  const unseenUpdate = useUnseenUpdate();
  const rowRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  // One pill glides to the picked tab. Plain transforms (not a shared
  // layout animation) so the sticky menu can't throw its measurements off.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const pill = pillRef.current;
    const el = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (!row || !pill || !el) return;
    const place = () => {
      pill.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`;
      pill.style.width = `${el.offsetWidth}px`;
      pill.style.height = `${el.offsetHeight}px`;
    };
    const glide = "transform 460ms cubic-bezier(0.32,0.72,0,1), width 460ms cubic-bezier(0.32,0.72,0,1), height 460ms cubic-bezier(0.32,0.72,0,1)";
    pill.style.transition = placed.current ? glide : "none";
    place();
    pill.style.opacity = "1";
    placed.current = true;
    // Phones: keep the picked tab in view in the swipeable row.
    if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: el.offsetLeft - (row.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
    // The menu changes shape at the wide breakpoint; follow it without gliding.
    let size = `${row.clientWidth}x${row.clientHeight}`;
    const ro = new ResizeObserver(() => {
      const next = `${row.clientWidth}x${row.clientHeight}`;
      if (next === size) return; // the first report just confirms the size
      size = next;
      pill.style.transition = "none";
      place();
    });
    ro.observe(row);
    return () => ro.disconnect();
  }, [tab]);
  return (
    <nav className="min-w-0">
      <div
        ref={rowRef}
        className="glass -mx-1 flex gap-1 overflow-x-auto rounded-[var(--radius-xl)] p-1.5 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:p-2"
        style={{ position: "sticky", top: "1rem" }}
      >
        <span ref={pillRef} aria-hidden className="segment-pill pointer-events-none left-0 top-0 rounded-[14px] opacity-0" style={{ position: "absolute" }} />
        {TABS.map((t) => {
          const on = t.id === tab;
          return (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              aria-current={on ? "page" : undefined}
              className={cn(
                "relative z-[1] flex shrink-0 items-center gap-3 rounded-[14px] px-3 py-2 text-left transition-colors duration-300 lg:py-2.5",
                on ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
              )}
            >
              <t.icon className={cn("relative size-[18px] shrink-0 transition-colors duration-200", on ? "text-accent" : "text-foreground-subtle")} />
              <span className="relative min-w-0">
                <span className="flex items-center gap-2 text-[14px] font-semibold">
                  {t.label}
                  {t.id === "canvas" && canvasState !== "none" && canvasState !== "ok" && <StatusDot state={canvasState} />}
                  {t.id === "whatsnew" && unseenUpdate && !on && <span className="size-2 rounded-full bg-accent" />}
                </span>
                <span className="hidden text-[12px] text-foreground-subtle lg:block">{t.id === "canvas" ? (canvasState === "ok" ? "Connected" : canvasState === "error" ? "Needs a fix" : canvasState === "off" ? "Not connected" : t.hint) : t.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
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
