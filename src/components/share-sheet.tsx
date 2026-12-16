"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { GroupedList, GroupedRow } from "@/components/ui/grouped-list";
import { IconTile } from "@/components/settings/grouped";
import { ChevronRight, FileText, ListPlus, Paperclip, Search, Send } from "@/components/icons";
import { ScanIcon } from "@/components/scan/scan-icon";
import { useAssignments, useMe, useTasks } from "@/lib/hooks";
import { getShare, handFilesTo, pendingShares, removeShare, sharedAsFiles, turnInChoices, type ShareItem } from "@/lib/share-inbox";
import { saveScan } from "@/lib/scan/library";
import { draftFromShare, setQuickAddDraft } from "@/lib/quick-add-draft";
import { openAssignment } from "@/lib/open-item";
import { openUi } from "@/lib/ui-bus";
import { formatBytes } from "@/components/assignment/submit-panel";
import { MAX_SCAN_PDF } from "@/lib/scan/files";

/**
 * Share to Docket (3.23.0). Files shared from another app (Android, Chrome
 * and Edge on computers; public/sw.js keeps them) open this sheet: turn them
 * in to an assignment (the assignment opens with the files in its turn-in
 * panel, which checks types and size, asks before sending, shows progress
 * and retries), attach them to a task (kept in Scans and linked on the
 * task), save them to Scans, or start a new task.
 */
type Step = "choose" | "assignment" | "task";
const isPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isImage = (f: File) => f.type.startsWith("image/") || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name);

/** PDFs and pictures as scans: pictures become one PDF; each PDF stays its own. */
async function keepAsScans(files: File[], name: string): Promise<{ ids: string[]; names: string[]; skipped: number }> {
  const images = files.filter(isImage);
  const pdfs = files.filter(isPdf);
  const ids: string[] = [];
  const names: string[] = [];
  if (images.length) {
    const { imagesToPdf } = await import("@/lib/images-to-pdf");
    const pdf = await imagesToPdf(images, name);
    if (pdf.size <= MAX_SCAN_PDF) {
      ids.push(await saveScan({ name: pdf.name, pages: images.length, size: pdf.size, pdf, thumb: images[0], assignmentId: null, assignmentName: null, courseName: null }));
      names.push(pdf.name);
    }
  }
  for (const f of pdfs) {
    if (f.size > MAX_SCAN_PDF) continue;
    ids.push(await saveScan({ name: f.name, pages: 0, size: f.size, pdf: f, thumb: null, assignmentId: null, assignmentName: null, courseName: null }));
    names.push(f.name);
  }
  return { ids, names, skipped: files.length - images.length - pdfs.length + (ids.length ? 0 : images.length + pdfs.length) };
}

