"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, Search, Send, X } from "@/components/icons";
import { useCoursePeople, useCourses } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { AttachBar, useAttachments } from "@/components/inbox/attachments";

/** A new Canvas Inbox message: pick a class, the people, write, send. */
export function ComposeDialog({ open, onOpenChange, onSent, defaultCourseId }: { open: boolean; onOpenChange: (v: boolean) => void; onSent: () => void; defaultCourseId?: string }) {
  const { courses } = useCourses();
  const active = courses.filter((c) => c.isActive && !c.archived);
  const [courseId, setCourseId] = useState<string | undefined>(defaultCourseId);
  const course = active.find((c) => c.id === courseId) ?? active[0];
  const { people, isLoading } = useCoursePeople(course?.id);
  const [to, setTo] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const att = useAttachments();
  // A draft is kept per class, so closing the window never loses a message.
  const draftKey = `docket-draft-${course?.id ?? "none"}`;
  const [loadedKey, setLoadedKey] = useState("");
  if (loadedKey !== draftKey && course) {
    setLoadedKey(draftKey);
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null") as { subject?: string; body?: string } | null;
      setSubject(saved?.subject ?? "");
      setBody(saved?.body ?? "");
    } catch {}
  }
  const saveDraft = (next: { subject: string; body: string }) => {
    try {
      if (next.subject || next.body) localStorage.setItem(draftKey, JSON.stringify(next));
      else localStorage.removeItem(draftKey);
    } catch {}
  };

  const roleRank = (r: string | null) => (r === "teacher" ? 0 : r === "ta" ? 1 : 2);
  const list = [...people]
    .filter((p) => !query.trim() || p.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => roleRank(a.role) - roleRank(b.role) || (a.sortableName ?? a.name).localeCompare(b.sortableName ?? b.name));
  const chosen = people.filter((p) => to.includes(p.id));

  async function send() {
    if (!course || !to.length || !body.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId: course.id, personIds: to, subject, body, attachmentIds: att.ids }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error ?? "Couldn't send that");
      toast.success("Message sent");
      setTo([]);
      setSubject("");
      setBody("");
      att.clear();
      saveDraft({ subject: "", body: "" });
      onOpenChange(false);
      onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send that");
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88dvh] max-w-xl flex-col gap-4 p-5 sm:p-6">
        <DialogTitle className="text-[20px]">New message</DialogTitle>

        <div className="flex flex-wrap gap-1.5">
          {active.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCourseId(c.id);
                setTo([]);
              }}
              className={cn("flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-colors", c.id === course?.id ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}
            >
              <span className="size-2 rounded-full" style={{ background: c.color }} />
              {c.courseCode ?? c.name}
            </button>
          ))}
        </div>

        <div>
          <div className="glass-field flex min-h-11 flex-wrap items-center gap-1.5 rounded-[14px] px-3 py-1.5">
            <span className="text-[13px] text-foreground-subtle">To</span>
            {chosen.map((p) => (
              <span key={p.id} className="flex items-center gap-1 rounded-full bg-accent-soft py-0.5 pl-2.5 pr-1 text-[12.5px] font-semibold text-accent">
                {p.name}
                <button onClick={() => setTo(to.filter((x) => x !== p.id))} aria-label={`Remove ${p.name}`} className="flex size-5 items-center justify-center rounded-full hover:bg-accent/15">
                  <X className="size-3" />
                </button>
              </span>
            ))}
            <span className="flex min-w-[8rem] flex-1 items-center gap-1.5">
              <Search className="size-3.5 text-foreground-subtle" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your teacher or classmates" className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-foreground-subtle" />
            </span>
          </div>
          <div className="mt-1.5 max-h-44 overflow-y-auto rounded-[14px] bg-overlay-hover/50 p-1">
            {isLoading ? (
              <p className="px-3 py-2 text-[13px] text-foreground-subtle">Loading people…</p>
            ) : list.length === 0 ? (
              <p className="px-3 py-2 text-[13px] text-foreground-subtle">{people.length ? "No one matches that." : "No people synced for this class yet."}</p>
            ) : (
              list.map((p) => {
                const on = to.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => setTo(on ? to.filter((x) => x !== p.id) : [...to, p.id])}
                    className={cn("flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left text-[13.5px] transition-colors", on ? "bg-accent-soft" : "hover:bg-overlay-hover")}
                  >
                    {p.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.avatarUrl} alt="" className="size-6 rounded-full object-cover" />
                    ) : (
                      <span className="flex size-6 items-center justify-center rounded-full bg-overlay-hover-strong text-[11px] font-bold">{p.name.slice(0, 1)}</span>
                    )}
                    <span className="min-w-0 flex-1 truncate text-foreground">{p.name}</span>
                    {p.role && p.role !== "student" && <span className="text-[11.5px] font-semibold capitalize text-foreground-subtle">{p.role === "ta" ? "TA" : p.role}</span>}
                    {on && <Check className="size-4 text-accent" />}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <input value={subject} onChange={(e) => { setSubject(e.target.value); saveDraft({ subject: e.target.value, body }); }} placeholder="Subject" className="glass-field h-11 rounded-[14px] px-3.5 text-[14px] outline-none placeholder:text-foreground-subtle" />
        <textarea
          value={body}
          onChange={(e) => { setBody(e.target.value); saveDraft({ subject, body: e.target.value }); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send();
          }}
          rows={6}
          placeholder="Write your message…"
          className="glass-field min-h-32 resize-y rounded-[14px] px-3.5 py-3 text-[14px] leading-relaxed outline-none placeholder:text-foreground-subtle"
        />
        <AttachBar att={att} />
        <div className="flex items-center justify-end gap-2">
          <p className="mr-auto text-[12px] text-foreground-subtle">Sends through Canvas Inbox. Drafts save as you type.</p>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={send} disabled={sending || att.busy || !to.length || !body.trim()}>
            <Send /> {sending ? "Sending…" : "Send"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
