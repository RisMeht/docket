"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Download, Loader2, Plane } from "@/components/icons";
import { buildZip } from "@/lib/zip";
import { cn } from "@/lib/utils";
import type { CourseFileDTO, CoursePageDTO } from "@/lib/types";

const KEY = "docket-kept-classes";
const MAX_FILE = 15 * 1024 * 1024;
const INLINE = /^(application\/pdf|image\/(png|jpe?g|gif|webp)|text\/(plain|csv))/;

function readKept(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string[]>;
  } catch {
    return {};
  }
}

function slug(s: string) {
  return s.replace(/[^\w.\- ]+/g, "_").trim().slice(0, 80) || "class";
}

/**
 * "Take this class with you": save its pages, syllabus and files so they
 * open with no signal, or download everything as one .zip.
 */
export function TakeAlong({ courseId, courseName, files, pages, hasSyllabus }: { courseId: string; courseName: string; files: CourseFileDTO[]; pages: CoursePageDTO[]; hasSyllabus: boolean }) {
  const [kept, setKept] = useState(false);
  const [busy, setBusy] = useState<null | { label: string; pct: number }>(null);

  useEffect(() => {
    const t = setTimeout(() => setKept(!!readKept()[courseId]), 0);
    return () => clearTimeout(t);
  }, [courseId]);

  const canKeep = typeof navigator !== "undefined" && "serviceWorker" in navigator;

  async function keep() {
    const reg = await navigator.serviceWorker?.ready.catch(() => null);
    const sw = reg?.active ?? navigator.serviceWorker?.controller;
    if (!sw) return toast.error("Offline saving needs the installed app or a reload first.");
    const urls = [
      `/api/courses/${courseId}`,
      `/api/courses/${courseId}/pages`,
      `/api/courses/${courseId}/modules`,
      `/api/courses/${courseId}/files`,
      ...pages.map((p) => `/api/courses/${courseId}/pages/${p.id}`),
      ...files.filter((f) => (f.size ?? 0) <= MAX_FILE && INLINE.test(f.contentType ?? "")).flatMap((f) => [`/api/files/${f.canvasId}?mode=info`, `/api/files/${f.canvasId}?mode=raw`]),
    ];
    setBusy({ label: "Saving", pct: 0 });
    await new Promise<void>((resolve) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = (e: MessageEvent<{ done?: number; total?: number; finished?: boolean }>) => {
        if (e.data.total) setBusy({ label: "Saving", pct: Math.round(((e.data.done ?? 0) / e.data.total) * 100) });
        if (e.data.finished) resolve();
      };
      sw.postMessage({ type: "keep", urls }, [ch.port2]);
      setTimeout(resolve, 120_000);
    });
    const all = readKept();
    all[courseId] = urls;
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {}
    setKept(true);
    setBusy(null);
    toast.success(`${courseName} is saved for offline`);
  }

  async function unkeep() {
    const all = readKept();
    const urls = all[courseId] ?? [];
    delete all[courseId];
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {}
    navigator.serviceWorker?.controller?.postMessage({ type: "unkeep", urls });
    setKept(false);
  }

  async function zip() {
    const list = files.filter((f) => (f.size ?? 0) <= 40 * 1024 * 1024).slice(0, 60);
    if (!list.length && !pages.length && !hasSyllabus) return toast.error("Nothing to download yet.");
    const entries: { name: string; data: Uint8Array }[] = [];
    const enc = new TextEncoder();
    const html = (title: string, body: string) => enc.encode(`<!doctype html><meta charset="utf-8"><title>${title.replace(/</g, "&lt;")}</title><body style="font:16px/1.6 system-ui;max-width:720px;margin:2rem auto;padding:0 1rem">${body}</body>`);
    const total = list.length + pages.length + (hasSyllabus ? 1 : 0);
    let done = 0;
    const tick = () => setBusy({ label: "Gathering", pct: Math.round((++done / total) * 100) });
    setBusy({ label: "Gathering", pct: 0 });
    try {
      if (hasSyllabus) {
        const res = await fetch(`/api/courses/${courseId}`);
        const j = (await res.json().catch(() => ({}))) as { syllabusBody?: string | null };
        if (j.syllabusBody) entries.push({ name: "Syllabus.html", data: html("Syllabus", j.syllabusBody) });
        tick();
      }
      for (const p of pages) {
        const res = await fetch(`/api/courses/${courseId}/pages/${p.id}`);
        const j = (await res.json().catch(() => ({}))) as { page?: { body?: string | null } };
        entries.push({ name: `Pages/${p.title}.html`, data: html(p.title, `<h1>${p.title.replace(/</g, "&lt;")}</h1>${j.page?.body ?? p.body ?? ""}`) });
        tick();
      }
      for (const f of list) {
        try {
          const res = await fetch(`/api/files/${f.canvasId}?mode=raw`);
          if (res.ok) entries.push({ name: `Files/${f.displayName}`, data: new Uint8Array(await res.arrayBuffer()) });
        } catch {}
        tick();
      }
      const blob = buildZip(entries);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${slug(courseName)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
      toast.success(`Downloaded ${entries.length} items`);
    } catch {
      toast.error("Couldn't gather everything. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const btn = "flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors disabled:opacity-60";
  return (
    <section className="glass flex flex-col gap-3 rounded-[var(--radius-xl)] p-4 sm:flex-row sm:items-center">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-accent-soft text-accent">
        <Plane className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-foreground">Take this class with you</span>
        <span className="block text-[12.5px] text-foreground-muted">{kept ? "Saved: pages, syllabus and files open without a connection." : "Save it for planes and bad wifi, or download everything as a zip."}</span>
      </span>
      <span className="flex flex-wrap gap-2">
        {canKeep && (
          <button onClick={() => void (kept ? unkeep() : keep())} disabled={!!busy} className={cn(btn, kept ? "bg-success-soft text-success" : "glass-tint text-accent-foreground")}>
            {busy?.label === "Saving" ? <Loader2 className="size-4 animate-spin" /> : kept ? <Check className="size-4" weight="bold" /> : null}
            {busy?.label === "Saving" ? `Saving ${busy.pct}%` : kept ? "Saved offline" : "Save offline"}
          </button>
        )}
        <button onClick={() => void zip()} disabled={!!busy} className={cn(btn, "glass-control text-foreground")}>
          {busy?.label === "Gathering" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          {busy?.label === "Gathering" ? `${busy.pct}%` : "Download all"}
        </button>
      </span>
    </section>
  );
}
