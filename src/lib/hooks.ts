"use client";

import useSWR from "swr";
import { fetcher, type AssignmentDTO, type TaskDTO, type ListDTO, type NoteDTO, type CourseDTO } from "@/lib/types";
import { classifyAssignment } from "@/lib/status";

export function useMe() {
  const { data, error, isLoading, mutate } = useSWR<{
    user: { id: string; name: string; email: string; timezone: string } | null;
    canvasConnection: {
      baseUrl: string;
      canvasName: string | null;
      lastSyncedAt: string | null;
      lastSyncStatus: string | null;
      lastSyncError: string | null;
      createdAt: string;
    } | null;
  }>("/api/auth/me", fetcher);
  return { data, error, isLoading, mutate };
}

export function useAssignments() {
  const { data, error, isLoading, mutate } = useSWR<{ assignments: AssignmentDTO[]; timezone: string }>(
    "/api/assignments",
    fetcher,
    { refreshInterval: 60_000 }
  );
  return { assignments: data?.assignments ?? [], timezone: data?.timezone, error, isLoading, mutate };
}

/**
 * useAssignments + optimistic mutation helpers shared by every page that
 * lists assignments, so a checkbox/star click feels instant instead of
 * waiting on a round trip.
 */
export function useAssignmentActions() {
  const { assignments, timezone, isLoading, mutate } = useAssignments();

  async function patch(id: string, body: Record<string, unknown>) {
    await mutate(
      async (current) => {
        const res = await fetch(`/api/assignments/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error("Update failed");
        return current;
      },
      {
        optimisticData: (current) => {
          // No data loaded yet — nothing to optimistically merge into. Can't
          // happen in practice (the UI that triggers this needs data to be
          // rendered first), but the type requires a concrete fallback.
          if (!current) return { assignments: [], timezone: "America/New_York" };
          return {
            ...current,
            assignments: current.assignments.map((a) => {
              if (a.id !== id) return a;
              const merged = { ...a, ...body };
              const status = classifyAssignment(
                { ...merged, dueAt: merged.dueAt ? new Date(merged.dueAt) : null },
                current.timezone
              );
              return { ...merged, status };
            }),
          };
        },
        rollbackOnError: true,
        revalidate: true,
      }
    );
  }

  return {
    assignments,
    timezone,
    isLoading,
    mutate,
    toggleComplete: (id: string, next: boolean) => patch(id, { completedOverride: next }),
    toggleStar: (id: string, next: boolean) => patch(id, { starred: next }),
    update: (id: string, body: Record<string, unknown>) => patch(id, body),
  };
}

export function useTasks() {
  const { data, error, isLoading, mutate } = useSWR<{ tasks: TaskDTO[] }>("/api/tasks", fetcher);
  return { tasks: data?.tasks ?? [], error, isLoading, mutate };
}

export function useLists() {
  const { data, error, isLoading, mutate } = useSWR<{ lists: ListDTO[] }>("/api/lists", fetcher);
  return { lists: data?.lists ?? [], error, isLoading, mutate };
}

export function useNotes() {
  const { data, error, isLoading, mutate } = useSWR<{ notes: NoteDTO[] }>("/api/notes", fetcher);
  return { notes: data?.notes ?? [], error, isLoading, mutate };
}

export function useCourses() {
  const { data, error, isLoading, mutate } = useSWR<{ courses: CourseDTO[] }>("/api/courses", fetcher);
  return { courses: data?.courses ?? [], error, isLoading, mutate };
}

export interface AnalyticsData {
  statusCounts: Record<string, number>;
  completionRate: number;
  totalAssignments: number;
  workload: { weekStart: string; label: string; count: number; pointsPossible: number }[];
  byCourse: { courseId: string; name: string; color: string; total: number; completed: number }[];
}

export function useAnalytics() {
  const { data, error, isLoading } = useSWR<AnalyticsData>("/api/analytics", fetcher);
  return { data, error, isLoading };
}
