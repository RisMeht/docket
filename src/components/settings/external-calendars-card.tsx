"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Link2, Trash2, Plus } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIcsCalendars, type IcsCalendarConnectionDTO } from "@/lib/hooks";
import { relativeSyncLabel } from "@/lib/format";

const PROVIDER_LABEL: Record<IcsCalendarConnectionDTO["provider"], string> = {
  google: "Google Calendar",
  outlook: "Outlook Calendar",
  apple: "Apple Calendar",
  other: "Calendar",
};

const PROVIDER_HELP: Record<IcsCalendarConnectionDTO["provider"], string> = {
  google: "In Google Calendar: Settings → Settings for my calendars → pick the calendar → Integrate calendar → copy the \"Secret address in iCal format.\"",
  outlook: "In Outlook: Calendar → Settings → Shared calendars → Publish a calendar → copy the ICS link.",
  apple: "In Apple Calendar (iCloud): Calendar → Share Calendar → Public Calendar → copy the link (swap webcal:// for https:// — Docket handles that automatically).",
  other: "Paste the calendar's public/published .ics link.",
};

export function ExternalCalendarsCard() {
  const { connections, mutate } = useIcsCalendars();
  const [adding, setAdding] = useState(false);
  const [provider, setProvider] = useState<IcsCalendarConnectionDTO["provider"]>("google");
  const [label, setLabel] = useState("");
  const [icsUrl, setIcsUrl] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setConnecting(true);
    try {
      const res = await fetch("/api/ics-calendars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, label: label.trim() || PROVIDER_LABEL[provider], icsUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect that calendar");
      await mutate();
      setIcsUrl("");
      setLabel("");
      setAdding(false);
      toast.success(`${PROVIDER_LABEL[provider]} connected`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't connect that calendar");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect(id: string) {
    setRemovingId(id);
    try {
      await fetch(`/api/ics-calendars/${id}`, { method: "DELETE" });
      await mutate();
      toast.success("Calendar disconnected");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>External Calendars</CardTitle>
        <CardDescription>
          Connect Google, Outlook, Apple, or any other calendar to see your schedule alongside your assignments — no
          sign-in required, just a published calendar link. Read-only, updates every few minutes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3">
          {connections.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-success/20 bg-success-soft/40 p-3">
              <CheckCircle2 className="size-5 shrink-0 text-success" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{c.label}</p>
                <p className="truncate text-xs text-foreground-subtle">
                  {c.lastSyncError ? `Last sync failed: ${c.lastSyncError}` : relativeSyncLabel(c.lastSyncedAt)}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="shrink-0 text-danger"
                onClick={() => disconnect(c.id)}
                disabled={removingId === c.id}
                aria-label="Disconnect"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}

          {adding ? (
            <form onSubmit={connect} className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-border p-3">
              <div>
                <Label className="mb-1.5 block">Provider</Label>
                <Select value={provider} onValueChange={(v) => setProvider(v as IcsCalendarConnectionDTO["provider"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="google">Google Calendar</SelectItem>
                    <SelectItem value="outlook">Outlook Calendar</SelectItem>
                    <SelectItem value="apple">Apple Calendar</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-[12.5px] text-foreground-muted">{PROVIDER_HELP[provider]}</p>
              <div>
                <Label className="mb-1.5 block">Label (optional)</Label>
                <Input placeholder={PROVIDER_LABEL[provider]} value={label} onChange={(e) => setLabel(e.target.value)} />
              </div>
              <div>
                <Label className="mb-1.5 block">Calendar link</Label>
                <Input
                  placeholder="https://…/calendar.ics"
                  value={icsUrl}
                  onChange={(e) => setIcsUrl(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={connecting || !icsUrl.trim()}>
                  <Link2 /> {connecting ? "Connecting…" : "Connect"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="secondary" className="self-start" onClick={() => setAdding(true)}>
              <Plus /> Add a calendar
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
