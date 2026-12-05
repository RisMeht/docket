import { useEffect, useState } from "react";
import { api } from "./api";

/** The website's plan (src/lib/plan.ts): what you'll work on each day, in order. */
export type PlanEntry = { kind: "assignment" | "task"; id: string; plannedFor: string; position: number };
export const ESTIMATES = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240];

export function formatMinutes(min: number) {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h}h ${min % 60}m` : `${h}h`;
}

let items: PlanEntry[] = [];
let loaded = false;
const listeners = new Set<(p: PlanEntry[]) => void>();

export async function reloadPlan() {
  const r = await api<{ items: PlanEntry[] }>("/api/plan");
  items = r.items ?? [];
  loaded = true;
  listeners.forEach((l) => l(items));
}

export function usePlan() {
  const [plan, setPlan] = useState(items);
  useEffect(() => {
    listeners.add(setPlan);
    if (!loaded) reloadPlan().catch(() => {});
    return () => {
      listeners.delete(setPlan);
    };
  }, []);
  return plan;
}

export async function saveDayPlan(day: string, list: { kind: "assignment" | "task"; id: string }[]) {
  await api("/api/plan", { method: "PUT", json: { day, items: list } });
  await reloadPlan().catch(() => {});
}

export async function movePlan(kind: string, id: string, plannedFor: string) {
  await api("/api/plan", { method: "PATCH", json: { kind, id, plannedFor } });
}
