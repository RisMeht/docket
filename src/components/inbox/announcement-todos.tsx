"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { mutate as globalMutate } from "swr";
import { Check, ListPlus, Plus } from "@/components/icons";
import { findTodos } from "@/lib/announcement-todos";
import { useTasks } from "@/lib/hooks";
import { cn } from "@/lib/utils";

/** "Docket spotted to-dos" under an announcement: each is one tap to add. */
export function AnnouncementTodos({ html, postedAt, courseId }: { html: string | null; postedAt: string | null; courseId: string | null }) {
  const { tasks } = useTasks();
  const [now] = useState(() => new Date());
  const todos = useMemo(() => findTodos(html, postedAt ? new Date(postedAt) : now, now), [html, postedAt, now]);
  const [busy, setBusy] = useState<string | null>(null);
  const have = useMemo(() => new Set(tasks.map((t) => t.title.toLowerCase())), [tasks]);
  if (!todos.length) return null;

  async function add(title: string, due: Date, key: string) {
    setBusy(key);
    try {
      const res = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, dueAt: due.toISOString(), courseId }) });
      if (!res.ok) throw new Error();
      await globalMutate("/api/tasks");
      toast.success("Added to your tasks", { description: title });
    } catch {
      toast.error("Couldn't add that. Try again.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="glass-control mb-4 rounded-[18px] p-3">
      <p className="flex items-center gap-2 px-1 text-[13px] font-semibold text-foreground">
        <ListPlus className="size-4 text-accent" /> Docket spotted {todos.length === 1 ? "a to-do" : `${todos.length} to-dos`} in this
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {todos.map((t) => {
          const added = have.has(t.title.toLowerCase());
          return (
            <li key={t.key} className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-foreground">{t.title}</span>
                <span className="block text-[12px] text-foreground-muted">{DateTime.fromJSDate(t.due).toFormat("cccc, LLL d")}</span>
              </span>
              <button type="button" disabled={added || busy === t.key} onClick={() => void add(t.title, t.due, t.key)} className={cn("flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold", added ? "text-success" : "glass-tint text-accent-foreground")}>
                {added ? <><Check className="size-3.5" weight="bold" /> Added</> : <><Plus className="size-3.5" /> Add</>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
