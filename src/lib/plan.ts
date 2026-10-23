import useSWR from "swr";
import { DateTime } from "luxon";
import { fetcher } from "@/lib/types";

export const ESTIMATES = [10, 15, 20, 30, 45, 60, 90, 120, 180, 240];

export function formatMinutes(min: number) {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h}h ${min % 60}m` : `${h}h`;
}

export type PlanEntry = { kind: "assignment" | "task"; id: string; plannedFor: string; position: number };

/** Planned items for every day; keyed and sorted by the caller. */
export function usePlan() {
  const { data, mutate } = useSWR<{ items: PlanEntry[] }>("/api/plan", fetcher, { revalidateOnFocus: false });
  return { items: data?.items ?? [], mutate };
}

export async function saveDayPlan(day: string, items: { kind: "assignment" | "task"; id: string }[]) {
  const res = await fetch("/api/plan", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day, items }) });
  if (!res.ok) throw new Error("Couldn't save your plan");
}

/** "Tonight", "Tomorrow", "Wed" or "Oct 30" for a planned day. */
export function planDayLabel(day: string, timezone: string) {
  const d = DateTime.fromISO(day, { zone: timezone });
  const today = DateTime.now().setZone(timezone).startOf("day");
  const diff = Math.round(d.diff(today, "days").days);
  if (diff === 0) return "Tonight";
  if (diff === 1) return "Tomorrow";
  if (diff > 1 && diff < 7) return d.toFormat("cccc");
  if (diff < 0) return `${d.toFormat("LLL d")} (past)`;
  return d.toFormat("LLL d");
}
