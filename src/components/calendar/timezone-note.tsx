"use client";

import { useState, useSyncExternalStore } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate } from "swr";
import { Clock } from "@/components/icons";
import { deviceZone, sameClock } from "@/lib/calendar-dates";
import { useBootEnv, useBootRaw } from "@/components/boot-provider";

const KEY = "docket-tz-note-dismissed";
const noop = () => () => {};

/** "Pacific Standard Time" for a zone, or its name if the browser can't say. */
function zoneLabel(zone: string) {
  const name = DateTime.now().setZone(zone).toFormat("ZZZZZ");
  return name && !/^[+-]?\d/.test(name) ? name : zone.replace(/_/g, " ");
}

/**
 * Every time in Docket (the calendar, due dates, what counts as today)
 * follows the account's time zone. When this device is set to a different
 * one, say so once, with a one-tap fix, instead of letting every event
 * look a few hours off.
 */
export function TimezoneNote({ accountZone }: { accountZone: string | null }) {
  // The server renders with this device's zone and the dismissal as last
  // seen (lib/boot.ts), so the note is there from the first paint or not at all.
  const boot = useBootEnv().tz;
  const bootDismissed = useBootRaw(KEY);
  const device = useSyncExternalStore(noop, deviceZone, () => boot);
  const dismissedFor = useSyncExternalStore(
    noop,
    () => {
      try {
        return localStorage.getItem(KEY);
      } catch {
        return null;
      }
    },
    () => bootDismissed
  );
  const [hidden, setHidden] = useState(false);
  const [saving, setSaving] = useState(false);
  if (!accountZone || !device || hidden || sameClock(accountZone, device) || dismissedFor === `${accountZone}|${device}`) return null;

  async function switchZone() {
    setSaving(true);
    try {
      const res = await fetch("/api/user", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ timezone: device }) });
      if (!res.ok) throw new Error();
      setHidden(true);
      toast.success(`Times now follow ${zoneLabel(device!)}`);
      await mutate(() => true);
    } catch {
      toast.error("Couldn't change your time zone. Try again in Settings, Account.");
    } finally {
      setSaving(false);
    }
  }
  function keep() {
    try {
      localStorage.setItem(KEY, `${accountZone}|${device}`);
    } catch {
      // storage blocked: hidden until the page reloads
    }
    setHidden(true);
  }

  return (
    <div role="status" className="glass mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-lg)] px-4 py-3">
      <Clock className="size-[18px] shrink-0 text-accent" />
      <p className="min-w-0 flex-1 basis-[15rem] text-[13px] leading-snug text-foreground">
        <span className="font-semibold">Times follow {zoneLabel(accountZone)}.</span>{" "}
        <span className="text-foreground-muted">This device is on {zoneLabel(device)}, so events may look a few hours off.</span>
      </p>
      <div className="flex shrink-0 items-center gap-2 max-sm:ml-auto max-sm:[&>button]:h-10">
        <button type="button" onClick={keep} className="glass-control h-8 rounded-full px-3 text-[13px] font-semibold text-foreground-muted hover:text-foreground">
          Keep
        </button>
        <button type="button" disabled={saving} onClick={() => void switchZone()} className="glass-tint h-8 rounded-full px-3.5 text-[13px] font-semibold text-accent-foreground disabled:opacity-60">
          Use {zoneLabel(device)}
        </button>
      </div>
    </div>
  );
}
