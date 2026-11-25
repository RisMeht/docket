"use client";

import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/types";
import type { GradeGoals } from "@/lib/grade-goals";

/** The student's grade goals, saved on their account. Changes show at once. */
export function useGradeGoals() {
  const { data, mutate } = useSWR<{ goals: GradeGoals }>("/api/user/goals", fetcher, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  const goals = data?.goals ?? {};
  async function setGoal(courseId: string, goal: number | null) {
    const next = { ...goals };
    if (goal == null) delete next[courseId];
    else next[courseId] = goal;
    await mutate({ goals: next }, { revalidate: false });
    try {
      const res = await fetch("/api/user/goals", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId, goal }) });
      if (!res.ok) throw new Error();
      await mutate((await res.json()) as { goals: GradeGoals }, { revalidate: false });
    } catch {
      toast.error("Couldn't save your goal");
      void mutate();
    }
  }
  return { goals, loaded: !!data, setGoal };
}
