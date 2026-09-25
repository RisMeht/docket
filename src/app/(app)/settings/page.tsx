"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, RefreshCw, Unplug, PlayCircle, CalendarDays, Mail, MailWarning } from "lucide-react";
import { ExternalCalendarsCard } from "@/components/settings/external-calendars-card";
import { WorkspacesCard } from "@/components/settings/workspaces-card";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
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
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [gcalDisconnecting, setGcalDisconnecting] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);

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

  async function toggleEmailNotifications(enabled: boolean) {
    await fetch("/api/user", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailNotificationsEnabled: enabled }),
    });
    await mutate();
    toast.success(enabled ? "Due-date emails turned on" : "Due-date emails turned off");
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

      <StaggerItem>
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Get a heads-up by email before something's due.</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-accent">
                <Mail className="size-4" />
              </div>
              <span>
                <span className="block text-[13px] font-medium text-foreground">Due-date reminders</span>
                <span className="block text-[12px] text-foreground-subtle">One email a day, only when something's due within 24 hours</span>
              </span>
            </span>
            <Switch
              checked={me?.user?.emailNotificationsEnabled ?? true}
              onCheckedChange={toggleEmailNotifications}
            />
          </label>
        </CardContent>
      </Card>
      </StaggerItem>

      <StaggerItem>
        <WorkspacesCard />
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
              <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} />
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
        <ExternalCalendarsCard />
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
