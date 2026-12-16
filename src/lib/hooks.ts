"use client";

import { mutate as globalMutate } from "swr";
import { noteCheckOff } from "@/lib/wellbeing-prefs";
import useSWR, { preload } from "swr";
import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { fetcher, type AssignmentDTO, type TaskDTO, type ListDTO, type NoteDTO, type CourseDTO, type DiscussionTopicDTO, type CoursePersonDTO, type CourseFileDTO, type CourseModuleDTO, type CoursePageDTO } from "@/lib/types";
import { classifyAssignment } from "@/lib/status";
import { quietSaveFailed, saveJson } from "@/lib/quick-action";
import { sendOrQueue } from "@/lib/outbox";
import type { SubmissionView } from "@/lib/canvas/submissions";
import type { WorkspaceAppearance } from "@/lib/workspace-appearance";

export function useMe() {
  const { data, error, isLoading, mutate } = useSWR<{
    user: {
      id: string;
      name: string;
      email: string;
      timezone: string;
      isAdmin: boolean;
      isGuide?: boolean;
      guideSince?: string | null;
      guideTier?: "rising" | "guide" | "og" | null;
      guideCelebrate?: boolean;
      ambassador?: string | null;
      emailVerified: boolean;
      emailNotificationsEnabled: boolean;
      weeklySummaryEnabled: boolean;
      notificationEmail: string | null;
      workspaceLabel: string | null;
      workspaceEmoji: string | null;
      workspaceAppearance?: WorkspaceAppearance;
      inWorkspaceGroup: boolean;
      /** Ids that are this same person (lib/look-owner.ts); the first is stored. */
      lookOwners?: string[];
      googleTasks?: boolean;
      createdAt?: string;
      look?: import("@/lib/saved-look").SavedLook | null;
      sharedViewer?: { id: string; name: string } | null;
      hiddenTips?: string[];
    } | null;
    canvasConnection: {
      baseUrl: string;
      canvasName: string | null;
      lastSyncedAt: string | null;
      lastSyncStatus: string | null;
      lastSyncError: string | null;
      tokenExpiresAt?: string | null;
      keyExpired?: boolean;
      createdAt: string;
      connectionSource: string;
    } | null;
    googleCalendarConnection: { googleEmail: string; createdAt: string } | null;
  }>("/api/auth/me", fetcher);
  return { data, error, isLoading, mutate };
}

export interface WorkspaceDTO {
  id: string;
  label: string;
  appearance: WorkspaceAppearance;
  canvasConnected: boolean;
  isCurrent: boolean;
  deletable: boolean;
  /** Only on workspaces shared with you. */
  ownerName?: string;
}

export function useWorkspaces() {
  const { data, error, isLoading, mutate } = useSWR<{ workspaces: WorkspaceDTO[]; shared?: WorkspaceDTO[]; sharingEnabled?: boolean; viewing?: boolean }>(
    "/api/workspaces",
    fetcher
  );
  return {
    workspaces: data?.workspaces ?? [],
    shared: data?.shared ?? [],
    sharingEnabled: Boolean(data?.sharingEnabled),
    viewing: Boolean(data?.viewing),
    error,
    isLoading,
    mutate,
  };
}

export interface WorkspaceMemberDTO {
  id: string;
  name: string;
  email: string | null;
  since: string;
}

export function useWorkspaceMembers(workspaceId: string | null) {
  const { data, mutate, isLoading } = useSWR<{ members: WorkspaceMemberDTO[]; enabled: boolean }>(
    workspaceId ? `/api/workspaces/${workspaceId}/members` : null,
    fetcher
  );
  return { members: data?.members ?? [], enabled: data?.enabled ?? false, mutate, isLoading };
}

export interface IcsCalendarConnectionDTO {
  id: string;
  provider: "google" | "outlook" | "apple" | "other";
  label: string;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
}

export function useIcsCalendars() {
  const { data, error, mutate } = useSWR<{ connections: IcsCalendarConnectionDTO[] }>("/api/ics-calendars", fetcher);
  return { connections: data?.connections ?? [], error, isLoading: data === undefined && !error, mutate };
}

/**
 * The student's assignments. Hiding one only takes it off Today, so only
 * Today asks for `excludeHidden`; everywhere else (class pages, calendar,
 * Missing, search) still shows it.
 */
