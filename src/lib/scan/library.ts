"use client";
/*
 * Every scan, kept on this device (IndexedDB): the PDF, a first-page
 * thumbnail, what it was for and where it went. The Scans page lists them.
 * Nothing leaves the device unless the student turns it in or saves it to
 * Canvas. Signing out clears it (lib/offline-data.ts).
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
  pdf: Blob;
  thumb: Blob | null;
};
export type ScanSummary = Omit<ScanRecord, "pdf">;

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

export async function saveScan(r: Omit<ScanRecord, "id" | "createdAt" | "status"> & { status?: ScanRecord["status"] }): Promise<string> {
  const id = crypto.randomUUID();
  await run("readwrite", (s) => s.put({ ...r, id, createdAt: Date.now(), status: r.status ?? "kept" } satisfies ScanRecord));
  changed();
  return id;
}

export async function updateScan(id: string, patch: Partial<Pick<ScanRecord, "name" | "status">>): Promise<void> {
  const cur = await run<ScanRecord | undefined>("readonly", (s) => s.get(id));
  if (!cur) return;
  await run("readwrite", (s) => s.put({ ...cur, ...patch }));
  changed();
}

export async function getScan(id: string): Promise<ScanRecord | null> {
  return (await run<ScanRecord | undefined>("readonly", (s) => s.get(id))) ?? null;
}

export async function deleteScan(id: string): Promise<void> {
  await run("readwrite", (s) => s.delete(id));
  changed();
}

/** Newest first, without the PDFs (thumbnails only). */
export async function listScans(): Promise<ScanSummary[]> {
  const all = await run<ScanRecord[]>("readonly", (s) => s.getAll());
  return all.map((r) => {
    const rest: ScanSummary & { pdf?: Blob } = { ...r };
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
