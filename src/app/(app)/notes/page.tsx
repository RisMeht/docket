"use client";

import { useLastDefined } from "@/lib/use-last-defined";
import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Pin, StickyNote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StaggerGroup, StaggerItem } from "@/components/motion/stagger";
import { useNotes, useCourses } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { DateTime } from "luxon";
import type { NoteDTO } from "@/lib/types";

export default function NotesPage() {
  const { notes, isLoading, mutate } = useNotes();
  const { courses: allCourses } = useCourses();
  // Only current classes are offered when filing a note.
  const courses = allCourses.filter((c) => c.isActive && !c.archived);
  const [createOpen, setCreateOpen] = useState(false);
  const [active, setActive] = useState<NoteDTO | null>(null);

  async function togglePin(note: NoteDTO) {
    await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !note.pinned }),
    });
    mutate();
  }

  async function deleteNote(id: string) {
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
    mutate();
    setActive(null);
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus /> New note
        </Button>
      </div>

      {notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 px-6 py-24 text-center">
          <StickyNote className="size-8 text-foreground-subtle" />
          <p className="text-[15px] font-medium text-foreground">No notes yet</p>
          <p className="max-w-sm text-sm text-foreground-subtle">
            Capture reading notes, exam prep, or anything worth remembering — optionally linked to a course.
          </p>
        </div>
      ) : (
        <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((n) => (
            <StaggerItem key={n.id}>
              <motion.button
                onClick={() => setActive(n)}
                whileHover={{ y: -3 }}
                transition={{ type: "spring", stiffness: 400, damping: 28 }}
                className="glass relative flex h-40 w-full flex-col gap-2 rounded-[var(--radius-lg)] p-4 text-left transition-shadow hover:shadow-[var(--shadow-md)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-1 text-[14px] font-semibold text-foreground">{n.title}</p>
                  {n.pinned && <Pin className="size-3.5 shrink-0 fill-warning text-warning" />}
                </div>
                <p className="line-clamp-4 flex-1 text-[13px] text-foreground-subtle">{n.body || "Empty note"}</p>
                <div className="flex items-center justify-between">
                  {n.course && (
                    <span className="flex items-center gap-1.5 text-[11px] text-foreground-subtle">
                      <span className="size-1.5 rounded-full" style={{ background: n.course.color }} />
                      {n.course.courseCode ?? n.course.name}
                    </span>
                  )}
                  <span className="ml-auto text-[11px] text-foreground-subtle">
                    {DateTime.fromISO(n.updatedAt).toRelative()}
                  </span>
                </div>
              </motion.button>
            </StaggerItem>
          ))}
        </StaggerGroup>
      )}

      <NoteEditDialog note={active} onClose={() => setActive(null)} onSaved={mutate} onDelete={deleteNote} onTogglePin={togglePin} courses={courses} />
      <NoteCreateDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={mutate} courses={courses} />
    </div>
  );
}

function NoteCreateDialog({
  open,
  onOpenChange,
  onCreated,
  courses,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: () => void;
  courses: ReturnType<typeof useCourses>["courses"];
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [courseId, setCourseId] = useState("none");

  async function submit() {
    if (!title.trim()) return;
    await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, courseId: courseId === "none" ? null : courseId }),
    });
    setTitle("");
    setBody("");
    setCourseId("none");
    onOpenChange(false);
    onCreated();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New note</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <Textarea placeholder="Write something…" rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
          <div>
            <Label className="mb-1.5 block">Link to a course</Label>
            <Select value={courseId} onValueChange={setCourseId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={submit} disabled={!title.trim()}>
            Create note
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NoteEditDialog({
  note,
  onClose,
  onSaved,
  onDelete,
  onTogglePin,
  courses,
}: {
  note: NoteDTO | null;
  onClose: () => void;
  onSaved: () => void;
  onDelete: (id: string) => void;
  onTogglePin: (note: NoteDTO) => void;
  courses: ReturnType<typeof useCourses>["courses"];
}) {
  const shown = useLastDefined(note);
  const [title, setTitle] = useState(note?.title ?? "");
  const [body, setBody] = useState(note?.body ?? "");

  async function save() {
    if (!note) return;
    await fetch(`/api/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    onSaved();
  }

  return (
    <Dialog
      open={!!note}
      onOpenChange={(v) => {
        if (!v) {
          save();
          onClose();
        }
      }}
    >
      {shown && (
        <DialogContent className="max-w-xl">
          <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <Input
              key={shown.id}
              defaultValue={shown.title}
              onChange={(e) => setTitle(e.target.value)}
              className="border-none bg-transparent px-0 text-lg font-semibold shadow-none focus:ring-0"
            />
          </DialogHeader>
          <Textarea
            key={shown.id + "-body"}
            defaultValue={shown.body}
            onChange={(e) => setBody(e.target.value)}
            rows={10}
            placeholder="Write something…"
          />
          <div className="mt-4 flex items-center justify-between">
            <Button size="sm" variant="ghost" onClick={() => onTogglePin(shown)}>
              <Pin className={cn("size-3.5", shown.pinned && "fill-warning text-warning")} />
              {shown.pinned ? "Pinned" : "Pin"}
            </Button>
            <Button size="sm" variant="ghost" className="text-danger" onClick={() => onDelete(shown.id)}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
