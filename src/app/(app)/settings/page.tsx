"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, RefreshCw, Unplug, ShieldCheck, PlayCircle, CalendarDays, Link2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [gcalDisconnecting, setGcalDisconnecting] = useState(false);
  const [icsUrl, setIcsUrl] = useState("");
  const [outlookConnecting, setOutlookConnecting] = useState(false);
  const [outlookDisconnecting, setOutlookDisconnecting] = useState(false);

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

  async function connectOutlookCalendar(e: React.FormEvent) {
    e.preventDefault();
    setOutlookConnecting(true);
    try {
      const res = await fetch("/api/outlook-calendar/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ icsUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect that calendar");
      await mutate();
      setIcsUrl("");
      toast.success("Outlook Calendar connected");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't connect that calendar");
    } finally {
      setOutlookConnecting(false);
    }
  }

  async function disconnectOutlookCalendar() {
    setOutlookDisconnecting(true);
    try {
      await fetch("/api/outlook-calendar/disconnect", { method: "POST" });
      await mutate();
      toast.success("Outlook Calendar disconnected");
    } finally {
      setOutlookDisconnecting(false);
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
    <StaggerGroup className="mx-auto flex max-w-2xl flex-col gap-6 p-4 md:p-8">
      <StaggerItem>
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

      <StaggerItem>
      <Card>
        <CardHeader>
          <CardTitle>Canvas</CardTitle>
          <CardDescription>Connect your Canvas account to pull in courses and assignments automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          {me?.canvasConnection ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-success/20 bg-success-soft/40 p-3">
                <CheckCircle2 className="size-5 shrink-0 text-success" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    Connected as {me.canvasConnection.canvasName}
                  </p>
                  <p className="truncate text-xs text-foreground-subtle">{me.canvasConnection.baseUrl}</p>
                </div>
              </div>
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
            <div className="flex flex-col gap-4">
              <div>
                <Label className="mb-1.5 block">Canvas URL</Label>
                <Input
                  placeholder="yourschool.instructure.com"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                />
              </div>
              <div>
                <Label className="mb-1.5 block">Access token</Label>
                <Input
                  type="password"
                  placeholder="Paste your Canvas API token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
                <p className="mt-1.5 flex items-start gap-1.5 text-[11px] text-foreground-subtle">
                  <ShieldCheck className="mt-0.5 size-3 shrink-0" />
                  Encrypted at rest, never shown again after saving, and never sent to the browser.
                </p>
              </div>
              <details className="text-[12px] text-foreground-subtle">
                <summary className="cursor-pointer text-foreground-muted">Where do I find my access token?</summary>
                <p className="mt-2 leading-relaxed">
                  In Canvas, go to <strong>Account → Settings</strong>, scroll to <strong>Approved Integrations</strong>,
                  and click <strong>+ New Access Token</strong>. Paste the generated token here.
                </p>
              </details>
              <Button onClick={connectCanvas} disabled={!baseUrl || !token || connecting}>
                {connecting ? "Connecting…" : "Connect Canvas"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      </StaggerItem>

      <StaggerItem>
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

      <StaggerItem>
      <Card>
        <CardHeader>
          <CardTitle>Outlook Calendar</CardTitle>
          <CardDescription>Paste a published calendar link to see your Outlook schedule alongside your assignments.</CardDescription>
        </CardHeader>
        <CardContent>
          {me?.outlookCalendarConnection ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-success/20 bg-success-soft/40 p-3">
                <CheckCircle2 className="size-5 shrink-0 text-success" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">Connected</p>
                  <p className="truncate text-xs text-foreground-subtle">
                    {me.outlookCalendarConnection.lastSyncError
                      ? `Last sync failed: ${me.outlookCalendarConnection.lastSyncError}`
                      : relativeSyncLabel(me.outlookCalendarConnection.lastSyncedAt)}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="self-start text-danger"
                onClick={disconnectOutlookCalendar}
                disabled={outlookDisconnecting}
              >
                <Unplug /> Disconnect
              </Button>
            </div>
          ) : (
            <form onSubmit={connectOutlookCalendar} className="flex flex-col gap-3">
              <p className="text-[13px] text-foreground-muted">
                In Outlook: Calendar → Settings → Shared calendars → Publish a calendar → copy the ICS link. Read-only —
                Docket only reads it, never edits your calendar.
              </p>
              <Input
                placeholder="https://outlook.office365.com/owa/calendar/.../calendar.ics"
                value={icsUrl}
                onChange={(e) => setIcsUrl(e.target.value)}
                required
              />
              <Button type="submit" className="self-start" disabled={outlookConnecting || !icsUrl.trim()}>
                <Link2 /> {outlookConnecting ? "Connecting…" : "Connect Outlook Calendar"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
      </StaggerItem>

      <StaggerItem>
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
  );
}

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsForm />
    </Suspense>
  );
}
