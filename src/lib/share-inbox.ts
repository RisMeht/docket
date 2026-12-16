"use client";
/*
 * Files shared to Docket from another app (3.23.0). public/sw.js receives
 * the manifest's share_target POST and keeps the files here (IndexedDB
 * "docket-share"), then opens /today?shared=<id>. They stay until the
 * student does something with them or puts them away, so a reload or a
 * sign-in in between doesn't lose them. Older than a day: dropped.
 */
export type SharedFile = { name: string; type: string; size: number; blob: Blob };
export type ShareItem = { id: string; at: number; title: string; text: string; url: string; files: SharedFile[] };

const DB = "docket-share";
const KEEP_MS = 24 * 3600_000;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore("inbox", { keyPath: "id" });
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("inbox", mode);
      const req = fn(tx.objectStore("inbox"));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Shares waiting, newest first (old ones are cleared on the way). */
export async function pendingShares(now = Date.now()): Promise<ShareItem[]> {
  const all = await run<ShareItem[]>("readonly", (s) => s.getAll()).catch(() => [] as ShareItem[]);
  const old = all.filter((x) => now - x.at > KEEP_MS);
  for (const x of old) await removeShare(x.id);
  return all.filter((x) => now - x.at <= KEEP_MS).sort((a, b) => b.at - a.at);
}

export async function getShare(id: string): Promise<ShareItem | null> {
  return (await run<ShareItem | undefined>("readonly", (s) => s.get(id)).catch(() => undefined)) ?? null;
}

export async function removeShare(id: string): Promise<void> {
  await run("readwrite", (s) => s.delete(id)).catch(() => {});
}

export const sharedAsFiles = (item: ShareItem): File[] => item.files.map((f) => new File([f.blob], f.name, { type: f.type || f.blob.type }));

/* Turn in: the sheet opens the assignment and its turn-in panel takes these. */
const handoff = new Map<string, File[]>();
export const HANDOFF_EVENT = "docket:turn-in-files";
export function handFilesTo(assignmentId: string, files: File[]) {
  handoff.set(assignmentId, files);
  window.dispatchEvent(new CustomEvent(HANDOFF_EVENT, { detail: assignmentId }));
}
export function takeHandedFiles(assignmentId: string): File[] | null {
  const f = handoff.get(assignmentId) ?? null;
  handoff.delete(assignmentId);
  return f;
}

/** Assignments a file can be turned in to, soonest due first: upcoming by
 * due date, then past due (most recent first), then those with no date.
 * Done (turned in), excused and locked ones are left out. */
export function turnInChoices<T extends { name: string; course: { name: string }; dueAt: string | null; submissionTypes: string[]; excused: boolean; hidden: boolean; status: string; lockAt: string | null }>(list: T[], query: string, now = Date.now()): T[] {
  const q = query.trim().toLowerCase();
  const open = list.filter((a) =>
    a.submissionTypes.includes("online_upload") && !a.excused && !a.hidden && a.status !== "completed" && a.status !== "excused"
    && !(a.lockAt && Date.parse(a.lockAt) < now)
    && (!q || a.name.toLowerCase().includes(q) || a.course.name.toLowerCase().includes(q)));
  const at = (a: T) => (a.dueAt ? Date.parse(a.dueAt) : NaN);
  const upcoming = open.filter((a) => at(a) >= now).sort((a, b) => at(a) - at(b));
  const past = open.filter((a) => at(a) < now).sort((a, b) => at(b) - at(a));
  const undated = open.filter((a) => Number.isNaN(at(a)));
  return [...upcoming, ...past, ...undated];
}
