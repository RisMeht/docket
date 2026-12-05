import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import Storage from "expo-sqlite/kv-store";
import type { Look } from "./look";
import { api, ApiError } from "./api";
import { signInWithGoogle } from "./google";
import type { Assignment, AssignmentInput, Course, List, Me, Task, TaskInput } from "./types";

export interface CanvasConnection {
  baseUrl: string;
  canvasName: string | null;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
  tokenExpiresAt: string | null;
  connectionSource?: string | null;
}

interface Snapshot {
  me: Me | null;
  assignments: Assignment[];
  tasks: Task[];
  courses: Course[];
  lists: List[];
  canvas: CanvasConnection | null;
  google: { googleEmail: string } | null;
  loadedAt: number;
}

interface Store extends Snapshot {
  /** null while the first check is running. */
  signedIn: boolean | null;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  /** false when the student closed the Google sheet. */
  signInGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  setAssignmentDone: (id: string, done: boolean) => Promise<void>;
  setTaskDone: (id: string, done: boolean) => Promise<void>;
  updateTask: (id: string, patch: TaskInput) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  addTask: (input: TaskInput & { title: string }) => Promise<Task>;
  /** Changes Docket's own fields on an assignment (star, priority, notes, list, reminder, hidden, plan). */
  updateAssignment: (id: string, patch: AssignmentInput) => Promise<void>;
  addList: (name: string, color?: string) => Promise<List>;
  syncCanvas: () => Promise<void>;
  connectCanvas: (baseUrl: string, token: string) => Promise<string>;
  replaceAssignment: (a: Partial<Assignment> & { id: string }) => void;
  /** Changes the saved Docket look (same as Customize on the web). */
  updateLook: (patch: Partial<Look>) => Promise<void>;
}

const CACHE_KEY = "docket.snapshot.v1";
// Docket's database is on a free plan that sleeps when idle, so the app
// never polls: it loads on launch, on pull to refresh, and when it comes
// back to the foreground after a while.
const STALE_MS = 5 * 60_000;

const empty: Snapshot = { me: null, assignments: [], tasks: [], courses: [], lists: [], canvas: null, google: null, loadedAt: 0 };

