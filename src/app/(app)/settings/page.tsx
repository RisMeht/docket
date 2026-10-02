"use client";

import { PushSettings } from "@/components/push/push-controls";
import { AnimatePresence, motion } from "framer-motion";
import { Collapse } from "@/components/motion/presence";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, RefreshCw, Unplug, PlayCircle, CalendarDays, Mail, MailWarning, UserRound, BellRing, Layers, Link2, CalendarPlus } from "lucide-react";
import { ExternalCalendarsCard } from "@/components/settings/external-calendars-card";
import { WorkspacesCard } from "@/components/settings/workspaces-card";
import { CanvasSyncProgress } from "@/components/canvas/canvas-sync-progress";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useMe } from "@/lib/hooks";
import { relativeSyncLabel } from "@/lib/format";
import { COMMON_TIMEZONES } from "@/lib/timezones";
import { useTour } from "@/components/onboarding/tour-context";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";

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
    const connected = searchParams.get("gcal_connected");
    const error = searchParams.get("gcal_error");
    if (connected) {
      toast.success("Google Calendar connected");
      mutate();
      router.replace("/settings");
    } else if (error) {
      toast.error(error);
      router.replace("/settings");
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
    toast.success("Timezone updated — due dates will reflect it immediately");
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

  async function connectCanvas() {
    setConnecting(true);
    try {
      const res = await fetch("/api/canvas/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect");
      toast.success(`Connected as ${data.canvasName} — ${data.sync.assignmentsFound} assignments synced`);
      setBaseUrl("");
      setToken("");
      setJustConnected(true);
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
      const res = await fetch("/api/canvas/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Synced — ${data.assignmentsFound} assignments up to date`);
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

  return (
    <div className="mx-auto grid max-w-5xl gap-6 p-4 md:p-8 lg:grid-cols-[210px_minmax(0,1fr)]">
      <SettingsNav />
    <StaggerGroup className="flex min-w-0 flex-col gap-6">
      <StaggerItem id="settings-profile" className="scroll-mt-4">
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>Your name and timezone — timezone controls how due dates are classified.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label className="mb-1.5 block">Name</Label>
            <Input value={name || me?.user?.name || ""} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label className="mb-1.5 block">Email</Label>
            <Input value={me?.user?.email ?? ""} disabled />
            {me?.user && !me.user.emailVerified && !me.user.email.endsWith("@docket.local") && (
              <div className="mt-2 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-warning/25 bg-warning-soft/60 px-3 py-2">
                <span className="flex items-center gap-1.5 text-[12.5px] text-foreground">
                  <MailWarning className="size-3.5 shrink-0 text-warning" /> Email not verified yet
                </span>
                <Button size="sm" variant="secondary" onClick={resendVerification} disabled={resendingVerification}>
                  {resendingVerification ? "Sending…" : "Resend"}
                </Button>
              </div>
            )}
          </div>
          <div>
            <Label className="mb-1.5 block">Timezone</Label>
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
          </div>
        </CardContent>
        <CardFooter>
          <Button size="sm" onClick={saveProfile} disabled={savingProfile}>
            {savingProfile ? "Saving…" : "Save changes"}
          </Button>
        </CardFooter>
      </Card>
      </StaggerItem>

      <StaggerItem id="settings-notifications" className="scroll-mt-4">
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Notifications and emails so nothing sneaks up on you.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <PushSettings />
          <EmailSettings />
        </CardContent>
      </Card>
      </StaggerItem>

      <StaggerItem id="settings-workspaces" className="scroll-mt-4">
        <WorkspacesCard />
      </StaggerItem>

      <StaggerItem id="settings-canvas" className="scroll-mt-4">
      <Card>
        <CardHeader>
          <CardTitle>Canvas</CardTitle>
          <CardDescription>Connect your Canvas account to pull in courses and assignments automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          {me?.canvasConnection ? (
            <div className="flex flex-col gap-4">
              <motion.div
                initial={justConnected ? { opacity: 0, y: 10, scale: 0.97 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center gap-3 rounded-[var(--radius-md)] border border-success/20 bg-success-soft/40 p-3"
              >
                <motion.span
                  initial={justConnected ? { scale: 0.3, rotate: -30 } : false}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 15, delay: 0.1 }}
                  className="shrink-0"
                >
                  <CheckCircle2 className="size-5 text-success" />
                </motion.span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    Connected as {me.canvasConnection.canvasName}
                  </p>
                  <p className="truncate text-xs text-foreground-subtle">{me.canvasConnection.baseUrl}</p>
                </div>
              </motion.div>
              <p className="text-xs text-foreground-subtle">
                {relativeSyncLabel(me.canvasConnection.lastSyncedAt)}
                {me.canvasConnection.lastSyncStatus === "error" && me.canvasConnection.lastSyncError && (
                  <span className="text-danger"> — {me.canvasConnection.lastSyncError}</span>
                )}
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={sync} disabled={syncing}>
                  <RefreshCw className={syncing ? "animate-spin" : ""} /> {syncing ? "Syncing…" : "Sync now"}
                </Button>
                <Button size="sm" variant="outline" className="text-danger" onClick={disconnect} disabled={disconnecting}>
                  <Unplug /> Disconnect
                </Button>
              </div>
            </div>
          ) : (
            connecting ? (
              <CanvasSyncProgress />
            ) : (
              <div className="flex flex-col gap-4">
                <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} />
                <Button onClick={connectCanvas} disabled={!baseUrl || !token}>
                  Connect Canvas
                </Button>
              </div>
            )
          )}
        </CardContent>
      </Card>
      </StaggerItem>

      <StaggerItem id="settings-google" className="scroll-mt-4">
      <Card>
        <CardHeader>
          <CardTitle>Google Calendar</CardTitle>
          <CardDescription>Connect your Google Calendar to see your schedule alongside your assignments.</CardDescription>
        </CardHeader>
        <CardContent>
          {me?.googleCalendarConnection ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-success/20 bg-success-soft/40 p-3">
                <CheckCircle2 className="size-5 shrink-0 text-success" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">Connected</p>
                  <p className="truncate text-xs text-foreground-subtle">{me.googleCalendarConnection.googleEmail}</p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="self-start text-danger"
                onClick={disconnectGoogleCalendar}
                disabled={gcalDisconnecting}
              >
                <Unplug /> Disconnect
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-[13px] text-foreground-muted">
                Read-only access to your primary calendar — Docket never creates, edits, or deletes events.
              </p>
              <Button asChild className="self-start">
                <a href="/api/google-calendar/connect">
                  <CalendarDays /> Connect Google Calendar
                </a>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      </StaggerItem>

      <StaggerItem id="settings-calendars" className="scroll-mt-4">
        <ExternalCalendarsCard />
      </StaggerItem>

      <StaggerItem id="settings-tour" className="scroll-mt-4">
      <Card>
        <CardHeader>
          <CardTitle>Tour</CardTitle>
          <CardDescription>Walk through the sync button and every section of the sidebar again.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button size="sm" variant="secondary" onClick={startTour}>
            <PlayCircle /> Replay tutorial
          </Button>
        </CardFooter>
      </Card>
      </StaggerItem>
    </StaggerGroup>
    </div>
  );
}

const SECTIONS = [
  { id: "profile", label: "Profile", icon: UserRound },
  { id: "notifications", label: "Notifications", icon: BellRing },
  { id: "workspaces", label: "Workspaces", icon: Layers },
  { id: "canvas", label: "Canvas", icon: Link2 },
  { id: "google", label: "Google Calendar", icon: CalendarDays },
  { id: "calendars", label: "Other calendars", icon: CalendarPlus },
  { id: "tour", label: "Tour", icon: PlayCircle },
];

/** Sticky glass menu that glides to each settings section. */
function SettingsNav() {
  const [active, setActive] = useState("profile");
  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  // While a click-scroll is in flight, the tracker shouldn't fight it.
  const locked = useRef(false);

  // Track by scroll position: the section whose top has passed a line near
  // the top of the view wins, and hitting the bottom always selects the
  // last section (short final sections can never reach the top).
  useEffect(() => {
    const scroller = document.querySelector("main");
    if (!scroller) return;
    const update = () => {
      if (locked.current) return;
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 8;
      if (atBottom) return setActive(SECTIONS[SECTIONS.length - 1].id);
      const line = scroller.getBoundingClientRect().top + 140;
      let current = SECTIONS[0].id;
      for (const sct of SECTIONS) {
        const el = document.getElementById(`settings-${sct.id}`);
        if (el && el.getBoundingClientRect().top <= line) current = sct.id;
      }
      setActive(current);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, []);

  // One pill that glides between items (compositor transform only).
  useLayoutEffect(() => {
    const list = listRef.current;
    const pill = pillRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-section="${active}"]`);
    if (!list || !pill || !el) return;
    pill.style.transition = placed.current ? "transform 420ms cubic-bezier(0.32,0.72,0,1), height 420ms cubic-bezier(0.32,0.72,0,1)" : "none";
    pill.style.transform = `translateY(${el.offsetTop}px)`;
    pill.style.height = `${el.offsetHeight}px`;
    pill.style.opacity = "1";
    placed.current = true;
  }, [active]);

  function go(id: string) {
    setActive(id);
    // Hold the highlight on the clicked item until the smooth scroll has
    // actually finished — releasing early made it flick back and forth.
    locked.current = true;
    const scroller = document.querySelector("main");
    let done = false;
    const release = () => {
      if (done) return;
      done = true;
      locked.current = false;
      scroller?.removeEventListener("scrollend", release);
    };
    scroller?.addEventListener("scrollend", release);
    setTimeout(release, 1600);
    document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <nav className="hidden lg:block">
      {/* Inline: the glass material's own position rule would beat the
          sticky utility, letting the menu scroll away. */}
      <div ref={listRef} className="glass top-4 flex flex-col gap-0.5 rounded-[var(--radius-xl)] p-2" style={{ position: "sticky" }}>
        <span ref={pillRef} aria-hidden className="segment-pill pointer-events-none left-2 right-2 top-0 rounded-[10px] opacity-0" style={{ position: "absolute" }} />
        {SECTIONS.map((sct) => (
          <button
            key={sct.id}
            data-section={sct.id}
            onClick={() => go(sct.id)}
            className={cn(
              "relative z-[1] flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13.5px] font-medium transition-colors duration-300",
              active === sct.id ? "text-foreground" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
            )}
          >
            <sct.icon className={cn("size-4 shrink-0 transition-colors duration-300", active === sct.id && "text-accent")} />
            {sct.label}
          </button>
        ))}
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
  const rows: { key: "emailNotificationsEnabled" | "weeklySummaryEnabled"; title: string; desc: string; kind: "day_ahead" | "weekly" }[] = [
    { key: "emailNotificationsEnabled", title: "Daily day-ahead email", desc: "Each morning: what's due today, tomorrow, this week, and anything missing", kind: "day_ahead" },
    { key: "weeklySummaryEnabled", title: "Weekly summary", desc: "Sunday mornings: what you finished, what's missing, and the week ahead", kind: "weekly" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Label className="mb-1.5 block">Send emails to</Label>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            patch({ notificationEmail: current.trim() }, current.trim() ? "Email address saved" : "Email address cleared");
          }}
        >
          <Input type="email" placeholder="you@school.edu" value={current} onChange={(e) => setAddress(e.target.value)} />
          <Button type="submit" variant="secondary" disabled={address === null}>
            Save
          </Button>
        </form>
        {synthetic && !user.notificationEmail && (
          <p className="mt-1.5 text-[12px] text-warning">You signed in with Canvas, so add an address here to get emails.</p>
        )}
      </div>
      {rows.map((r) => (
        <div key={r.key} className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border p-3">
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-accent">
              <Mail className="size-4" />
            </div>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-foreground">{r.title}</span>
              <span className="block text-[12px] text-foreground-subtle">{r.desc}</span>
            </span>
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => sendNow(r.kind)} disabled={sending !== null}>
              {sending === r.kind ? "Sending…" : "Email me now"}
            </Button>
            <Switch checked={user[r.key] ?? true} onCheckedChange={(v) => patch({ [r.key]: v }, v ? `${r.title} on` : `${r.title} off`)} />
          </div>
        </div>
      ))}
      <p className="rounded-[var(--radius-md)] bg-overlay-hover px-3 py-2.5 text-[12.5px] leading-relaxed text-foreground-muted">
        <b className="text-foreground">Not seeing Docket emails?</b> Check Spam or Trash, open one and click <b className="text-foreground">Not spam</b>, then add{" "}
        <b className="text-foreground">hello@docketplanner.me</b> to your contacts. School accounts sometimes filter outside email; your personal email always works.
      </p>
    </div>
  );
}
