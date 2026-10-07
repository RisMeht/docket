"use client";

import { useState } from "react";
import useSWR from "swr";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { fetcher } from "@/lib/types";
import type { HiddenEvent } from "@/lib/hidden-events";

const KEY = "/api/calendar/hidden";

/** Events the student removed from their Docket calendar, with hide/show
 * that update the calendar instantly (optimistic) and offer Undo. */
export function useHiddenEvents() {
  const { data, mutate } = useSWR<{ hidden: HiddenEvent[] }>(KEY, fetcher);
  const hidden = data?.hidden ?? [];

  async function call(method: "POST" | "DELETE", body: object) {
    const res = await fetch(KEY, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error("Couldn't save that");
    return (await res.json()) as { hidden: HiddenEvent[] };
  }

  async function show(key: string, quiet = false) {
    try {
      await mutate(call("DELETE", { key }), {
        optimisticData: (cur) => ({ hidden: (cur?.hidden ?? []).filter((e) => e.key !== key) }),
        rollbackOnError: true,
        revalidate: false,
      });
      if (!quiet) toast.success("Back on your calendar");
    } catch {
      toast.error("Couldn't bring that back");
    }
  }

  async function hide(entry: { key: string; title: string; source: string }, all = false) {
    try {
      await mutate(call("POST", entry), {
        optimisticData: (cur) => ({ hidden: [{ ...entry, at: new Date().toISOString() }, ...(cur?.hidden ?? []).filter((e) => e.key !== entry.key)] }),
        rollbackOnError: true,
        revalidate: false,
      });
      toast(all ? `Every “${entry.title}” removed from your Docket calendar` : "Removed from your Docket calendar", {
        description: "It's still in the original calendar.",
        action: { label: "Undo", onClick: () => void show(entry.key, true) },
      });
    } catch {
      toast.error("Couldn't remove that");
    }
  }

  return { hidden, keys: new Set(hidden.map((e) => e.key)), hide, show };
}

/** "3 removed · Show": the list of removed events, each with Show again. */
export function HiddenEventsButton({ className }: { className?: string }) {
  const { hidden, show } = useHiddenEvents();
  const [open, setOpen] = useState(false);
  if (!hidden.length) return null;
  return (
    <>
      <button onClick={() => setOpen(true)} className={cn("text-[12px] font-medium text-foreground-subtle transition-colors hover:text-foreground", className)}>
        {hidden.length} removed from Docket · <span className="font-semibold text-accent">Show</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Removed events</DialogTitle>
            <DialogDescription>These are still in Google, Canvas or your linked calendar. Docket just doesn&apos;t show them.</DialogDescription>
          </DialogHeader>
          <ul className="-mx-1 flex max-h-[50vh] flex-col gap-1 overflow-y-auto">
            {hidden.map((e) => (
              <li key={e.key} className="flex items-center gap-3 rounded-[12px] px-2 py-2 hover:bg-overlay-hover">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold text-foreground">
                    {e.key.startsWith("t:") ? `Every “${e.title}”` : e.title}
                  </span>
                  <span className="block truncate text-[12px] text-foreground-subtle">{e.source}</span>
                </span>
                <button onClick={() => void show(e.key)} className="shrink-0 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground">
                  Show again
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
