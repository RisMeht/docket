"use client";

import { useLastDefined } from "@/lib/use-last-defined";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Pin, StickyNote, Trash2, Search, X, Check, Loader2 } from "lucide-react";
import { DateTime } from "luxon";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useNotes, useCourses } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { CourseDTO, NoteDTO } from "@/lib/types";

type Editing = NoteDTO | "new" | null;

export default function NotesPage() {
  const { notes, isLoading, mutate } = useNotes();
  const { courses: allCourses } = useCourses();
  // Only current classes are offered when filing a note.
  const courses = allCourses.filter((c) => c.isActive && !c.archived);
  const [editing, setEditing] = useState<Editing>(null);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => notes.filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q) || (n.course?.name ?? "").toLowerCase().includes(q)),
    [notes, q]
  );
  const pinned = shown.filter((n) => n.pinned);
  const rest = shown.filter((n) => !n.pinned);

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
    mutate((d) => (d ? { notes: d.notes.filter((n) => n.id !== id) } : d), { revalidate: false });
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
    mutate();
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 md:p-6">
      {/* One calm toolbar: find a note, or start a new one. */}
      <div className="flex items-center gap-3">
        <label className="glass-control flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full px-4">
          <Search className="size-4 shrink-0 text-foreground-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={notes.length ? `Search ${notes.length} ${notes.length === 1 ? "note" : "notes"}` : "Search notes"}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-foreground-subtle"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Clear search" className="rounded-full p-1 text-foreground-subtle hover:bg-overlay-hover hover:text-foreground">
              <X className="size-3.5" />
            </button>
          )}
        </label>
        <button
          onClick={() => setEditing("new")}
          className="glass-tint flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-105 active:scale-[0.97]"
        >
          <Plus className="size-4" /> <span className="hidden sm:inline">New note</span>
        </button>
      </div>

      {isLoading ? (
        // Same grid as the real notes, so nothing shifts when they arrive.
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <button
          onClick={() => setEditing("new")}
          className="glass flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] px-6 py-20 text-center transition-[filter] hover:brightness-[1.02]"
        >
          <span className="flex size-14 items-center justify-center rounded-[18px] bg-accent-soft text-accent">
            <StickyNote className="size-6" />
          </span>
          <span className="text-[17px] font-semibold text-foreground">Your first note</span>
          <span className="max-w-sm text-[13.5px] text-foreground-muted">Reading notes, exam prep, anything worth remembering — file it under a class if you like.</span>
        </button>
      ) : shown.length === 0 ? (
        <p className="py-16 text-center text-[14px] text-foreground-subtle">No notes match &ldquo;{query.trim()}&rdquo;.</p>
      ) : (
        <>
          {pinned.length > 0 && <NoteGrid title="Pinned" notes={pinned} onOpen={setEditing} onTogglePin={togglePin} />}
          <NoteGrid title={pinned.length ? "Notes" : undefined} notes={rest} onOpen={setEditing} onTogglePin={togglePin} />
        </>
      )}

      <NoteEditor editing={editing && editing !== "new" ? (notes.find((n) => n.id === editing.id) ?? editing) : editing} courses={courses} onClose={() => setEditing(null)} onChanged={() => mutate()} onDelete={deleteNote} onTogglePin={togglePin} />
    </div>
  );
}

