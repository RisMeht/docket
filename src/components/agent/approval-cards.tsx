"use client";

import { useState } from "react";
import { mutate as globalMutate } from "swr";
import { toast } from "sonner";
import { Check, Loader2, ShieldCheck, X } from "@/components/icons";
import { useApplyAgentActions, type ClientAction } from "@/lib/agent-actions";
import { cn } from "@/lib/utils";

export type PendingAction = { id: string; tool: string; args: Record<string, unknown>; seal: string; title: string; detail?: string };
type Status = "waiting" | "running" | "done" | "skipped" | "failed";

/**
 * What the assistant wants to do, waiting for the student's OK. Nothing
 * changes until they tap it; the server checks the action's seal first.
 */
export function ApprovalCards({ items }: { items: PendingAction[] }) {
  const apply = useApplyAgentActions();
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [said, setSaid] = useState<Record<string, string>>({});
  const waiting = items.filter((i) => (status[i.id] ?? "waiting") === "waiting");

  async function approve(a: PendingAction) {
    setStatus((s) => ({ ...s, [a.id]: "running" }));
    try {
      const res = await fetch("/api/ai/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: { tool: a.tool, args: a.args, seal: a.seal } }) });
      const out = (await res.json().catch(() => ({}))) as { summary?: string; clientActions?: ClientAction[]; error?: string };
      if (!res.ok) throw new Error(out.error ?? "That didn't work");
      setStatus((s) => ({ ...s, [a.id]: "done" }));
      setSaid((s) => ({ ...s, [a.id]: out.summary ?? "Done" }));
      // Whatever it touched shows the change right away.
      for (const k of ["/api/assignments", "/api/tasks", "/api/notes", "/api/auth/me", "/api/events", "/api/lists", "/api/courses", "/api/rewards", "/api/plan", "/api/user/goals", "/api/flashcards"]) void globalMutate(k);
      apply(out.clientActions ?? []);
    } catch (e) {
      setStatus((s) => ({ ...s, [a.id]: "failed" }));
      toast.error(e instanceof Error ? e.message : "That didn't work");
    }
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      {items.map((a) => {
        const st = status[a.id] ?? "waiting";
        return (
          <div key={a.id} className={cn("glass-control rounded-[18px] p-3 transition-opacity", st === "skipped" && "opacity-55")}>
            <div className="flex items-start gap-2.5">
              <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-full", st === "done" ? "bg-success-soft text-success" : "bg-accent-soft text-accent")}>
                {st === "done" ? <Check className="size-4" weight="bold" /> : st === "running" ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold leading-snug text-foreground">{st === "done" ? said[a.id] : a.title}</p>
                {a.detail && st !== "done" && <p className="mt-0.5 text-[13px] leading-snug text-foreground-muted [overflow-wrap:anywhere]">{a.detail}</p>}
                {st === "skipped" && <p className="mt-0.5 text-[12px] text-foreground-subtle">Skipped</p>}
              </div>
            </div>
            {(st === "waiting" || st === "failed") && (
              <div className="mt-2.5 flex gap-2">
                <button type="button" onClick={() => void approve(a)} className="glass-tint flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-accent-foreground">
                  <Check className="size-4" weight="bold" /> {st === "failed" ? "Try again" : "OK"}
                </button>
                <button type="button" onClick={() => setStatus((s) => ({ ...s, [a.id]: "skipped" }))} className="flex h-9 items-center gap-1 rounded-full px-3.5 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
                  <X className="size-4" /> Not now
                </button>
              </div>
            )}
          </div>
        );
      })}
      {waiting.length > 1 && (
        <button type="button" onClick={() => { for (const a of waiting) void approve(a); }} className="self-start rounded-full px-3 py-1.5 text-[13px] font-semibold text-accent hover:bg-accent-soft">
          OK to all {waiting.length}
        </button>
      )}
    </div>
  );
}
