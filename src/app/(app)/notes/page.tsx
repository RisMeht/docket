"use client";

import { useLastDefined } from "@/lib/use-last-defined";
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Plus, Pin, StickyNote, Trash2, Search, X, Check, Loader2, PenLine } from "@/components/icons";
import { DateTime } from "luxon";
import { useRouter, useSearchParams } from "next/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AnimatePresence, motion } from "framer-motion";
import { PageHeading } from "@/components/page-heading";
import { useNotes, useCourses } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { CourseDTO, NoteDTO } from "@/lib/types";

type Editing = NoteDTO | "new" | null;

const EASE = [0.32, 0.72, 0, 1] as const;
const PILL = { type: "spring", stiffness: 420, damping: 34 } as const;

/** Wide screens get the two-pane notes layout; phones keep list → sheet. */
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true
  );
}

export default function NotesPage() {
  return (
    <Suspense>
      <NotesView />
    </Suspense>
  );
}

function NotesView() {
  const { notes, isLoading, mutate } = useNotes();
  const { courses: allCourses } = useCourses();
  // Only current classes are offered when filing a note.
  const courses = allCourses.filter((c) => c.isActive && !c.archived);
  const wide = useWide();
  const [editing, setEditing] = useState<Editing>(null);
  const [query, setQuery] = useState("");
  const [classFilter, setClassFilter] = useState<string | null>(null);
  // Wide layout: which note is open beside the list. `editorKey` only
  // changes when you pick a different note, so a brand-new note keeps its
  // editor (and your cursor) when it gets its id.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState<string>("none");
  // Each new note gets a draft number. Its row in the list keeps the draft's
  // key after it's saved, so the "New note" row simply fills in rather than
  // being swapped for a fresh one.
  const [draftN, setDraftN] = useState(0);
  const [draftKeys, setDraftKeys] = useState<Record<string, string>>({});
  // Phones: the note a new-note sheet has just created, for pin/delete.
  const [createdId, setCreatedId] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      notes.filter(
        (n) =>
          (!classFilter || n.courseId === classFilter) &&
          (!q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q) || (n.course?.name ?? "").toLowerCase().includes(q))
      ),
    [notes, q, classFilter]
  );
  const pinned = shown.filter((n) => n.pinned);
  const rest = shown.filter((n) => !n.pinned);
  const noteClasses = courses.filter((c) => notes.some((n) => n.courseId === c.id));

  // On wide screens, something is always open: the first note by default.
  const firstId = pinned[0]?.id ?? rest[0]?.id ?? null;
  const isNew = editorKey.startsWith("new");
  const activeId = isNew ? selectedId : (selectedId ?? firstId);
  const activeNote = activeId ? (notes.find((n) => n.id === activeId) ?? null) : null;
  const activeKey = isNew ? editorKey : (activeNote?.id ?? "none");
  const draftKey = `draft-${draftN}`;
  // Kept until the saved note is in the list, so the row never blinks out.
  const showDraft = wide && isNew && (!selectedId || !notes.some((n) => n.id === selectedId));

  function open(n: NoteDTO) {
    if (wide) {
      setSelectedId(n.id);
      setEditorKey(n.id);
    } else setEditing(n);
  }
  function startNew() {
    if (wide && isNew && !selectedId) return; // already on a blank note
    const n = draftN + 1;
    setDraftN(n);
    if (wide) {
      setSelectedId(null);
      setEditorKey(`new-${n}`);
    } else {
      setCreatedId(null);
      setEditing("new");
    }
  }
  function created(id: string) {
    setDraftKeys((k) => ({ ...k, [id]: draftKey }));
    if (wide) setSelectedId(id);
    else setCreatedId(id);
  }

  // Links like /notes?note=… or /notes?new=1 (the assistant uses them)
  // open that note, or a blank one, once the list has loaded.
  const searchParams = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    const id = searchParams.get("note");
    const fresh = searchParams.get("new");
    if (isLoading || (!id && !fresh)) return;
    const t = setTimeout(() => {
      const n = id ? notes.find((x) => x.id === id) : null;
      if (n) open(n);
      else if (fresh) startNew();
      router.replace("/notes", { scroll: false });
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, isLoading]);

  async function togglePin(note: NoteDTO) {
    mutate((d) => (d ? { notes: d.notes.map((n) => (n.id === note.id ? { ...n, pinned: !n.pinned } : n)) } : d), { revalidate: false });
    await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !note.pinned }),
    });
    mutate();
  }

  async function deleteNote(id: string) {
    setEditing(null);
    if (selectedId === id || activeId === id) {
      const next = [...pinned, ...rest].find((n) => n.id !== id);
      setSelectedId(next?.id ?? null);
      setEditorKey(next?.id ?? "none");
    }
    mutate((d) => (d ? { notes: d.notes.filter((n) => n.id !== id) } : d), { revalidate: false });
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
    mutate();
  }

  const list = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2.5 border-b border-border p-3">
        <div className="flex items-center gap-2">
          <label className="glass-field flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full px-3">
            <Search className="size-3.5 shrink-0 text-foreground-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-foreground-subtle"
            />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Clear search" className="rounded-full p-0.5 text-foreground-subtle hover:text-foreground">
                <X className="size-3.5" />
              </button>
            )}
          </label>
          <button
            onClick={startNew}
            aria-label="New note"
            title="New note"
            className="glass-tint relative flex size-9 shrink-0 items-center justify-center rounded-full text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-90"
          >
            {/* A ripple bursts out and the plus spins each time you start one. */}
            <span key={`burst-${draftN}`} aria-hidden className={cn("pointer-events-none absolute inset-0 rounded-full", draftN > 0 && "note-burst")} />
            <motion.span key={`plus-${draftN}`} initial={draftN > 0 ? { rotate: -90, scale: 0.6 } : false} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16 }} className="flex">
              <Plus className="size-4" strokeWidth={2.5} />
            </motion.span>
          </button>
        </div>
        {noteClasses.length > 0 && (
          <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none]">
            {[{ id: null as string | null, label: "All", color: undefined as string | undefined }, ...noteClasses.map((c) => ({ id: c.id as string | null, label: c.courseCode ?? c.name, color: c.color as string | undefined }))].map((c) => {
              const on = classFilter === c.id;
              return (
                <button
                  key={c.id ?? "all"}
                  onClick={() => setClassFilter(c.id)}
                  className={cn(
                    "relative flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors duration-300",
                    on ? "text-background" : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground"
                  )}
                >
                  {on && <motion.span layoutId="notes-filter-pill" className="absolute inset-0 rounded-full bg-foreground" transition={PILL} />}
                  {c.color && <span className="relative size-1.5 rounded-full" style={{ background: c.color }} />}
                  <span className="relative">{c.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {shown.length === 0 && !showDraft ? (
          <p className="px-4 py-10 text-center text-[13px] text-foreground-subtle">{q ? `No notes match “${query.trim()}”.` : "No notes here yet."}</p>
        ) : (
          <NoteList pinned={pinned} rest={rest} draftKey={showDraft ? draftKey : null} keys={draftKeys} activeId={wide ? activeId : null} onOpen={open} />
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-6 pt-6 md:px-8 md:pt-8">
      <PageHeading
        eyebrow={`${notes.length} ${notes.length === 1 ? "note" : "notes"}`}
        title="Notes"
        subtitle={<p>Your own notes, saved as you type. File them under a class if you like.</p>}
        actions={
          <button
            onClick={startNew}
            className="glass-tint flex h-10 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.97]"
          >
            <Plus className="size-4" /> New note
          </button>
        }
      />

      {isLoading ? (
        <div className="mt-5 h-[60vh] animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
      ) : notes.length === 0 && !isNew ? (
        <div className="glass mt-5 flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] px-6 py-20 text-center">
          <span className="flex size-14 items-center justify-center rounded-[18px] bg-accent-soft text-accent">
            <StickyNote className="size-6" />
          </span>
          <span className="text-[18px] font-semibold text-foreground">No notes yet</span>
          <span className="max-w-sm text-[13.5px] leading-relaxed text-foreground-muted">
            Reading notes, exam prep, anything worth remembering. Start one and it saves as you type.
          </span>
          <button
            onClick={startNew}
            className="glass-tint mt-2 flex h-11 items-center gap-2 rounded-full px-6 text-[14.5px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.97]"
          >
            <Plus className="size-4" /> Write your first note
          </button>
        </div>
      ) : wide ? (
        // Two panes: the list, and the open note right beside it.
        <div className="glass relative mt-5 grid h-[max(520px,calc(100dvh-270px))] grid-cols-[300px_minmax(0,1fr)] overflow-hidden rounded-[var(--radius-xl)]">
          <div className="flex min-h-0 flex-col border-r border-border">{list}</div>
          <div className="flex min-h-0 flex-col">
            {activeKey === "none" ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-[13.5px] text-foreground-subtle">
                <StickyNote className="size-6" />
                Pick a note, or start a new one.
              </div>
            ) : (
              <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeKey}
                // A new note swings in like a turned page; opening an
                // existing one just settles into place.
                initial={activeKey.startsWith("new-") ? { opacity: 0, x: 36, rotateY: -14, scale: 0.97 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, x: 0, y: 0, rotateY: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }}
                transition={activeKey.startsWith("new-") ? { type: "spring", stiffness: 240, damping: 24 } : { duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
                style={{ transformPerspective: 1400, transformOrigin: "0% 50%" }}
                className="flex min-h-0 flex-1 flex-col"
              >
              <EditorBody
                key={activeKey}
                inline
                note={activeNote}
                open
                courses={courses}
                onClose={() => {}}
                onChanged={() => mutate()}
                onCreated={created}
                onDelete={deleteNote}
                onTogglePin={togglePin}
              />
              </motion.div>
              </AnimatePresence>
            )}
          </div>
        </div>
      ) : (
        <div className="glass relative mt-5 flex min-h-[60vh] flex-col overflow-hidden rounded-[var(--radius-xl)]">{list}</div>
      )}

      <NoteEditor
        editing={editing && editing !== "new" ? (notes.find((n) => n.id === editing.id) ?? editing) : editing}
        created={createdId ? (notes.find((n) => n.id === createdId) ?? null) : null}
        courses={courses}
        onClose={() => setEditing(null)}
        onChanged={() => mutate()}
        onCreated={created}
        onDelete={deleteNote}
        onTogglePin={togglePin}
      />
    </div>
  );
}

type Row = { kind: "head"; key: string; label: string } | { kind: "note"; key: string; note: NoteDTO } | { kind: "draft"; key: string };

/** The sidebar list. Everything lives in one animated list — headings,
 * pinned notes, the rest — so pinning a note glides it up into place,
 * new notes slide in and deleted ones fold away. */
function NoteList({
  pinned,
  rest,
  draftKey,
  keys,
  activeId,
  onOpen,
}: {
  pinned: NoteDTO[];
  rest: NoteDTO[];
  draftKey: string | null;
  keys: Record<string, string>;
  activeId: string | null;
  onOpen: (n: NoteDTO) => void;
}) {
  const rows: Row[] = [];
  const note = (n: NoteDTO): Row => ({ kind: "note", key: keys[n.id] ?? n.id, note: n });
  if (pinned.length) rows.push({ kind: "head", key: "h-pinned", label: "Pinned" }, ...pinned.map(note));
  if (pinned.length && (rest.length || draftKey)) rows.push({ kind: "head", key: "h-notes", label: "Notes" });
  if (draftKey) rows.push({ kind: "draft", key: draftKey });
  rows.push(...rest.map(note));
  return (
    <ul className="flex flex-col">
      <AnimatePresence initial={false}>
        {rows.map((r) => (
          <motion.li
            key={r.key}
            layout="position"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.38, ease: EASE, layout: { type: "spring", stiffness: 380, damping: 36 } }}
            className="overflow-hidden"
          >
            {r.kind === "head" ? (
              <h2 className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-subtle">{r.label}</h2>
            ) : r.kind === "draft" ? (
              <div className="py-px [perspective:700px]">
                {/* A fresh page flips down into the list, a shine runs across it. */}
                <motion.div
                  initial={{ rotateX: -80, y: -12, opacity: 0, scale: 0.94 }}
                  animate={{ rotateX: 0, y: 0, opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20, mass: 0.8 }}
                  style={{ transformOrigin: "50% 0%" }}
                  className="note-sheen relative flex w-full flex-col gap-0.5 overflow-hidden rounded-[12px] bg-accent-soft px-3 py-2.5"
                >
                  <span className="flex items-center gap-1.5 truncate text-[14px] font-semibold text-foreground">
                    <motion.span initial={{ rotate: -30, y: -4 }} animate={{ rotate: [-30, 12, -6, 0], y: 0 }} transition={{ duration: 0.8, delay: 0.15 }} className="flex text-accent">
                      <PenLine className="size-3.5" />
                    </motion.span>
                    New note
                  </span>
                  <span className="text-[12.5px] text-foreground-subtle">Start typing. It saves as you go.</span>
                </motion.div>
              </div>
            ) : (
              <NoteRow n={r.note} on={r.note.id === activeId} onOpen={onOpen} />
            )}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function NoteRow({ n, on, onOpen }: { n: NoteDTO; on: boolean; onOpen: (n: NoteDTO) => void }) {
  const snippet = n.body.replace(/\s+/g, " ").trim();
  return (
    <div className="py-px">
      <button
        onClick={() => onOpen(n)}
        className={cn("flex w-full flex-col gap-0.5 rounded-[12px] px-3 py-2.5 text-left transition-colors duration-200", on ? "bg-accent-soft" : "hover:bg-overlay-hover")}
      >
        <span className="flex items-center">
          <AnimatePresence initial={false}>
            {n.pinned && (
              <motion.span
                initial={{ width: 0, opacity: 0, scale: 0.4, rotate: -45 }}
                animate={{ width: 18, opacity: 1, scale: 1, rotate: 0 }}
                exit={{ width: 0, opacity: 0, scale: 0.4, rotate: 45 }}
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
                className="flex shrink-0 items-center"
              >
                <Pin className="size-3 fill-warning text-warning" />
              </motion.span>
            )}
          </AnimatePresence>
          <span className="truncate text-[14px] font-semibold text-foreground">{n.title || "Untitled note"}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12.5px]">
          <span className="shrink-0 text-foreground-subtle">{shortTime(n.updatedAt)}</span>
          <span className="truncate text-foreground-muted">{snippet || "No text"}</span>
        </span>
        {n.course && (
          <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-foreground-subtle">
            <span className="size-1.5 rounded-full" style={{ background: n.course.color }} />
            <span className="truncate">{n.course.courseCode ?? n.course.name}</span>
          </span>
        )}
      </button>
    </div>
  );
}

function shortTime(iso: string) {
  const d = DateTime.fromISO(iso);
  const now = DateTime.now();
  if (d.hasSame(now, "day")) return d.toFormat("h:mm a");
  if (d > now.minus({ days: 6 })) return d.toFormat("ccc");
  return d.toFormat(d.hasSame(now, "year") ? "LLL d" : "LLL d, yyyy");
}

/** One editor for new and existing notes. It saves itself as you type —
 * there's no Save button to forget. */
function NoteEditor({
  editing,
  created,
  courses,
  onClose,
  onChanged,
  onCreated,
  onDelete,
  onTogglePin,
}: {
  editing: Editing;
  /** The note a "new" sheet has saved, so its pin and delete show up. */
  created: NoteDTO | null;
  courses: CourseDTO[];
  onClose: () => void;
  onChanged: () => void;
  onCreated: (id: string) => void;
  onDelete: (id: string) => void;
  onTogglePin: (n: NoteDTO) => void;
}) {
  // Keep the note on screen while the window animates closed.
  const shown = useLastDefined(editing);
  const key = shown === "new" ? "new" : (shown?.id ?? "none");
  return (
    <Dialog open={!!editing} onOpenChange={(v) => !v && onClose()}>
      <DialogContent showClose={false} className="flex h-[min(640px,calc(100dvh-2rem))] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        {shown && <EditorBody key={key} note={shown === "new" ? created : shown} open={!!editing} courses={courses} onClose={onClose} onChanged={onChanged} onCreated={onCreated} onDelete={onDelete} onTogglePin={onTogglePin} />}
      </DialogContent>
    </Dialog>
  );
}

function EditorBody({
  note,
  open,
  inline,
  courses,
  onClose,
  onChanged,
  onCreated,
  onDelete,
  onTogglePin,
}: {
  note: NoteDTO | null;
  open: boolean;
  /** Rendered beside the list (wide screens) rather than in a sheet. */
  inline?: boolean;
  courses: CourseDTO[];
  onClose: () => void;
  onChanged: () => void;
  onCreated?: (id: string) => void;
  onDelete: (id: string) => void;
  onTogglePin: (n: NoteDTO) => void;
}) {
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");
  const [courseId, setCourseId] = useState<string | null>(note?.courseId ?? null);
  const [status, setStatus] = useState<"saved" | "saving" | "idle">(note ? "saved" : "idle");
  const id = useRef<string | null>(note?.id ?? null);
  const creating = useRef<Promise<void> | null>(null);
  const last = useRef(JSON.stringify({ title: note?.title ?? "", body: note?.body ?? "", courseId: note?.courseId ?? null }));
  const latest = useRef({ title, body, courseId });
  useEffect(() => {
    latest.current = { title, body, courseId };
  }, [title, body, courseId]);

  async function persist() {
    const { title: t, body: b, courseId: c } = latest.current;
    const payload = { title: t.trim() || "Untitled note", body: b, courseId: c };
    const snapshot = JSON.stringify({ title: t, body: b, courseId: c });
    if (snapshot === last.current) return;
    if (!id.current && !t.trim() && !b.trim()) return; // nothing worth keeping yet
    last.current = snapshot;
    setStatus("saving");
    if (!id.current) {
      if (!creating.current) {
        creating.current = fetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
          .then((r) => r.json())
          .then((d) => {
            id.current = d.note?.id ?? null;
            if (id.current) onCreated?.(id.current);
          });
      }
      await creating.current;
    } else {
      await fetch(`/api/notes/${id.current}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), keepalive: true });
    }
    setStatus("saved");
    onChanged();
  }

  // Save shortly after typing stops, and right away when the note closes.
  useEffect(() => {
    const t = setTimeout(() => void persist(), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, body, courseId]);
  useEffect(() => {
    if (!open) void persist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <>
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-5 py-3">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px] text-foreground-subtle">
          {status === "saving" ? (
            <>
              <Loader2 className="size-3 animate-spin" /> Saving…
            </>
          ) : status === "saved" ? (
            <>
              <Check className="size-3.5 text-success" /> Saved
            </>
          ) : (
            "Saves as you type"
          )}
        </span>
        <AnimatePresence initial={false}>
          {note && (
            <motion.span
              key="actions"
              initial={{ opacity: 0, scale: 0.85, x: 8 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.32, ease: EASE }}
              className="flex items-center gap-2"
            >
              <button
                onClick={() => onTogglePin(note)}
                aria-label={note.pinned ? "Unpin" : "Pin"}
                title={note.pinned ? "Unpin" : "Pin"}
                className={cn("glass-control flex size-9 items-center justify-center rounded-full transition-colors duration-300 active:scale-90", note.pinned ? "text-warning" : "text-foreground-muted hover:text-foreground")}
              >
                <motion.span
                  key={note.pinned ? "on" : "off"}
                  initial={{ rotate: note.pinned ? -40 : 40, scale: 0.6, y: note.pinned ? -4 : 0 }}
                  animate={{ rotate: 0, scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 18 }}
                  className="flex"
                >
                  <Pin className={cn("size-4 transition-[fill] duration-300", note.pinned ? "fill-warning" : "fill-transparent")} />
                </motion.span>
              </button>
              <button
                onClick={() => onDelete(note.id)}
                aria-label="Delete note"
                title="Delete"
                className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-danger active:scale-90"
              >
                <Trash2 className="size-4" />
              </button>
            </motion.span>
          )}
        </AnimatePresence>
        {!inline && (
          <button onClick={onClose} className="glass-tint ml-1 h-9 rounded-full px-4 text-[13.5px] font-semibold text-accent-foreground transition-[filter] hover:brightness-105">
            Done
          </button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-4 pt-5 sm:px-8">
        {(() => {
          const input = (
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setStatus("idle");
              }}
              placeholder="Title"
              autoFocus={!note}
              className="w-full bg-transparent text-[26px] font-semibold tracking-[-0.015em] text-foreground outline-none placeholder:text-foreground-subtle"
            />
          );
          // DialogTitle needs the sheet around it; beside the list it's a plain field.
          return inline ? input : <DialogTitle asChild>{input}</DialogTitle>;
        })()}
        {note && <p className="animate-fade-in mt-1 text-[12px] text-foreground-subtle">Edited {DateTime.fromISO(note.updatedAt).toRelative()}</p>}
        <textarea
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setStatus("idle");
          }}
          placeholder="Start writing…"
          className="mt-3 min-h-0 w-full flex-1 resize-none bg-transparent text-[15px] leading-[1.75] text-foreground outline-none placeholder:text-foreground-subtle"
        />
      </div>

      {/* File it under a class with one tap. */}
      <footer className="flex shrink-0 items-center gap-2 overflow-x-auto border-t border-border px-5 py-3 [scrollbar-width:none]">
        <span className="shrink-0 text-[12px] font-medium text-foreground-subtle">Class</span>
        {[{ id: null as string | null, label: "None", color: undefined as string | undefined }, ...courses.map((c) => ({ id: c.id as string | null, label: c.courseCode ?? c.name, color: c.color as string | undefined }))].map((c) => {
          const on = courseId === c.id;
          return (
            <button
              key={c.id ?? "none"}
              onClick={() => {
                setCourseId(c.id);
                setStatus("idle");
              }}
              className={cn(
                "relative flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-300",
                on ? "text-background" : "glass-control text-foreground-muted hover:text-foreground"
              )}
            >
              {on && <motion.span layoutId={inline ? "note-class-pill" : "note-class-pill-sheet"} className="absolute inset-0 rounded-full bg-foreground" transition={PILL} />}
              {c.color && <span className="relative size-2 rounded-full" style={{ background: c.color }} />}
              <span className="relative max-w-[12rem] truncate">{c.label}</span>
            </button>
          );
        })}
      </footer>
    </>
  );
}
