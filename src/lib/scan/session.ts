"use client";
/*
 * The scan in progress, kept on this device page by page (IndexedDB
 * `docket-scan-session`), so nothing is lost if the phone reloads or the
 * tab is killed mid-scan: the next time, "Resume your scan?" brings the
 * pages back. Each page is stored the moment it's taken, as one JPEG plus
 * its corners and turns. Cleared when the scan is saved or discarded, and
 * on sign-out (lib/offline-data.ts).
 */
import type { Quad } from "@/lib/scan/geometry";
import type { ScanFilter } from "@/lib/scan/enhance";

export const SESSION_DB = "docket-scan-session";
/** Set by ScanRecovery before it opens the scanner again after a crash. */
export const RESUME_KEY = "docket-scan-resume";
/** Fired when Resume is tapped on the page the scan was made on (no navigation). */
export const RESUME_EVENT = "docket:scan-resume";
const META = "meta";
const PAGES = "pages";

export type SessionMeta = {
  title: string;
  startedAt: number;
  updatedAt: number;
  filter: ScanFilter;
  shadows: number;
  /** The scanner is on screen. Still true after a reload = it was cut off. */
  open: boolean;
  /** Where the scan was made, to go back there on resume. */
  path: string;
  assignmentId?: string | null;
  assignmentName?: string | null;
  /** What it was doing last (for the crash log). */
  stage?: string;
  /** The cut-off was already reported. */
  reported?: boolean;
};

export type SessionPage = {
  id: number;
  order: number;
  src: Blob;
  w: number;
  h: number;
  quad: Quad | null;
  found: boolean;
  turns: number;
};

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SESSION_DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(META);
      req.result.createObjectStore(PAGES, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// One connection for the scan, opened on first use.
let db: Promise<IDBDatabase> | null = null;
const conn = () => (db ??= open().then((d) => { d.onclose = () => { db = null; }; d.onversionchange = () => { d.close(); db = null; }; return d; }).catch((e) => { db = null; throw e; }));

async function tx<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const d = await conn();
  return new Promise<T | undefined>((resolve, reject) => {
    const t = d.transaction(stores, mode);
    const req = fn(t);
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

// Writes run in order, and a failure (private mode, full disk) never breaks the scan.
let chain: Promise<unknown> = Promise.resolve();
const queue = (fn: () => Promise<unknown>) => { chain = chain.then(fn).catch(() => null); return chain; };

export const readMeta = () => tx<SessionMeta>([META], "readonly", (t) => t.objectStore(META).get("current")).then((m) => m ?? null).catch(() => null);

export function writeMeta(patch: Partial<SessionMeta> & { title?: string }) {
  return queue(async () => {
    const cur = await readMeta();
    const next: SessionMeta = {
      title: "Scan", startedAt: Date.now(), filter: "color", shadows: 1, open: true, path: typeof location !== "undefined" ? location.pathname : "/",
      ...cur, ...patch, updatedAt: Date.now(),
    } as SessionMeta;
    await tx([META], "readwrite", (t) => t.objectStore(META).put(next, "current"));
  });
}

export const putPage = (p: SessionPage) => queue(() => tx([PAGES, META], "readwrite", (t) => {
  t.objectStore(PAGES).put(p);
  const m = t.objectStore(META);
  const r = m.get("current");
  r.onsuccess = () => { if (r.result) m.put({ ...r.result, updatedAt: Date.now() }, "current"); };
}));

export const patchPage = (id: number, patch: Partial<Omit<SessionPage, "id" | "src">>) => queue(() => tx([PAGES], "readwrite", (t) => {
  const s = t.objectStore(PAGES);
  const r = s.get(id);
  r.onsuccess = () => { if (r.result) s.put({ ...r.result, ...patch }); };
}));

export const deletePage = (id: number) => queue(() => tx([PAGES], "readwrite", (t) => { t.objectStore(PAGES).delete(id); }));

/** The saved scan, pages in order, or null when there's none. */
export async function readSession(): Promise<{ meta: SessionMeta; pages: SessionPage[] } | null> {
  try {
    await chain;
    const meta = await readMeta();
    if (!meta) return null;
    const pages = ((await tx<SessionPage[]>([PAGES], "readonly", (t) => t.objectStore(PAGES).getAll())) ?? []).sort((a, b) => a.order - b.order);
    return { meta, pages };
  } catch {
    return null;
  }
}

/** The scan was saved or thrown away: forget it. */
export const endSession = () => queue(() => tx([PAGES, META], "readwrite", (t) => { t.objectStore(PAGES).clear(); t.objectStore(META).clear(); }));

/** A scan worth offering to resume: has pages and isn't days old. */
export const resumable = (s: { meta: SessionMeta; pages: SessionPage[] } | null, now = Date.now()) =>
  !!s && s.pages.length > 0 && now - s.meta.updatedAt < 3 * 24 * 3600 * 1000;