function NoteGrid({ title, notes, onOpen, onTogglePin }: { title?: string; notes: NoteDTO[]; onOpen: (n: NoteDTO) => void; onTogglePin: (n: NoteDTO) => void }) {
  if (notes.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      {title && <h2 className="px-1 text-[12px] font-semibold uppercase tracking-wide text-foreground-subtle">{title}</h2>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {notes.map((n) => (
          <div
            key={n.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpen(n)}
            onKeyDown={(e) => e.key === "Enter" && onOpen(n)}
            className="glass group relative flex h-44 cursor-pointer flex-col gap-2 overflow-hidden rounded-[var(--radius-xl)] p-4 text-left transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
          >
            {n.course && <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: n.course.color }} />}
            <div className="flex items-start justify-between gap-2">
              <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-foreground">{n.title}</p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePin(n);
                }}
                aria-label={n.pinned ? "Unpin" : "Pin"}
                className={cn(
                  "-mr-1 -mt-1 shrink-0 rounded-full p-1.5 transition-[opacity,color] hover:bg-overlay-hover",
                  n.pinned ? "text-warning" : "text-foreground-subtle opacity-0 group-hover:opacity-100"
                )}
              >
                <Pin className={cn("size-3.5", n.pinned && "fill-warning")} />
              </button>
            </div>
            <p className="line-clamp-4 flex-1 whitespace-pre-line text-[13px] leading-relaxed text-foreground-muted">{n.body || "Empty note"}</p>
            <div className="flex items-center gap-2 text-[11.5px] text-foreground-subtle">
              {n.course && (
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="size-1.5 shrink-0 rounded-full" style={{ background: n.course.color }} />
                  <span className="truncate">{n.course.courseCode ?? n.course.name}</span>
                </span>
              )}
              <span className="ml-auto shrink-0">{DateTime.fromISO(n.updatedAt).toRelative()}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** One editor for new and existing notes. It saves itself as you type —
 * there's no Save button to forget. */
function NoteEditor({
  editing,
  courses,
  onClose,
  onChanged,
  onDelete,
  onTogglePin,
}: {
  editing: Editing;
  courses: CourseDTO[];
  onClose: () => void;
  onChanged: () => void;
  onDelete: (id: string) => void;
  onTogglePin: (n: NoteDTO) => void;
}) {
  // Keep the note on screen while the window animates closed.
  const shown = useLastDefined(editing);
  const key = shown === "new" ? "new" : (shown?.id ?? "none");
  return (
    <Dialog open={!!editing} onOpenChange={(v) => !v && onClose()}>
      <DialogContent showClose={false} className="flex h-[min(640px,calc(100dvh-2rem))] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        {shown && <EditorBody key={key} note={shown === "new" ? null : shown} open={!!editing} courses={courses} onClose={onClose} onChanged={onChanged} onDelete={onDelete} onTogglePin={onTogglePin} />}
      </DialogContent>
    </Dialog>
  );
}

function EditorBody({
  note,
  open,
  courses,
  onClose,
  onChanged,
  onDelete,
  onTogglePin,
}: {
  note: NoteDTO | null;
  open: boolean;
  courses: CourseDTO[];
  onClose: () => void;
  onChanged: () => void;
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
        {note && (
          <>
            <button
              onClick={() => onTogglePin(note)}
              aria-label={note.pinned ? "Unpin" : "Pin"}
              title={note.pinned ? "Unpin" : "Pin"}
              className={cn("glass-control flex size-9 items-center justify-center rounded-full transition-colors", note.pinned ? "text-warning" : "text-foreground-muted hover:text-foreground")}
            >
              <Pin className={cn("size-4", note.pinned && "fill-warning")} />
            </button>
            <button
              onClick={() => onDelete(note.id)}
              aria-label="Delete note"
              title="Delete"
              className="glass-control flex size-9 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-danger"
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
        <button onClick={onClose} className="glass-tint ml-1 h-9 rounded-full px-4 text-[13.5px] font-semibold text-accent-foreground transition-[filter] hover:brightness-105">
          Done
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-4 pt-5 sm:px-8">
        <DialogTitle asChild>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setStatus("idle");
            }}
            placeholder="Title"
            autoFocus={!note}
            className="w-full bg-transparent text-[24px] font-semibold tracking-tight text-foreground outline-none placeholder:text-foreground-subtle"
          />
        </DialogTitle>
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
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                on ? "bg-foreground text-background" : "glass-control text-foreground-muted hover:text-foreground"
              )}
            >
              {c.color && <span className="size-2 rounded-full" style={{ background: c.color }} />}
              <span className="max-w-[12rem] truncate">{c.label}</span>
            </button>
          );
        })}
      </footer>
    </>
  );
}
