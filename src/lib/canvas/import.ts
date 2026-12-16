import { prisma } from "@/lib/prisma";
import { fetchCanvasAssignments, fetchCanvasCourses, CanvasApiError } from "@/lib/canvas/client";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { syncCanvasForUser, upsertAssignmentsForCourses, upsertCourses } from "@/lib/canvas/sync";

/*
 * The first import after a Canvas key is saved, in small resumable steps.
 *
 * Before 3.23.3 the whole first sync (every class, every assignment) ran in
 * one request. A Providence schedule is 25-33 classes and ~1,500
 * assignments, which ran past Vercel's 60 s limit: the function was killed
 * mid-way and the status said "running" forever. Now each step is one
 * short request (a few classes, ~20 s at most), and the progress lives in
 * the database, so any tab (or the server right after the connect) can
 * pick up where the last step stopped.
 *
 * Kept in a SyncLog row (no new table):
 *   status        "importing" → "imported" | "import_failed"
 *   coursesFound  classes to bring in (null until the class list is in)
 *   created       classes done so far (the cursor)
 *   assignmentsFound  assignments so far
 *   finishedAt    while importing: the lease. A step claims the import by
 *                 moving it LEASE_MS ahead and hands it back by setting it
 *                 to now, so two tabs never run the same step, and a step
 *                 cut off mid-way is picked up again once its lease runs out.
 * Current classes go first, so Today fills in before past classes do.
 */

export const IMPORT = { running: "importing", done: "imported", failed: "import_failed" } as const;
const LEASE_MS = 45_000;
/** An import older than this is over, whatever it says. */
const MAX_AGE_MS = 30 * 60_000;
/** Classes fetched side by side in one step. */
const PER_STEP = 4;

export type ImportStatus = {
  state: "none" | "importing" | "done" | "error";
  /** Current classes in, out of `total` (past classes come after). */
  done: number;
  total: number;
  assignments: number;
  error: string | null;
  /** The class list is in (counts are real). */
  listed: boolean;
};

const log = (userId: string, step: string, extra: Record<string, unknown> = {}) => {
  console.log(`[connect] ${step} ${JSON.stringify({ user: userId, ...extra })}`);
};

async function latest(userId: string) {
  return prisma.syncLog.findFirst({
    where: { userId, status: { in: Object.values(IMPORT) }, startedAt: { gte: new Date(Date.now() - MAX_AGE_MS) } },
    orderBy: { startedAt: "desc" },
  });
}

/** The order classes come in: current first, then past. */
async function importOrder(userId: string) {
  return prisma.course.findMany({ where: { userId }, orderBy: [{ isActive: "desc" }, { canvasId: "asc" }], select: { id: true, canvasId: true, isActive: true } });
}

/** A new key was saved: start a fresh import (any older one is dropped). */
export async function beginCanvasImport(userId: string) {
  await prisma.syncLog.updateMany({ where: { userId, status: IMPORT.running }, data: { status: IMPORT.failed, errorMessage: "Replaced by a new connect" } });
  const row = await prisma.syncLog.create({ data: { userId, status: IMPORT.running, created: 0, assignmentsFound: 0, finishedAt: new Date() } });
  await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncStatus: "running", lastSyncError: null } }).catch(() => {});
  log(userId, "import_started");
  return row.id;
}

export async function canvasImportStatus(userId: string): Promise<ImportStatus> {
  const row = await latest(userId);
  if (!row) return { state: "none", done: 0, total: 0, assignments: 0, error: null, listed: false };
  const listed = row.coursesFound != null;
  let total = 0;
  let done = 0;
  if (listed) {
    // Current classes come first in the order, so the cursor counts them.
    total = await prisma.course.count({ where: { userId, isActive: true } });
    done = Math.min(total, row.created ?? 0);
  }
  const state = row.status === IMPORT.done ? "done" : row.status === IMPORT.failed ? "error" : "importing";
  return { state, done: state === "done" ? total : done, total, assignments: row.assignmentsFound ?? 0, error: state === "error" ? row.errorMessage : null, listed };
}

/** A step lost its connection or Canvas refused the key: the import stops
 * here with a message the student can act on. */
async function fail(userId: string, id: string, message: string) {
  await prisma.syncLog.update({ where: { id }, data: { status: IMPORT.failed, errorMessage: message, finishedAt: new Date() } });
  await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncStatus: "error", lastSyncError: message } }).catch(() => {});
  log(userId, "import_failed", { message });
}