export function useAssignments({ excludeHidden = false }: { excludeHidden?: boolean } = {}) {
  const { data, error, mutate } = useSWR<{ assignments: AssignmentDTO[]; timezone: string }>(
    "/api/assignments",
    fetcher,
    { refreshInterval: 15 * 60_000 }
  );
  const all = data?.assignments;
  const assignments = useMemo(() => (all ? (excludeHidden ? all.filter((a) => !a.hidden) : all) : []), [all, excludeHidden]);
  const hiddenCount = useMemo(() => all?.filter((a) => a.hidden).length ?? 0, [all]);
  // "No data yet", not SWR's isLoading: that one is false on the server and
  // true on the first client render, which broke hydration (Today, Grades).
  return { assignments, hiddenCount, timezone: data?.timezone, error, isLoading: data === undefined && !error, mutate };
}

/** An assignment's description, fetched when it's opened (the list
 * doesn't carry descriptions, to keep database transfer down). */
/** Start loading a description before its window opens (hover / press). */
export function preloadAssignmentDescription(id: string) {
  void preload(`/api/assignments/${id}`, fetcher);
}

export function useAssignmentDescription(id: string | null | undefined) {
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ description: string | null }>(id ? `/api/assignments/${id}` : null, fetcher, { revalidateOnFocus: false, dedupingInterval: 5 * 60_000 });
  return { description: data?.description ?? null, error, isLoading: !!id && isLoading, isValidating, retry: () => mutate(() => fetcher(`/api/assignments/${id}`, { cache: "no-store" }), { revalidate: false }) };
}

/**
 * useAssignments + optimistic mutation helpers shared by every page that
 * lists assignments, so a checkbox/star click feels instant instead of
 * waiting on a round trip.
 */
/** One re-read from the server shortly after a change, once the motion it
 * set off has finished (several quick changes share one re-read). */
const revalidateTimers = new WeakMap<object, ReturnType<typeof setTimeout>>();
export function revalidateSoon(mutate: () => unknown, ms = 1100) {
  const prev = revalidateTimers.get(mutate);
  if (prev) clearTimeout(prev);
  revalidateTimers.set(mutate, setTimeout(() => void mutate(), ms));
}

export function useAssignmentActions(opts: { excludeHidden?: boolean } = {}) {
  const { assignments, hiddenCount, timezone, isLoading, mutate } = useAssignments(opts);

  const patch = useCallback(async (id: string, body: Record<string, unknown>) => {
    // Shared by optimisticData *and* the updater's resolved value — if the
    // updater returned stale `current` instead, SWR would briefly revert to
    // the pre-update state the instant the request resolved (before the
    // background revalidation re-applied it), producing a visible
    // flash/flicker on every toggle.
    function computeUpdated(current: { assignments: AssignmentDTO[]; timezone: string } | undefined) {
      if (!current) return { assignments: [], timezone: "America/New_York" };
      return {
        ...current,
        assignments: current.assignments.map((a) => {
          if (a.id !== id) return a;
          // Mirrors the server: marking something done clears its flag/star
          // immediately instead of waiting on revalidation to catch up.
          const clears = body.completedOverride === true ? { priority: null, starred: false } : {};
          const merged = { ...a, ...body, ...clears };
          const status = classifyAssignment(
            { ...merged, dueAt: merged.dueAt ? new Date(merged.dueAt) : null },
            current.timezone
          );
          return { ...merged, status };
        }),
      };
    }

    try {
    await mutate(
      async (current) => {
        // Notes saved as the window closes still arrive (keepalive); with
        // no signal it waits in the outbox and goes when the signal's back.
        const res = await sendOrQueue(`/api/assignments/${id}`, "PATCH", body, { keepalive: true });
        if (!res.ok) throw new Error("Update failed");
        const data = await res.json();
        if (data.canvasModuleSync === "marked") toast.success("Marked done on Canvas too");
        if (data.canvasModuleSync === "unmarked") toast.success("Unmarked on Canvas too");
        if ("plannedFor" in body) void globalMutate("/api/plan");
        return computeUpdated(current);
      },
      {
        optimisticData: computeUpdated,
        rollbackOnError: true,
        // Re-read from the server once the row's animation is over: a full
        // re-render mid-animation (the page redrawing every row) was what
        // made a checked-off row glide, stall, then jump away.
        revalidate: false,
      }
    );
    } catch {
      // SWR already rolled the list back; say so once, quietly.
      quietSaveFailed();
      return false;
    }
    // No re-read of the whole list: the optimistic row already matches what
    // the server saved, and SWR still refreshes on focus and reconnect.
    return true;
  }, [mutate]);

  const toggleComplete = useCallback((id: string, next: boolean) => {
    if (next) noteCheckOff();
    return patch(id, { completedOverride: next });
  }, [patch]);
  const toggleStar = useCallback((id: string, next: boolean) => patch(id, { starred: next }), [patch]);
  const update = useCallback((id: string, body: Record<string, unknown>) => patch(id, body), [patch]);

  return {
    assignments,
    hiddenCount,
    timezone,
    isLoading,
    mutate,
    toggleComplete,
    toggleStar,
    update,
  };
}

