"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Copy, RefreshCw } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { fetcher } from "@/lib/types";

/** A private link that puts Docket's due dates into Apple, Google or
 * Outlook Calendar. Replace it to cut off the old link. */
export function CalendarFeedPanel() {
  const { data, mutate } = useSWR<{ url: string | null }>("/api/user/calendar-feed", fetcher, { revalidateOnFocus: false });
  const [busy, setBusy] = useState(false);
  const url = data?.url ?? null;

  async function change(method: "POST" | "DELETE") {
    if (method === "POST" && url && !window.confirm("Replace the link? Calendars using the old one will stop updating.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/user/calendar-feed", { method });
      if (!res.ok) throw new Error();
      await mutate(await res.json(), { revalidate: false });
    } catch {
      toast.error("Couldn't change that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <div className="h-20 animate-pulse rounded-[14px] bg-overlay-hover" />;
  if (!url) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[13px] leading-relaxed text-foreground-muted">Get your assignments, tasks and class events in the calendar app you already use. It updates by itself.</p>
        <div>
          <Button size="sm" onClick={() => void change("POST")} disabled={busy}>
            Make my calendar link
          </Button>
        </div>
      </div>
    );
  }
  const webcal = url.replace(/^https?:/, "webcal:");
  return (
    <div className="flex flex-col gap-3">
      <div className="glass-field flex items-center gap-2 rounded-[12px] py-1.5 pl-3 pr-1.5">
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 bg-transparent text-[12.5px] text-foreground-muted outline-none" aria-label="Calendar link" />
        <button
          onClick={() => {
            void navigator.clipboard.writeText(url).then(() => toast.success("Link copied"));
          }}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-3 text-[12.5px] font-semibold text-accent"
        >
          <Copy className="size-3.5" /> Copy
        </button>
      </div>
      <p className="text-[12.5px] leading-relaxed text-foreground-subtle">Anyone with this link can see your due dates, so keep it to yourself. Apple Calendar: tap Open. Google Calendar: Other calendars, From URL, paste the link.</p>
      <div className="flex flex-wrap gap-2">
        <a href={webcal} className="glass-tint inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-accent-foreground">
          Open in my calendar
        </a>
        <Button size="sm" variant="secondary" onClick={() => void change("POST")} disabled={busy}>
          <RefreshCw /> Replace link
        </Button>
        <Button size="sm" variant="ghost" className="text-danger" onClick={() => void change("DELETE")} disabled={busy}>
          Turn off
        </Button>
      </div>
    </div>
  );
}
