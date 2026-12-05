import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { api, ApiError } from "./api";
import { signInWithGoogle } from "./google";
import type { Assignment, CanvasConnection, Course, GoogleCalendarConnection, Me, Task } from "./types";
import type { Look } from "./look";

interface Snapshot {
  me: Me | null;
  assignments: Assignment[];
  tasks: Task[];
  courses: Course[];
  canvas?: CanvasConnection | null;
  google?: GoogleCalendarConnection | null;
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
  updateTask: (id: string, patch: Partial<Pick<Task, "title" | "description" | "dueAt" | "priority" | "courseId">>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  addTask: (input: { title: string; description?: string | null; dueAt: string | null; courseId: string | null; priority: Task["priority"] }) => Promise<void>;
  replaceAssignment: (a: Partial<Assignment> & { id: string }) => void;
  /** Saves the student's theme, light/dark and accent on their account. */
  setLook: (patch: Partial<Look>) => Promise<void>;
  connectCanvas: (baseUrl: string, token: string) => Promise<string>;
  syncCanvas: () => Promise<void>;
}

const CACHE_KEY = "docket.snapshot.v1";
// Docket's database is on a free plan that sleeps when idle, so the app
// never polls: it loads on launch, on pull to refresh, and when it comes
// back to the foreground after a while.
const STALE_MS = 5 * 60_000;

const empty: Snapshot = { me: null, assignments: [], tasks: [], courses: [], loadedAt: 0 };

function readCache(): Snapshot | null {
  try {
    const raw = Storage.getItemSync(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Snapshot) : null;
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
        const { user, canvasConnection, googleCalendarConnection } = await api<{ user: Me | null; canvasConnection?: CanvasConnection | null; googleCalendarConnection?: GoogleCalendarConnection | null }>("/api/auth/me");
        if (!user) {
          setSignedIn(false);
          save(empty);
          return;
        }
        const [a, t, c] = await Promise.all([
          api<{ assignments: Assignment[] }>("/api/assignments"),
          api<{ tasks: Task[] }>("/api/tasks"),
          api<{ courses: Course[] }>("/api/courses"),
        ]);
        save({ me: user, assignments: a.assignments, tasks: t.tasks, courses: c.courses, canvas: canvasConnection ?? null, google: googleCalendarConnection ?? null, loadedAt: Date.now() });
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
        await api(`/api/tasks/${id}`, { method: "PATCH", json: patch });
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
    },
    [save],
  );

  const setLook = useCallback(
    async (patch: Partial<Look>) => {
      const cur = snapRef.current;
      if (!cur.me) return;
      const before = cur.me.look ?? {};
      const next = { ...before, ...patch };
      save({ ...cur, me: { ...cur.me, look: next } });
      try {
        // The server keeps only these keys (src/lib/saved-look.ts).
        const { theme, auto, scene, accent, still, display } = next;
        await api("/api/user/look", { method: "PUT", json: Object.fromEntries(Object.entries({ theme, auto, scene, accent, still, display }).filter(([, v]) => v !== undefined)) });
      } catch (e) {
        const now = snapRef.current;
        if (now.me) save({ ...now, me: { ...now.me, look: before } });
        throw e;
      }
    },
    [save],
  );

  const connectCanvas = useCallback(
    async (baseUrl: string, token: string) => {
      const res = await api<{ canvasName: string }>("/api/canvas/connect", { method: "POST", json: { baseUrl, token } });
      await load();
      return res.canvasName;
    },
    [load],
  );

  const syncCanvas = useCallback(async () => {
    await api("/api/canvas/sync?force=1", { method: "POST", json: {} });
    await load();
  }, [load]);

  const replaceAssignment = useCallback((a: Partial<Assignment> & { id: string }) => patchAssignment(a.id, a), [patchAssignment]);

  const value = useMemo<Store>(
    () => ({ ...snap, signedIn, refreshing, error, refresh, signIn, signUp, signInGoogle, signOut, setAssignmentDone, setTaskDone, updateTask, deleteTask, addTask, replaceAssignment, setLook, connectCanvas, syncCanvas }),
    [snap, signedIn, refreshing, error, refresh, signIn, signUp, signInGoogle, signOut, setAssignmentDone, setTaskDone, updateTask, deleteTask, addTask, replaceAssignment, setLook, connectCanvas, syncCanvas],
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
