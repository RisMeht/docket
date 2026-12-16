"use client";
/*
 * Scan backups (3.23.0): every scan on this device is also kept with the
 * student's account (api/scans, lib/scan-backup-server.ts), so it's on every
 * device they sign in on. Uploads go in pieces (CHUNK_BYTES each, base64)
 * in the background; a scan that couldn't go up stays "On this device only"
 * with Retry. Deleting deletes everywhere: other devices drop their copy on
 * their next sync, and a delete made offline is remembered and retried so
 * the scan can't come back.
 */
import { allScans, forgetScan, getScan, onScanChanges, patchScan, putScan, type ScanRecord } from "@/lib/scan/library";

const GONE_KEY = "docket-scan-deleted";
let userId: string | null = null;
const inflight = new Map<string, Promise<boolean>>();

const gone = (): string[] => { try { const v = JSON.parse(localStorage.getItem(GONE_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(-200) : []; } catch { return []; } };
const setGone = (ids: string[]) => { try { localStorage.setItem(GONE_KEY, JSON.stringify(ids.slice(-200))); } catch { /* full */ } };

/** Base64 without spreading a huge array into String.fromCharCode. */
export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** A small first-page picture for other devices' Scans grids. */
async function thumbUrl(blob: Blob | null): Promise<string | null> {
  if (!blob) return null;
  try {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, 320 / bmp.width);
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const url = c.toDataURL("image/jpeg", 0.7);
    return url.length < 110_000 ? url : null;
  } catch {
    return null;
  }
}

const mine = (r: ScanRecord) => !r.userId || r.userId === userId;

/** Send one scan up. Resolves true when the account has all of it. */
export function backUpScan(id: string): Promise<boolean> {
  const running = inflight.get(id);
  if (running) return running;
  const job = (async () => {
    const me = userId;
    if (!me) return false;
    const r = await getScan(id);
    if (!r?.pdf || !mine(r)) return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      await patchScan(id, { backup: "local", backupError: "offline" });
      return false;
    }
    await patchScan(id, { backup: "uploading", backupError: null, userId: me });
    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: r.id, name: r.name, pages: r.pages, size: r.pdf.size, assignmentId: r.assignmentId ?? null, assignmentName: r.assignmentName ?? null,
          courseName: r.courseName ?? null, status: r.status, thumb: await thumbUrl(r.thumb), createdAt: new Date(r.createdAt).toISOString(),
        }),
      });
      const begun = (await res.json().catch(() => ({}))) as { chunks?: number; chunkBytes?: number; error?: string };
      if (!res.ok || !begun.chunks || !begun.chunkBytes) {
        await patchScan(id, { backup: "local", backupError: begun.error ?? "Couldn't back it up." });
        return false;
      }
      const bytes = new Uint8Array(await r.pdf.arrayBuffer());
      for (let i = 0; i < begun.chunks; i++) {
        const data = toBase64(bytes.subarray(i * begun.chunkBytes, (i + 1) * begun.chunkBytes));
        let ok = false;
        for (let attempt = 0; attempt < 3 && !ok; attempt++) {
          const put = await fetch(`/api/scans/${id}/chunk/${i}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) }).catch(() => null);
          ok = !!put?.ok;
          if (!ok && put && put.status >= 400 && put.status < 500 && put.status !== 408 && put.status !== 429) break;
          if (!ok) await new Promise((w) => setTimeout(w, 800 * (attempt + 1)));
        }
        if (!ok) throw new Error("chunk");
      }
      // Deleted while it was going up: take the account copy back down.
      const now = await getScan(id);
      if (!now) { void fetch(`/api/scans/${id}`, { method: "DELETE" }).catch(() => {}); return false; }
      // Renamed or turned in while it was going up.
      if (now.name !== r.name || now.status !== r.status) {
        await fetch(`/api/scans/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: now.name, status: now.status }) }).catch(() => {});
      }
      await patchScan(id, { backup: "saved", backupError: null });
      return true;
    } catch {
      await patchScan(id, { backup: "local", backupError: navigator.onLine === false ? "offline" : "Couldn't back it up." });
      return false;
    }
  })().finally(() => inflight.delete(id));
  inflight.set(id, job);
  return job;
}

type Remote = {
  id: string; name: string; pages: number; size: number; chunks: number; assignmentId: string | null; assignmentName: string | null;
  courseName: string | null; status: string; thumb: string | null; complete: boolean; createdAt: string;
};

