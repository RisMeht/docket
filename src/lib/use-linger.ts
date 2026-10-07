"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AssignmentDTO, TaskDTO } from "@/lib/types";

/**
 * Checking things off without the list jumping under the cursor.
 *
 * A row you check off stays exactly where it is (shown done, and still
 * un-checkable) while you work through the list. Finished rows leave
 * together, in one smooth fold, once the pointer leaves the list, or after
 * a short pause on touch screens. Before, each row collapsed the moment it
 * was checked, so the next one slid under the cursor and got the next click.
 *
 * Lists are built from `listAssignments` / `listTasks`, where a held item
 * still looks like it did before it was checked and the order is frozen
 * (the server re-sorts finished items to the end), so nothing moves; rows
 * render the live item (`live*`) so they show as done.
 */
type Held = { kind: "assignment"; item: AssignmentDTO } | { kind: "task"; item: TaskDTO };
type State = { held: Map<string, Held>; order: Map<string, number> | null };

const EMPTY: State = { held: new Map(), order: null };

function frozen<T extends { id: string }>(list: T[], kind: Held["kind"], s: State): T[] {
  if (!s.held.size) return list;
  const swapped = list.map((x) => (s.held.get(`${kind}:${x.id}`)?.item as T | undefined) ?? x);
  const order = s.order;
  if (!order) return swapped;
  const at = (x: T) => order.get(`${kind}:${x.id}`) ?? Number.MAX_SAFE_INTEGER;
  return swapped.sort((x, y) => at(x) - at(y));
}

export function useLinger(assignments: AssignmentDTO[], tasks: TaskDTO[] = []) {
  const [state, setState] = useState<State>(EMPTY);
  const pointerIn = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lists = useRef({ assignments, tasks });
  useEffect(() => {
    lists.current = { assignments, tasks };
  }, [assignments, tasks]);

  const release = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setState((s) => (s.held.size ? EMPTY : s));
  }, []);

  const schedule = useCallback(
    (ms: number) => {
      if (timer.current) clearTimeout(timer.current);
      // Still pointing inside the list: keep checking until it leaves.
      const tick = () => {
        if (pointerIn.current) timer.current = setTimeout(tick, 1500);
        else release();
      };
      timer.current = setTimeout(tick, ms);
    },
    [release]
  );
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const hold = useCallback(
    (row: Held, next: boolean) => {
      const key = `${row.kind}:${row.item.id}`;
      setState((s) => {
        const held = new Map(s.held);
        if (next) held.set(key, row);
        else held.delete(key);
        const { assignments: a, tasks: t } = lists.current;
        const order = s.order ?? (next ? new Map([...a.map((x, i) => [`assignment:${x.id}`, i] as const), ...t.map((x, i) => [`task:${x.id}`, i] as const)]) : null);
        return held.size ? { held, order } : EMPTY;
      });
      if (next) schedule(2600);
    },
    [schedule]
  );

  const liveAssignments = useMemo(() => new Map(assignments.map((a) => [a.id, a])), [assignments]);
  const liveTasks = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const listAssignments = useMemo(() => frozen(assignments, "assignment", state), [assignments, state]);
  const listTasks = useMemo(() => frozen(tasks, "task", state), [tasks, state]);

  /** Wraps a toggle so checking off from this list holds the row. */
  const wrapAssignment = useCallback(
    (toggle: (id: string, next: boolean) => unknown) => (id: string, next: boolean) => {
      const before = liveAssignments.get(id);
      if (before) hold({ kind: "assignment", item: before }, next);
      void toggle(id, next);
    },
    [liveAssignments, hold]
  );
  const wrapTask = useCallback(
    (toggle: (id: string, next: boolean) => unknown) => (id: string, next: boolean) => {
      const before = liveTasks.get(id);
      if (before) hold({ kind: "task", item: before }, next);
      void toggle(id, next);
    },
    [liveTasks, hold]
  );

  const holding = state.held.size > 0;
  const pointerProps = {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") pointerIn.current = true;
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointerIn.current = false;
      if (holding) schedule(450);
    },
  };

  return {
    listAssignments,
    listTasks,
    liveAssignments,
    liveTasks,
    isHeld: (key: string) => state.held.has(key),
    wrapAssignment,
    wrapTask,
    release,
    pointerProps,
  };
}