function readCache(): Snapshot | null {
  try {
    const raw = Storage.getItemSync(CACHE_KEY);
    return raw ? ({ ...empty, ...(JSON.parse(raw) as Snapshot) }) : null;
  } catch {
    return null;
  }
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  // Last session's data draws the first frame, so launch is instant.
  const [cached] = useState(readCache);
  const [snap, setSnap] = useState<Snapshot>(cached ?? empty);
  const [signedIn, setSignedIn] = useState<boolean | null>(cached?.me ? true : null);
  // Mirrors snap for async callbacks; every change goes through save().
  const snapRef = useRef<Snapshot>(cached ?? empty);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef<Promise<void> | null>(null);

  const save = useCallback((next: Snapshot) => {
    snapRef.current = next;
    setSnap(next);
    Storage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (inflight.current) return inflight.current;
    const run = (async () => {
      try {
        const { user, canvasConnection, googleCalendarConnection } = await api<{ user: Me | null; canvasConnection?: CanvasConnection | null; googleCalendarConnection?: { googleEmail: string } | null }>("/api/auth/me");
        if (!user) {
          setSignedIn(false);
          save(empty);
          return;
        }
        const [a, t, c, l] = await Promise.all([
          api<{ assignments: Assignment[] }>("/api/assignments"),
          api<{ tasks: Task[] }>("/api/tasks"),
          api<{ courses: Course[] }>("/api/courses"),
          api<{ lists: List[] }>("/api/lists").catch(() => ({ lists: snapRef.current.lists })),
        ]);
        save({ me: user, assignments: a.assignments, tasks: t.tasks, courses: c.courses, lists: l.lists, canvas: canvasConnection ?? null, google: googleCalendarConnection ?? null, loadedAt: Date.now() });
        setSignedIn(true);
        setError(null);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) setSignedIn(false);
        else {
          setError(e instanceof Error ? e.message : "Couldn't refresh.");
          // Offline on launch with nothing cached: show sign-in rather than spin.
          setSignedIn((s) => (s === null ? false : s));
        }
      } finally {
        inflight.current = null;
      }
    })();
    inflight.current = run;
    return run;
  }, [save]);

  useEffect(() => {
    load();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && Date.now() - snapRef.current.loadedAt > STALE_MS) load();
    });
    return () => sub.remove();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await api("/api/auth/login", { method: "POST", json: { email: email.trim(), password } });
      await load();
    },
    [load],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await api("/api/auth/signup", { method: "POST", json: { name: name.trim(), email: email.trim(), password, timezone } });
      await load();
    },
    [load],
  );

  const signInGoogle = useCallback(async () => {
    const done = await signInWithGoogle();
    if (!done) return false;
    await load();
    return true;
  }, [load]);

  const signOut = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    save(empty);
    setSignedIn(false);
  }, [save]);

  const updateLook = useCallback(
    async (patch: Partial<Look>) => {
      const cur = snapRef.current;
      if (!cur.me) return;
      const before = cur.me.look ?? {};
      const look = { ...before, ...patch };
      save({ ...cur, me: { ...cur.me, look } });
      try {
        await api("/api/user/look", { method: "PUT", json: look });
      } catch (e) {
        save({ ...snapRef.current, me: snapRef.current.me && { ...snapRef.current.me, look: before } });
        throw e;
      }
    },
    [save],
  );

  const patchAssignment = useCallback(
    (id: string, patch: Partial<Assignment>) => {
      const cur = snapRef.current;
      save({ ...cur, assignments: cur.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)) });
    },
    [save],
  );

  const setAssignmentDone = useCallback(
    async (id: string, done: boolean) => {
      const before = snapRef.current.assignments.find((a) => a.id === id);
      if (!before) return;
      patchAssignment(id, { completedOverride: done, status: done ? "completed" : statusWithoutDone(before) });
      try {
        await api(`/api/assignments/${id}`, { method: "PATCH", json: { completedOverride: done ? true : null } });
      } catch (e) {
        patchAssignment(id, { completedOverride: before.completedOverride, status: before.status });
        throw e;
      }
    },
    [patchAssignment],
  );

  const setTaskDone = useCallback(
    async (id: string, done: boolean) => {
      const cur = snapRef.current;
      save({ ...cur, tasks: cur.tasks.map((t) => (t.id === id ? { ...t, completed: done } : t)) });
      try {
        const res = await api<{ next: Task | null }>(`/api/tasks/${id}`, { method: "PATCH", json: { completed: done } });
        // A repeating task, finished: the next one appears.
        if (res.next) save({ ...snapRef.current, tasks: [...snapRef.current.tasks, res.next] });
      } catch (e) {
        const now = snapRef.current;
        save({ ...now, tasks: now.tasks.map((t) => (t.id === id ? { ...t, completed: !done } : t)) });
        throw e;
      }
    },
    [save],
  );

  const updateTask = useCallback<Store["updateTask"]>(
    async (id, patch) => {
      const before = snapRef.current.tasks.find((k) => k.id === id);
      save({ ...snapRef.current, tasks: snapRef.current.tasks.map((k) => (k.id === id ? { ...k, ...patch } : k)) });
      try {
        const res = await api<{ task?: Task }>(`/api/tasks/${id}`, { method: "PATCH", json: patch });
        if (res.task) save({ ...snapRef.current, tasks: snapRef.current.tasks.map((k) => (k.id === id ? { ...k, ...res.task } : k)) });
      } catch (e) {
        if (before) save({ ...snapRef.current, tasks: snapRef.current.tasks.map((k) => (k.id === id ? before : k)) });
        throw e;
      }
    },
    [save],
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const before = snapRef.current.tasks;
      save({ ...snapRef.current, tasks: before.filter((k) => k.id !== id) });
      try {
        await api(`/api/tasks/${id}`, { method: "DELETE" });
      } catch (e) {
        save({ ...snapRef.current, tasks: before });
        throw e;
      }
    },
    [save],
  );

  const addTask = useCallback<Store["addTask"]>(
    async (input) => {
      const { task } = await api<{ task: Task }>("/api/tasks", { method: "POST", json: input });
      const cur = snapRef.current;
      save({ ...cur, tasks: [...cur.tasks, task] });
      return task;
    },
    [save],
  );

  const updateAssignment = useCallback<Store["updateAssignment"]>(
    async (id, patch) => {
      const before = snapRef.current.assignments.find((a) => a.id === id);
      if (!before) return;
      const { estimateMinutes: _e, plannedFor: _p, ...fields } = patch;
      const next: Partial<Assignment> = { ...fields };
      if (patch.completedOverride !== undefined) next.status = patch.completedOverride ? "completed" : statusWithoutDone({ ...before, completedOverride: null });
      patchAssignment(id, next);
      try {
        await api(`/api/assignments/${id}`, { method: "PATCH", json: patch });
      } catch (e) {
        patchAssignment(id, before);
        throw e;
      }
    },
    [patchAssignment],
  );

  const addList = useCallback<Store["addList"]>(
    async (name, color) => {
      const { list } = await api<{ list: List }>("/api/lists", { method: "POST", json: { name, color } });
      save({ ...snapRef.current, lists: [...snapRef.current.lists, list] });
      return list;
    },
    [save],
  );

  const syncCanvas = useCallback(async () => {
    await api("/api/canvas/sync?force=1", { method: "POST" });
    await load();
  }, [load]);

  const connectCanvas = useCallback(
    async (baseUrl: string, token: string) => {
      const res = await api<{ canvasName: string }>("/api/canvas/connect", { method: "POST", json: { baseUrl, token } });
      await load();
      return res.canvasName;
    },
    [load],
  );

  const replaceAssignment = useCallback((a: Partial<Assignment> & { id: string }) => patchAssignment(a.id, a), [patchAssignment]);

  const value = useMemo<Store>(
    () => ({ ...snap, signedIn, refreshing, error, refresh, signIn, signUp, signInGoogle, signOut, setAssignmentDone, setTaskDone, updateTask, deleteTask, addTask, updateAssignment, addList, syncCanvas, connectCanvas, replaceAssignment, updateLook }),
    [snap, signedIn, refreshing, error, refresh, signIn, signUp, signInGoogle, signOut, setAssignmentDone, setTaskDone, updateTask, deleteTask, addTask, updateAssignment, addList, syncCanvas, connectCanvas, replaceAssignment, updateLook],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

/** The status an assignment falls back to when it's un-checked. */
function statusWithoutDone(a: Assignment): Assignment["status"] {
  if (!a.dueAt) return "no_due_date";
  const due = new Date(a.dueAt);
  const now = new Date();
  if (due < now) return a.submittedAt ? "completed" : "overdue";
  return due.toDateString() === now.toDateString() ? "due_today" : "upcoming";
}

export function isDone(a: Assignment): boolean {
  return a.status === "completed" || a.status === "excused";
}
