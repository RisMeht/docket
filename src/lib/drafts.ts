"use client";

/** Unsent submission drafts, kept in this browser so closing an
 * assignment never loses work: text/link in localStorage, chosen files
 * (Blobs) in IndexedDB. Cleared after a successful submit. */

export interface Draft {
  mode?: string;
  text?: string;
  url?: string;
  updatedAt?: number;
}

const key = (id: string) => `docket-draft:${id}`;

export function loadDraft(id: string): Draft {
  try {
    return JSON.parse(localStorage.getItem(key(id)) ?? "{}") as Draft;
  } catch {
    return {};
  }
}

export function saveDraft(id: string, draft: Draft) {
  try {
    const empty = !draft.text?.trim() && !draft.url?.trim();
    if (empty) localStorage.removeItem(key(id));
    else localStorage.setItem(key(id), JSON.stringify({ ...draft, updatedAt: Date.now() }));
  } catch {
    // storage full or blocked — the in-memory copy still works this session
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("docket-drafts", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadDraftFiles(id: string): Promise<File[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const req = db.transaction("files").objectStore("files").get(id);
      req.onsuccess = () => resolve((req.result as File[] | undefined) ?? []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveDraftFiles(id: string, files: File[]) {
  try {
    const db = await openDb();
    const store = db.transaction("files", "readwrite").objectStore("files");
    if (files.length) store.put(files, id);
    else store.delete(id);
  } catch {
    // ignore — files just won't survive a reload
  }
}

export function clearDraft(id: string) {
  saveDraft(id, {});
  void saveDraftFiles(id, []);
}

export const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
