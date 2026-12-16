"use client";
/*
 * Every scan, kept on this device (IndexedDB): the PDF, a first-page
 * thumbnail, what it was for and where it went. The Scans page lists them.
 * Since 3.23.0 each one is also backed up to the student's account
 * (lib/scan/backup.ts), so it's on every device they sign in on; a scan
 * from another device shows here first and its PDF downloads when opened.
 * Signing out clears this device's copies (lib/offline-data.ts).
 */
import { useSyncExternalStore } from "react";

export type ScanRecord = {
  id: string;
  name: string;
  createdAt: number;
  pages: number;
  size: number;
  assignmentId?: string | null;
  assignmentName?: string | null;
  courseName?: string | null;
  /** Where it went: kept only here, turned in, or saved to Canvas files. */
  status: "kept" | "turned-in" | "saved";
  /** Null: backed up from another device and not downloaded here yet. */
  pdf: Blob | null;
  thumb: Blob | null;
  /** Account backup: saved, on its way, or only here (not yet / failed). */
  backup?: "saved" | "uploading" | "local";
  backupError?: string | null;
  /** Whose account it backs up to (a shared computer never mixes them). */
  userId?: string | null;
};
export type ScanSummary = Omit<ScanRecord, "pdf"> & { onDevice: boolean };

const DB = "docket-scans";
const STORE = "scans";
const EVENT = "docket:scans-changed";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: "id" }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const changed = () => { version++; window.dispatchEvent(new Event(EVENT)); try { new BroadcastChannel(DB).postMessage(1); } catch { /* old browser */ } };

type Hooks = { saved?: (id: string) => void; updated?: (id: string, patch: { name?: string; status?: ScanRecord["status"] }) => void; deleted?: (id: string) => void };
let hooks: Hooks = {};
/** lib/scan/backup.ts listens here to keep the account copy in step. */
export function onScanChanges(h: Hooks) { hooks = h; }

export async function saveScan(r: Omit<ScanRecord, "id" | "createdAt" | "status"> & { status?: ScanRecord["status"] }): Promise<string> {
  const id = crypto.randomUUID();
  await run("readwrite", (s) => s.put({ ...r, id, createdAt: Date.now(), status: r.status ?? "kept", backup: "local" } satisfies ScanRecord));
  changed();
  hooks.saved?.(id);
  return id;
}

export async function updateScan(id: string, patch: Partial<Pick<ScanRecord, "name" | "status">>): Promise<void> {
  if (!(await patchScan(id, patch))) return;
  hooks.updated?.(id, patch);
}

/** Change this device's copy only (no account sync). */
export async function patchScan(id: string, patch: Partial<Omit<ScanRecord, "id">>): Promise<boolean> {
  const cur = await run<ScanRecord | undefined>("readonly", (s) => s.get(id));
  if (!cur) return false;
  await run("readwrite", (s) => s.put({ ...cur, ...patch }));
  changed();
  return true;
}

/** Add or replace a whole record (a scan backed up from another device). */
export async function putScan(r: ScanRecord): Promise<void> {
  await run("readwrite", (s) => s.put(r));
  changed();
}

/** Every record, PDFs included (backup sync). */
export async function allScans(): Promise<ScanRecord[]> {
  return run<ScanRecord[]>("readonly", (s) => s.getAll());
}

export async function getScan(id: string): Promise<ScanRecord | null> {
  return (await run<ScanRecord | undefined>("readonly", (s) => s.get(id))) ?? null;
}

/** Delete here and (through the backup) everywhere. */
export async function deleteScan(id: string): Promise<void> {
  await forgetScan(id);
  hooks.deleted?.(id);
}

/** Delete this device's copy only. */
export async function forgetScan(id: string): Promise<void> {
  await run("readwrite", (s) => s.delete(id));
  changed();
}

/** Newest first, without the PDFs (thumbnails only). */
export async function listScans(): Promise<ScanSummary[]> {
  const all = await run<ScanRecord[]>("readonly", (s) => s.getAll());
  return all.map((r) => {
    const rest: ScanSummary & { pdf?: Blob | null } = { ...r, onDevice: !!r.pdf };
    delete rest.pdf;
    return rest;
  }).sort((a, b) => b.createdAt - a.createdAt);
}

// A tiny store so pages re-render when scans change (here or in another tab).
let version = 0;
let snapshot: { list: ScanSummary[] | null } = { list: null };
function subscribe(cb: () => void) {
  const load = () => {
    const v = version;
    void listScans().then((list) => { if (v === version) { snapshot = { list }; cb(); } }).catch(() => { snapshot = { list: [] }; cb(); });
  };
  const onChange = () => load();
  window.addEventListener(EVENT, onChange);
  let bc: BroadcastChannel | null = null;
  try { bc = new BroadcastChannel(DB); bc.onmessage = () => { version++; load(); }; } catch { /* old browser */ }
  load();
  return () => { window.removeEventListener(EVENT, onChange); bc?.close(); };
}
const serverSnapshot = { list: null };
/** The scans on this device, newest first; null while loading. */
export function useScans(): ScanSummary[] | null {
  return useSyncExternalStore(subscribe, () => snapshot, () => serverSnapshot).list;
}