let syncing: Promise<void> | null = null;
/** Bring this device and the account into step (both ways). */
export function syncScans(): Promise<void> {
  syncing ??= (async () => {
    const me = userId;
    if (!me || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
    // Deletes that couldn't reach the account before.
    const pending = gone();
    const left: string[] = [];
    for (const id of pending) {
      const r = await fetch(`/api/scans/${id}`, { method: "DELETE" }).catch(() => null);
      if (!r?.ok) left.push(id);
    }
    setGone(left);
    const res = await fetch("/api/scans").catch(() => null);
    if (!res?.ok) return;
    const { scans } = (await res.json()) as { scans: Remote[] };
    if (userId !== me) return;
    const remote = new Map(scans.filter((s) => s.complete).map((s) => [s.id, s]));
    const skip = new Set(left);
    const local = await allScans();
    const here = new Set(local.map((r) => r.id));
    for (const r of local) {
      if (!mine(r)) continue;
      const m = remote.get(r.id);
      if (r.backup === "saved" && !m) {
        await forgetScan(r.id); // deleted on another device
      } else if (m) {
        const status = (["kept", "turned-in", "saved"].includes(m.status) ? m.status : r.status) as ScanRecord["status"];
        if (r.backup !== "saved" || r.name !== m.name || r.status !== status) await patchScan(r.id, { backup: "saved", backupError: null, userId: me, name: m.name, status });
      } else if (r.pdf && r.backup !== "uploading") {
        void backUpScan(r.id);
      } else if (r.pdf && r.backup === "uploading" && !inflight.has(r.id)) {
        void backUpScan(r.id); // cut off last time
      }
    }
    for (const m of remote.values()) {
      if (here.has(m.id) || skip.has(m.id)) continue;
      let thumb: Blob | null = null;
      if (m.thumb) thumb = await fetch(m.thumb).then((x) => x.blob()).catch(() => null);
      await putScan({
        id: m.id, name: m.name, createdAt: Date.parse(m.createdAt) || Date.now(), pages: m.pages, size: m.size,
        assignmentId: m.assignmentId, assignmentName: m.assignmentName, courseName: m.courseName,
        status: (["kept", "turned-in", "saved"].includes(m.status) ? m.status : "kept") as ScanRecord["status"],
        pdf: null, thumb, backup: "saved", backupError: null, userId: me,
      });
    }
  })().catch(() => {}).finally(() => { syncing = null; });
  return syncing;
}

/** A scan's PDF, downloading it first if it was backed up from another device. */
export async function scanPdf(id: string, onProgress?: (done: number, of: number) => void): Promise<Blob | null> {
  const r = await getScan(id);
  if (!r) return null;
  if (r.pdf) return r.pdf;
  const res = await fetch("/api/scans");
  if (!res.ok) throw new Error("Couldn't reach your scans. Check your connection.");
  const m = ((await res.json()) as { scans: Remote[] }).scans.find((s) => s.id === id);
  if (!m?.complete) throw new Error("This scan isn't in your account anymore.");
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let i = 0; i < m.chunks; i++) {
    onProgress?.(i, m.chunks);
    const c = await fetch(`/api/scans/${id}/chunk/${i}`);
    if (!c.ok) throw new Error("Couldn't download it. Try again.");
    parts.push(fromBase64(((await c.json()) as { data: string }).data) as Uint8Array<ArrayBuffer>);
  }
  onProgress?.(m.chunks, m.chunks);
  const pdf = new Blob(parts, { type: "application/pdf" });
  await patchScan(id, { pdf });
  return pdf;
}

/** Called once the signed-in student is known (AppRuntime). */
export function startScanBackup(id: string | null) {
  if (userId === id) return;
  userId = id;
  if (!id) return;
  onScanChanges({
    saved: (sid) => { void backUpScan(sid); },
    updated: (sid, patch) => {
      void getScan(sid).then((r) => {
        if (r?.backup === "saved") void fetch(`/api/scans/${sid}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).catch(() => {});
      });
    },
    deleted: (sid) => {
      void fetch(`/api/scans/${sid}`, { method: "DELETE" }).then((r) => { if (!r.ok) throw new Error(); }).catch(() => setGone([...gone().filter((g) => g !== sid), sid]));
    },
  });
  const later = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 2500));
  later(() => void syncScans(), { timeout: 6000 } as IdleRequestOptions);
  window.addEventListener("online", () => void syncScans());
}
