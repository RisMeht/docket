"use client";

import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { AnimatePresence, motion } from "framer-motion";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ListChecks, Loader2, RefreshCw, Unplug } from "@/components/icons";
import { fetcher } from "@/lib/types";
import type { GoogleTasksStatus } from "@/lib/google-tasks";
import { SPRING } from "@/lib/motion";
import { GTASKS_FLAG } from "@/components/settings/google-tasks-warmup";

const KEY = "/api/google-tasks";
const SWAP = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: SPRING.default };

/** Settings > Calendars: bring Google Tasks into Docket. Each Google list
 * becomes a Docket list (all on); finishing one in Google finishes it here. */
export function GoogleTasksPanel() {
  const { data, mutate } = useSWR<GoogleTasksStatus>(KEY, fetcher, {
    // Remember on this browser whether to sync quietly on each visit.
    onSuccess: (d) => {
      try {
        if (d.connected) localStorage.setItem(GTASKS_FLAG, "1");
        else localStorage.removeItem(GTASKS_FLAG);
      } catch { /* Private mode: Settings still syncs. */ }
    },
  });
  const { mutate: globalMutate } = useSWRConfig();
  const [syncing, setSyncing] = useState(false);
  const [leaving, setLeaving] = useState<false | "ask" | "busy">(false);

  async function syncNow() {
    setSyncing(true);
    try {
      const res = await fetch("/api/google-tasks/sync", { method: "POST" });
      if (!res.ok) throw new Error();
      const r = (await res.json()) as { changed: number };
      await Promise.all([mutate(), globalMutate("/api/tasks"), globalMutate("/api/lists")]);
      toast.success(r.changed ? `${r.changed} task${r.changed === 1 ? "" : "s"} updated from Google` : "Up to date with Google Tasks");
    } catch {
      await mutate();
      toast.error("Couldn't reach Google Tasks. Try again in a bit.");
    } finally {
      setSyncing(false);
    }
  }

  async function toggle(listId: string, on: boolean) {
    const next = data?.lists?.map((l) => (l.id === listId ? { ...l, on } : l));
    await mutate(
      async () => {
        const res = await fetch(KEY, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listId, on }) });
        return (await res.json()) as GoogleTasksStatus;
      },
      { optimisticData: data ? { ...data, lists: next } : data, rollbackOnError: true }
    );
    // Turning a list on brings its tasks in now rather than on the next visit.
    if (on) void syncNow();
  }

  async function disconnect(removeTasks: boolean) {
    setLeaving("busy");
    try {
      await fetch(`${KEY}${removeTasks ? "?remove=1" : ""}`, { method: "DELETE" });
      await Promise.all([mutate(), globalMutate("/api/tasks")]);
      toast.success(removeTasks ? "Google Tasks disconnected and its tasks removed" : "Google Tasks disconnected. Your tasks stay in Docket.");
    } finally {
      setLeaving(false);
    }
  }

  if (!data) return <div className="h-11" aria-hidden />;

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {data.connected ? (
        <motion.div key="on" {...SWAP} className="flex flex-col gap-3">
          <div className="glass-control flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3.5">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-foreground">{data.email}</p>
              <p className="text-[12px] text-foreground-subtle">
                {data.error ? <span className="text-danger">{data.error}</span> : data.lastSyncAt ? `Synced ${DateTime.fromISO(data.lastSyncAt).toRelative()}` : "Not synced yet"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => void syncNow()} disabled={syncing}>
                {syncing ? <Loader2 className="animate-spin" /> : <RefreshCw />} Sync now
              </Button>
              {data.error && (
                <Button size="sm" asChild>
                  <a href="/api/google-tasks/connect">Connect again</a>
                </Button>
              )}
            </div>
          </div>

          {!!data.lists?.length && (
            <div className="divide-y divide-border">
              {data.lists.map((l) => (
                <label key={l.id} className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">{l.title}</span>
                  <Switch checked={l.on} aria-label={`Sync ${l.title}`} onCheckedChange={(v) => void toggle(l.id, v)} />
                </label>
              ))}
            </div>
          )}
          <p className="text-[12px] leading-relaxed text-foreground-subtle">
            Each list shows up in Docket as its own list. Docket only reads from Google: finishing a task in Google finishes it here, never the other way.
          </p>

          <AnimatePresence mode="wait" initial={false}>
            {leaving ? (
              <motion.div key="ask" {...SWAP} className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="text-foreground">Keep the tasks that came from Google?</span>
                <Button size="sm" variant="ghost" disabled={leaving === "busy"} onClick={() => void disconnect(false)}>Keep them</Button>
                <Button size="sm" variant="ghost" className="text-danger" disabled={leaving === "busy"} onClick={() => void disconnect(true)}>Remove them</Button>
                <Button size="sm" variant="ghost" disabled={leaving === "busy"} onClick={() => setLeaving(false)}>Cancel</Button>
              </motion.div>
            ) : (
              <motion.div key="btn" {...SWAP}>
                <Button size="sm" variant="ghost" className="text-danger" onClick={() => setLeaving("ask")}>
                  <Unplug /> Disconnect
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      ) : (
        <motion.div key="off" {...SWAP} className="flex flex-col gap-3">
          <Button asChild className="self-start">
            <a href="/api/google-tasks/connect">
              <ListChecks /> Connect Google Tasks
            </a>
          </Button>
          <p className="text-[13px] leading-relaxed text-foreground-muted">
            Each list comes in as its own Docket list. A school account that says “Access blocked” needs a personal Google account instead.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