export function ShareSheet() {
  const [item, setItem] = useState<ShareItem | null>(null);
  const [step, setStep] = useState<Step>("choose");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { data: me } = useMe();
  const connected = !!me?.canvasConnection;
  const { assignments } = useAssignments();
  const { tasks, mutate: mutateTasks } = useTasks();

  // ?shared=<id> from the service worker; otherwise a share still waiting
  // from before a reload or a sign-in.
  useEffect(() => {
    const url = new URL(window.location.href);
    const id = url.searchParams.get("shared");
    if (id) {
      url.searchParams.delete("shared");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }
    if (id === "lost") {
      window.setTimeout(() => toast.error("Docket wasn't ready to keep that file. Share it again."), 600);
      return;
    }
    let live = true;
    void (id ? getShare(id) : pendingShares().then((l) => l[0] ?? null)).then((found) => {
      if (live && found?.files.length) { setStep("choose"); setItem(found); }
    });
    return () => { live = false; };
  }, []);

  const files = useMemo(() => (item ? sharedAsFiles(item) : []), [item]);
  const keepable = files.filter((f) => isPdf(f) || isImage(f));
  const baseName = (item?.title || files[0]?.name || "Shared").replace(/\.[a-z0-9]+$/i, "");
  const choices = useMemo(() => turnInChoices(assignments, query), [assignments, query]);
  const openTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => !t.completed && (!q || t.title.toLowerCase().includes(q)))
      .sort((a, b) => (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity)).slice(0, 50);
  }, [tasks, query]);

  const done = async () => {
    if (item) await removeShare(item.id);
    setItem(null);
  };
  const go = (s: Step) => { setQuery(""); setStep(s); };

  async function turnIn(assignmentId: string) {
    handFilesTo(assignmentId, files);
    await done();
    openAssignment(assignmentId);
  }

  async function attach(taskId: string, title: string) {
    setBusy(true);
    try {
      const kept = await keepAsScans(keepable, baseName);
      if (!kept.ids.length) { toast.error("Couldn't keep those files. PDFs and pictures up to 10 MB work."); return; }
      const task = tasks.find((t) => t.id === taskId);
      const links = [...(task?.links ?? []), ...kept.ids.map((id, i) => ({ id: crypto.randomUUID(), url: `${window.location.origin}/scans?open=${id}`, title: kept.names[i] }))].slice(0, 20);
      const res = await fetch(`/api/tasks/${taskId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ links }) });
      if (!res.ok) throw new Error();
      void mutateTasks();
      toast.success(`Attached to ${title}`, { description: "Kept in Scans, on all your devices." });
      await done();
    } catch {
      toast.error("Couldn't attach it. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function toScans() {
    setBusy(true);
    try {
      const kept = await keepAsScans(keepable, baseName);
      if (!kept.ids.length) { toast.error("Couldn't save those. PDFs and pictures up to 10 MB work."); return; }
      toast.success(kept.ids.length === 1 ? "Saved to Scans" : `${kept.ids.length} saved to Scans`, { action: { label: "Open Scans", onClick: () => router.push("/scans") } });
      await done();
    } finally {
      setBusy(false);
    }
  }

  async function newTask() {
    const d = draftFromShare({ title: item?.title || baseName, text: item?.text || null, url: item?.url || null }) ?? draftFromShare({ title: baseName, text: null, url: null });
    if (d) setQuickAddDraft(d);
    await done();
    window.setTimeout(() => openUi("new-task"), 250);
  }

  const due = (iso: string | null) => (iso ? DateTime.fromISO(iso).toRelative({ style: "short" }) ?? "" : "No due date");

  return (
    <Dialog open={!!item} onOpenChange={(o) => { if (!o) setItem(null); }}>
      <DialogContent className="max-w-md">
        <DialogTitle>{step === "assignment" ? "Turn in to…" : step === "task" ? "Attach to…" : "Share to Docket"}</DialogTitle>
        <DialogDescription>
          {files.length === 1 ? `${files[0].name} · ${formatBytes(files[0].size)}` : `${files.length} files · ${formatBytes(files.reduce((n, f) => n + f.size, 0))}`}
        </DialogDescription>

        {step === "choose" && (
          <>
            {files.length > 1 && (
              <ul className="mt-3 flex flex-col gap-1 text-[13px] text-foreground-muted">
                {files.slice(0, 3).map((f, i) => <li key={i} className="flex min-w-0 items-center gap-2"><FileText className="size-3.5 shrink-0 text-foreground-subtle" /><span className="truncate">{f.name}</span></li>)}
                {files.length > 3 && <li className="pl-5.5">and {files.length - 3} more</li>}
              </ul>
            )}
            <GroupedList className="-mx-1 mt-4">
              {connected && (
                <GroupedRow icon={<IconTile icon={Send} color="#007AFF" />} title="Turn in to an assignment" subtitle="You check it before it goes to Canvas" trailing={<ChevronRight className="size-3.5 shrink-0 text-foreground-subtle" weight="bold" />} onClick={() => go("assignment")} />
              )}
              {keepable.length > 0 && (
                <GroupedRow icon={<IconTile icon={Paperclip} color="#F5A524" />} title="Attach to a task" subtitle="Kept in Scans, linked on the task" trailing={<ChevronRight className="size-3.5 shrink-0 text-foreground-subtle" weight="bold" />} onClick={() => go("task")} />
              )}
              {keepable.length > 0 && (
                <GroupedRow icon={<IconTile icon={ScanIcon} color="#30A46C" />} title="Save to Scans" subtitle={keepable.length < files.length ? "PDFs and pictures only" : "On all your devices"} onClick={() => void toScans()} />
              )}
              <GroupedRow icon={<IconTile icon={ListPlus} color="#8E4EC6" />} title="New task" subtitle="Named after what you shared" onClick={() => void newTask()} />
            </GroupedList>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => void done()} className="h-10 rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">Not now</button>
            </div>
          </>
        )}

        {step !== "choose" && (
          <>
            <label className="mt-4 flex h-11 items-center gap-2 rounded-full border border-border bg-surface/60 px-4 focus-within:border-accent">
              <Search className="size-4 shrink-0 text-foreground-subtle" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={step === "assignment" ? "Search assignments" : "Search tasks"} className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-foreground-subtle" />
            </label>
            <div className="mt-3 max-h-[50dvh] overflow-y-auto overscroll-contain">
              <GroupedList className="-mx-1">
                {step === "assignment" && (choices.length ? choices.slice(0, 60).map((a) => (
                  <GroupedRow key={a.id} icon={<span className="size-2.5 shrink-0 rounded-full" style={{ background: a.course.color }} />} title={a.name} subtitle={a.course.name} detail={due(a.dueAt)} onClick={() => void turnIn(a.id)} />
                )) : <p className="px-3 py-6 text-center text-[14px] text-foreground-muted">{query ? "Nothing matches." : "No assignments take a file right now."}</p>)}
                {step === "task" && (openTasks.length ? openTasks.map((t) => (
                  <GroupedRow key={t.id} icon={<IconTile icon={Paperclip} color="#F5A524" />} title={t.title} detail={t.dueAt ? due(t.dueAt) : undefined} onClick={() => { if (!busy) void attach(t.id, t.title); }} />
                )) : <p className="px-3 py-6 text-center text-[14px] text-foreground-muted">{query ? "Nothing matches." : "No open tasks. Make a new one instead."}</p>)}
              </GroupedList>
            </div>
            <div className="mt-4 flex justify-between">
              <button type="button" onClick={() => go("choose")} className="h-10 rounded-full px-4 text-[14px] font-semibold text-foreground-muted hover:bg-overlay-hover">Back</button>
              {busy && <span className="self-center text-[13px] text-foreground-muted">Saving…</span>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