export function useTasks() {
  const { data, error, mutate } = useSWR<{ tasks: TaskDTO[] }>("/api/tasks", fetcher);
  return { tasks: data?.tasks ?? [], error, isLoading: data === undefined && !error, mutate };
}

type TaskSaved = { task?: TaskDTO; next?: TaskDTO | null } | null;
/** Task quick actions, all optimistic: the list changes now, the save runs in
 * the background, a failure rolls back with one quiet toast, and nothing
 * re-reads the whole list afterwards (lib/quick-action.ts). */
export function useTaskActions() {
  const { mutate } = useSWR<{ tasks: TaskDTO[] }>("/api/tasks", fetcher);
  const save = useCallback(async (id: string, body: Record<string, unknown> | null, apply: (tasks: TaskDTO[], saved?: TaskSaved) => TaskDTO[]) => {
    const update = (current: { tasks: TaskDTO[] } | undefined, saved?: TaskSaved) => ({ tasks: apply(current?.tasks ?? [], saved) });
    try {
      await mutate(
        async (current) => update(current, await saveJson<NonNullable<TaskSaved>>(`/api/tasks/${id}`, body ? "PATCH" : "DELETE", body ?? undefined)),
        { optimisticData: (current) => update(current), rollbackOnError: true, revalidate: false }
      );
      return true;
    } catch {
      quietSaveFailed();
      return false;
    }
  }, [mutate]);
  const toggleComplete = useCallback((id: string, completed: boolean) => {
    if (completed) noteCheckOff();
    // Mirrors the server: done clears the flag and star, and a repeating
    // task's next one comes back with the save.
    const clears = completed ? { priority: null, starred: false } : {};
    return save(id, { completed }, (tasks, saved) => {
      const out = tasks.map((t) => (t.id === id ? { ...t, completed, ...clears } : t));
      return saved?.next && !out.some((t) => t.id === saved.next!.id) ? [...out, saved.next] : out;
    });
  }, [save]);
  const toggleStar = useCallback((id: string, starred: boolean) => save(id, { starred }, (tasks) => tasks.map((t) => (t.id === id ? { ...t, starred } : t))), [save]);
  const remove = useCallback((id: string) => save(id, null, (tasks) => tasks.filter((t) => t.id !== id)), [save]);
  const update = useCallback((id: string, patch: Partial<TaskDTO>) => save(id, patch, (tasks) => tasks.map((t) => (t.id === id ? { ...t, ...patch } : t))), [save]);
  return { toggleComplete, toggleStar, remove, update };
}

export function useLists() {
  const { data, error, mutate } = useSWR<{ lists: ListDTO[] }>("/api/lists", fetcher);
  return { lists: data?.lists ?? [], error, isLoading: data === undefined && !error, mutate };
}

export function useNotes() {
  const { data, error, mutate } = useSWR<{ notes: NoteDTO[] }>("/api/notes", fetcher);
  return { notes: data?.notes ?? [], error, isLoading: data === undefined && !error, mutate };
}

export function useCourses() {
  const { data, error, mutate } = useSWR<{ courses: CourseDTO[] }>("/api/courses", fetcher);
  // `loaded` is false on the server and on the first client render alike, so
  // "loading vs. empty" UI hydrates without a mismatch (isLoading differs).
  return { courses: data?.courses ?? [], error, isLoading: data === undefined && !error, loaded: data !== undefined, mutate };
}

export function useDiscussions() {
  const { data, error, mutate } = useSWR<{ topics: DiscussionTopicDTO[] }>(
    "/api/discussions",
    fetcher,
    { refreshInterval: 15 * 60_000 }
  );
  // "No data yet" on the server and the first client render alike (SWR's
  // isLoading differs between them, which broke hydration on Inbox).
  return { topics: data?.topics ?? [], error, isLoading: data === undefined && !error, mutate };
}

/** Start loading a class's roster before its page opens (hover / press on
 * a link to it), so People and the teacher line are there with the page. */
export function preloadCoursePeople(courseId: string) {
  void preload(`/api/courses/${courseId}/people`, fetcher);
}

