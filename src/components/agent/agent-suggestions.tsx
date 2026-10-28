"use client";

import { useState } from "react";
import { mutate as globalMutate } from "swr";
import { ArrowRight, Check, Plus } from "@/components/icons";
import { useApplyAgentActions, type ClientAction } from "@/lib/agent-actions";
import { openAssignment } from "@/lib/open-item";
import { cn } from "@/lib/utils";

/** A button the assistant offered under its reply (validated on the
 * server by offer_actions). Nothing happens until the student taps it. */
export type AgentSuggestion =
  | { label: string; kind: "open"; action: ClientAction }
  | { label: string; kind: "task"; title: string; dueAt: string | null };

type State = "idle" | "pending" | "done" | "error";

export function AgentSuggestions({ items, onOpened }: { items: AgentSuggestion[]; onOpened?: () => void }) {
  const applyActions = useApplyAgentActions();
  const [state, setState] = useState<Record<number, State>>({});
  if (!items.length) return null;

  async function run(item: AgentSuggestion, index: number) {
    // One tap only: a pending or finished button can't run twice.
    if (state[index] === "pending" || state[index] === "done") return;
    if (item.kind === "open") {
      const { action } = item;
      if (action.type === "navigate" && action.path.startsWith("?assignment=")) openAssignment(action.path.slice("?assignment=".length));
      else applyActions([action]);
      onOpened?.();
      return;
    }
    setState(s => ({ ...s, [index]: "pending" }));
    try {
      const res = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: item.title, dueAt: item.dueAt }) });
      if (!res.ok) throw new Error();
      void globalMutate("/api/tasks");
      setState(s => ({ ...s, [index]: "done" }));
    } catch {
      setState(s => ({ ...s, [index]: "error" }));
    }
  }

  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Suggested next steps">
      {items.map((item, i) => {
        const st = state[i] ?? "idle";
        const Icon = st === "done" ? Check : item.kind === "task" ? Plus : ArrowRight;
        const label = st === "pending" ? "Adding…" : st === "done" ? "Task added" : st === "error" ? "Couldn't add. Try again" : item.label;
        return (
          <button
            key={i}
            type="button"
            disabled={st === "pending" || st === "done"}
            aria-live="polite"
            onClick={() => void run(item, i)}
            className={cn(
              "glass-control inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-opacity disabled:cursor-default",
              st === "done" ? "text-success" : st === "error" ? "text-danger" : "text-foreground",
              st === "pending" && "opacity-70"
            )}
          >
            <Icon className="size-3.5 shrink-0" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