/**
 * Runs import steps until the import is done or `budgetMs` is used up, and
 * returns where it stands. Safe to call from several places at once: a step
 * only runs for whoever holds the lease. `finished` is true for the call
 * that completed the import (it should start the rest of the sync).
 */
export async function runCanvasImport(userId: string, { budgetMs = 18_000 }: { budgetMs?: number } = {}): Promise<ImportStatus & { finished: boolean; retry?: string }> {
  const started = Date.now();
  let finished = false;
  for (;;) {
    const row = await latest(userId);
    if (!row || row.status !== IMPORT.running) break;
    const now = Date.now();
    const claimed = await prisma.syncLog.updateMany({
      where: { id: row.id, status: IMPORT.running, created: row.created, OR: [{ finishedAt: null }, { finishedAt: { lt: new Date(now) } }] },
      data: { finishedAt: new Date(now + LEASE_MS) },
    });
    if (!claimed.count) break; // another tab or the server has this step
    const release = (data: { coursesFound?: number; created?: number; assignmentsFound?: number } = {}) =>
      prisma.syncLog.update({ where: { id: row.id }, data: { ...data, finishedAt: new Date() } });

    const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
    if (!connection) { await fail(userId, row.id, "Canvas isn't connected."); break; }
    let token: string;
    try {
      token = await getFreshCanvasToken(connection);
    } catch (err) {
      await fail(userId, row.id, err instanceof Error ? err.message : "Your Canvas key stopped working. Connect again.");
      break;
    }

    try {
      if (row.coursesFound == null) {
        // Step 1: the class list.
        const t = Date.now();
        const courses = await fetchCanvasCourses(connection.baseUrl, token);
        await upsertCourses(userId, courses);
        const order = await importOrder(userId);
        await release({ coursesFound: order.length });
        log(userId, "import_classes", { classes: order.length, current: order.filter((c) => c.isActive).length, ms: Date.now() - t });
      } else {
        // Then a few classes' assignments at a time.
        const order = await importOrder(userId);
        const cursor = row.created ?? 0;
        const batch = order.slice(cursor, cursor + PER_STEP);
        if (!batch.length) {
          await prisma.syncLog.update({ where: { id: row.id }, data: { status: IMPORT.done, finishedAt: new Date(), coursesFound: order.length } });
          await prisma.canvasConnection.update({ where: { userId }, data: { lastSyncedAt: new Date(), lastSyncStatus: "success", lastSyncError: null } });
          log(userId, "import_done", { classes: order.length, assignments: row.assignmentsFound ?? 0, ms: Date.now() - row.startedAt.getTime() });
          finished = true;
          break;
        }
        const t = Date.now();
        const map = new Map(batch.map((c) => [Number(c.canvasId), c.id]));
        const r = await upsertAssignmentsForCourses(userId, map, [...map.keys()], (id) => fetchCanvasAssignments(connection.baseUrl, token, id), PER_STEP);
        // A class Canvas wouldn't answer for (a closed class, a passing
        // error) is left for the regular sync rather than holding up the rest.
        await release({ created: cursor + batch.length, assignmentsFound: (row.assignmentsFound ?? 0) + r.assignmentsFound });
        log(userId, "import_step", { from: cursor, to: cursor + batch.length, of: order.length, assignments: r.assignmentsFound, failed: r.failed.length, ms: Date.now() - t });
      }
    } catch (err) {
      const status = err instanceof CanvasApiError ? err.status : undefined;
      const message = err instanceof Error ? err.message : "Canvas didn't answer.";
      if (status === 401) { await fail(userId, row.id, "Canvas turned down the key. Connect again to make a new one."); break; }
      // Anything else (busy, slow, a blip) is worth another try: hand the
      // step back and say so; the caller waits a moment and tries again.
      await release();
      log(userId, "import_retry", { message });
      return { ...(await canvasImportStatus(userId)), finished: false, retry: message };
    }
    // Leave room for one more step inside the budget.
    if (Date.now() - started > budgetMs) break;
  }
  return { ...(await canvasImportStatus(userId)), finished };
}

/** After the import: everything around the work (announcements, inbox,
 * events, people, files…), without fetching the assignments again. */
export async function finishCanvasImport(userId: string) {
  const t = Date.now();
  const r = await syncCanvasForUser(userId, { assignments: false });
  log(userId, "import_extras", { status: r.status, ms: Date.now() - t });
}