export function useCoursePeople(courseId: string | undefined) {
  // Rosters barely change: keep them, so coming back to a class is instant.
  const { data, error } = useSWR<{ people: CoursePersonDTO[] }>(
    courseId ? `/api/courses/${courseId}/people` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 10 * 60_000 }
  );
  return { people: data?.people ?? [], error, isLoading: !!courseId && data === undefined && !error };
}

export function useCourseFiles(courseId: string | undefined) {
  const { data, error, isLoading } = useSWR<{ files: CourseFileDTO[] }>(
    courseId ? `/api/courses/${courseId}/files` : null,
    fetcher
  );
  return { files: data?.files ?? [], error, isLoading };
}

export function useCourseModules(courseId: string | undefined) {
  const { data, error, isLoading } = useSWR<{ modules: CourseModuleDTO[] }>(
    courseId ? `/api/courses/${courseId}/modules` : null,
    fetcher
  );
  return { modules: data?.modules ?? [], error, isLoading };
}

export function useMyNotifications() {
  const { data, error, mutate } = useSWR<{
    notifications: { id: string; title: string; body: string; createdAt: string; readAt: string | null; batchId: string | null }[];
  }>("/api/notifications", fetcher, { refreshInterval: 15 * 60_000 });
  return { notifications: data?.notifications ?? [], error, isLoading: data === undefined && !error, mutate };
}

/** Every assignment's Canvas submission + comment thread, warmed in the
 * background (see SubmissionsWarmup) so assignment windows open complete. */
export function useAllSubmissions() {
  return useSWR<{ connected: boolean; restored?: boolean; byAssignment: Record<string, SubmissionView> }>("/api/submissions", fetcher, {
    refreshInterval: 15 * 60_000,
    revalidateOnFocus: false,
    // The server just made this a key connection again: everything that
    // reads the connection type (turn in, Grades, comments) should know.
    onSuccess: (d) => { if (d.restored) void globalMutate("/api/auth/me"); },
  });
}

export function useCoursePages(courseId: string | undefined) {
  const { data, error, isLoading } = useSWR<{ pages: CoursePageDTO[] }>(
    courseId ? `/api/courses/${courseId}/pages` : null,
    fetcher
  );
  return { pages: data?.pages ?? [], error, isLoading };
}

export interface AnalyticsData {
  statusCounts: Record<string, number>;
  completionRate: number;
  totalAssignments: number;
  missingCount?: number;
  unfinishedCount?: number;
  workload: { weekStart: string; label: string; count: number; pointsPossible: number }[];
  byCourse: { courseId: string; name: string; color: string; total: number; completed: number }[];
}

export function useAnalytics() {
  const { data, error, isLoading, mutate } = useSWR<AnalyticsData>("/api/analytics", fetcher);
  return { data, error, isLoading, retry: mutate };
}

export interface InboxMessage {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  attachments: { name: string; url: string }[];
}

export interface InboxThread {
  id: string;
  canvasId: string;
  subject: string;
  preview: string | null;
  participants: string[];
  messages: InboxMessage[];
  messageCount: number;
  workflowState: string;
  contextName: string | null;
  lastMessageAt: string | null;
  course: { id: string; name: string; courseCode: string | null; color: string } | null;
}

/** Canvas Inbox threads (teacher messages), optionally for one course. */
export function useInbox(courseId?: string) {
  const { data, error, mutate } = useSWR<{ threads: InboxThread[] }>(
    courseId ? `/api/inbox?courseId=${courseId}` : "/api/inbox",
    fetcher,
    { refreshInterval: 15 * 60_000 }
  );
  return { threads: data?.threads ?? [], error, isLoading: data === undefined && !error, mutate };
}

export interface CanvasEventDTO {
  id: string;
  title: string;
  description: string | null;
  startAt: string | null;
  endAt: string | null;
  allDay: boolean;
  location: string | null;
  htmlUrl: string | null;
  contextName: string | null;
  course: { id: string; name: string; courseCode: string | null; color: string } | null;
}

export function useCanvasEvents() {
  const { data, error, isLoading } = useSWR<{ events: CanvasEventDTO[] }>("/api/canvas/events", fetcher, { refreshInterval: 15 * 60_000 });
  return { events: data?.events ?? [], error, isLoading };
}

export interface DocketEventDTO {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  allDay: boolean;
  location: string | null;
  notes: string | null;
  color: string | null;
}

/** Events made in Docket. `enabled` is false until the server update runs. */
export function useDocketEvents() {
  const { data, mutate, isLoading } = useSWR<{ events: DocketEventDTO[]; enabled: boolean }>("/api/events", fetcher);
  return { events: data?.events ?? [], enabled: data?.enabled ?? false, mutate, isLoading };
}
