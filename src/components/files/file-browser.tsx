"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Download, FileText, Folder, Loader2, Plus, Search, Upload, X } from "@/components/icons";
import { openDocketTarget } from "@/components/docket-viewer";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";
import { uploadUserFile } from "@/lib/upload-user-file";
import { CanvasConnectionNotice } from "@/components/canvas-connection-notice";
import { LoadError } from "@/components/load-error";
import { cn } from "@/lib/utils";

type CFolder = { id: number; name: string; full_name?: string; files_count?: number; folders_count?: number };
type CFile = { id: number; display_name: string; size: number | null; "content-type"?: string; updated_at?: string; locked?: boolean; hidden?: boolean };
type Scope = { kind: "course"; canvasId: string } | { kind: "group"; id: string } | { kind: "mine" };

const fmtSize = (n: number | null | undefined) => (n == null ? "" : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");

/**
 * A real folder tree for a class's files or the student's own Files, live
 * from Canvas: breadcrumb, sort, search, multi-select download, and (My
 * Files) upload and new folders.
 */
export function FileBrowser({ scope, color }: { scope: Scope; color: string }) {
  const rootPath = scope.kind === "course" ? `/courses/${scope.canvasId}/folders/root` : scope.kind === "group" ? `/groups/${scope.id}/folders/root` : "/users/self/folders/root";
  const { data: root, error: rootError, status: rootStatus, retry: retryRoot } = useCanvas<CFolder>(rootPath);
  const [trail, setTrail] = useState<CFolder[]>([]);
  const current = trail.length ? trail[trail.length - 1] : root;
  const [sort, setSort] = useState<"name" | "date" | "size">("name");
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const folders = useCanvas<CFolder[]>(current && !term ? `/folders/${current.id}/folders` : null, { per_page: "100" }, { all: true });
  const files = useCanvas<CFile[]>(current && !term ? `/folders/${current.id}/files` : null, { per_page: "100", sort: sort === "date" ? "updated_at" : sort === "size" ? "size" : "name", order: sort === "name" ? "asc" : "desc" }, { all: true });
  const searchPath = scope.kind === "course" ? `/courses/${scope.canvasId}/files` : scope.kind === "group" ? `/groups/${scope.id}/files` : "/users/self/files";
  const found = useCanvas<CFile[]>(term ? searchPath : null, { search_term: term, per_page: "50" });

  const list: CFile[] = term ? (found.data ?? []) : (files.data ?? []);
  const loading = !root ? !rootError : term ? found.loading : folders.loading || files.loading;

  const crumbs = useMemo(() => [{ id: root?.id ?? 0, name: scope.kind === "mine" ? "My files" : "All files" }, ...trail.map((t) => ({ id: t.id, name: t.name }))], [root, trail, scope.kind]);

  function toggle(id: number) {
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function downloadPicked() {
    const ids = [...picked].slice(0, 12);
    ids.forEach((id, i) => setTimeout(() => {
      const a = document.createElement("a");
      a.href = `/api/files/${id}`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }, i * 350));
    setPicked(new Set());
  }

  async function onUpload(fl: FileList | null) {
    if (!fl?.length || !current) return;
    setBusy(true);
    try {
      for (const f of Array.from(fl)) await uploadUserFile(f, { folderId: String(current.id) });
      toast.success(fl.length === 1 ? "Uploaded" : `${fl.length} files uploaded`);
      await files.mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't upload that");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function newFolder() {
    const name = window.prompt("Folder name");
    if (!name?.trim() || !current) return;
    try {
      await canvasWrite("POST", `/folders/${current.id}/folders`, { name: name.trim() });
      await folders.mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't make that folder");
    }
  }

  if (rootStatus === 403 || rootStatus === 404) return <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">Files are turned off here.</p>;
  if (rootStatus === 409) return <CanvasConnectionNotice description="Bring your Canvas files into Docket, then attach them to messages or open them here." />;
  if (rootError) return <LoadError embedded title="Canvas files" description="We couldn’t load the files from Canvas." retry={retryRoot} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="glass-control flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 sm:max-w-sm">
          <Search className="size-4 shrink-0 text-foreground-subtle" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search files" className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle" />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Clear" className="rounded-full p-1 text-foreground-subtle hover:bg-overlay-hover">
              <X className="size-3.5" />
            </button>
          )}
        </label>
        <div className="glass-control flex h-10 items-center rounded-full p-1 text-[13px] font-semibold">
          {(["name", "date", "size"] as const).map((s) => (
            <button key={s} onClick={() => setSort(s)} className={cn("h-8 rounded-full px-3 capitalize transition-colors", sort === s ? "bg-accent-soft text-accent" : "text-foreground-muted hover:text-foreground")}>
              {s === "date" ? "Newest" : s}
            </button>
          ))}
        </div>
        {scope.kind !== "course" && (
          <>
            <button onClick={newFolder} className="glass-control flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-foreground">
              <Plus className="size-4" /> Folder
            </button>
            <button onClick={() => input.current?.click()} disabled={busy} className="glass-tint flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Upload
            </button>
            <input ref={input} type="file" multiple hidden onChange={(e) => void onUpload(e.target.files)} />
          </>
        )}
      </div>

      {!term && (
        <nav aria-label="Folder path" className="glass-text flex w-fit max-w-full flex-wrap items-center gap-1 rounded-full px-3 py-1.5 text-[13px]">
          {crumbs.map((c, i) => (
            <span key={`${c.id}-${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3 text-foreground-subtle" />}
              <button onClick={() => setTrail((t) => t.slice(0, i))} className={cn("max-w-[160px] truncate rounded-md px-1 hover:bg-overlay-hover", i === crumbs.length - 1 ? "font-semibold text-foreground" : "text-foreground-muted")}>
                {c.name}
              </button>
            </span>
          ))}
        </nav>
      )}

      <div className="glass relative overflow-hidden rounded-[var(--radius-xl)]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-foreground-muted">
            <Loader2 className="size-4 animate-spin" /> Loading files
          </div>
        ) : (
          <ul className="flex flex-col gap-px p-1.5">
            {!term &&
              (folders.data ?? []).map((f) => (
                <li key={`d${f.id}`}>
                  <button onClick={() => { setTrail((t) => [...t, f]); setPicked(new Set()); }} className="group flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left transition-colors hover:bg-overlay-hover">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px]" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}>
                      <Folder className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{f.name}</span>
                    <span className="shrink-0 text-[12px] text-foreground-subtle">{f.files_count ?? 0} {f.files_count === 1 ? "file" : "files"}</span>
                    <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />
                  </button>
                </li>
              ))}
            {list.map((f) => {
              const on = picked.has(f.id);
              return (
                <li key={f.id} className={cn("flex items-center gap-1 rounded-[var(--radius-md)] transition-colors hover:bg-overlay-hover", on && "bg-accent-soft")}>
                  <button
                    onClick={() => toggle(f.id)}
                    aria-label={on ? "Unselect" : "Select"}
                    aria-pressed={on}
                    className={cn("ml-1 flex size-5 shrink-0 items-center justify-center rounded-md border text-[11px] transition-colors", on ? "border-accent bg-accent text-accent-foreground" : "border-border-strong text-transparent hover:border-accent")}
                  >
                    ✓
                  </button>
                  <button onClick={() => openDocketTarget({ kind: "file", fileId: String(f.id), name: f.display_name })} className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-overlay-hover text-foreground-muted">
                      <FileText className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] text-foreground">{f.display_name}</span>
                      <span className="block truncate text-[12px] text-foreground-subtle">{[fmtSize(f.size), fmtDate(f.updated_at)].filter(Boolean).join(" · ")}</span>
                    </span>
                  </button>
                  <a href={`/api/files/${f.id}`} aria-label={`Download ${f.display_name}`} className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-subtle hover:bg-overlay-hover hover:text-foreground">
                    <Download className="size-4" />
                  </a>
                </li>
              );
            })}
            {!loading && list.length === 0 && (term || (folders.data ?? []).length === 0) && (
              <li className="px-4 py-10 text-center text-[14px] text-foreground-muted">{term ? `No files match “${term}”.` : "Nothing in this folder yet."}</li>
            )}
          </ul>
        )}
      </div>

      {picked.size > 0 && (
        <div className="glass-control fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-sm items-center gap-3 rounded-full px-4 py-2.5 md:bottom-6">
          <span className="flex-1 text-[14px] font-semibold text-foreground">{picked.size} selected</span>
          <button onClick={() => setPicked(new Set())} className="text-[13px] font-semibold text-foreground-muted">Clear</button>
          <button onClick={downloadPicked} className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground">
            <Download className="size-4" /> Download
          </button>
        </div>
      )}
    </div>
  );
}
