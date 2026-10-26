"use client";

import { useLastDefined } from "@/lib/use-last-defined";
import { useState } from "react";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { ExternalLink, FileText, Loader2, MessageSquare, Plus, UsersRound, Video, Lock } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FileBrowser } from "@/components/files/file-browser";
import { LiveThread, type DiscussionContext } from "@/components/discuss/live-thread";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { canvasWrite, useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";

type Topic = {
  id: number;
  title: string;
  message?: string | null;
  posted_at?: string | null;
  last_reply_at?: string | null;
  discussion_subentry_count?: number;
  unread_count?: number;
  read_state?: string;
  locked?: boolean;
  pinned?: boolean;
  require_initial_post?: boolean;
  author?: { display_name?: string } | null;
  user_name?: string | null;
  assignment?: { points_possible?: number | null } | null;
};
type Group = { id: number; name: string; description?: string | null; members_count?: number; course_id?: number | null };
type Conference = { id: number; title: string; description?: string | null; started_at?: string | null; ended_at?: string | null; conference_type?: string; recordings?: unknown[] };
type Collab = { id: number; title: string; description?: string | null; url?: string | null; user_name?: string | null; updated_at?: string };

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-1 pb-2">
      <h3 className="glass-text rounded-full px-3 py-1 text-[12px] font-semibold text-foreground-muted">{children}</h3>
      <span className="flex-1" />
      {action}
    </div>
  );
}

function TopicDialog({ context, topic, tz, onClose }: { context: DiscussionContext; topic: Topic | null; tz: string; onClose: () => void }) {
  const shown = useLastDefined(topic ?? undefined);
  return (
    <Dialog open={!!topic} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[88dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        {shown && (
          <>
            <DialogHeader className="mb-0 shrink-0 border-b border-border px-5 pb-4 pt-5">
              <DialogTitle className="pr-8 text-[20px] leading-snug">{shown.title}</DialogTitle>
              <p className="text-[13px] text-foreground-muted">
                {[shown.author?.display_name ?? shown.user_name, shown.posted_at && DateTime.fromISO(shown.posted_at).setZone(tz).toFormat("MMM d, h:mm a")].filter(Boolean).join(" · ")}
              </p>
            </DialogHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 py-4">
              {shown.message ? <div className="canvas-content break-words text-[15px] leading-relaxed text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(shown.message) }} /> : null}
              <LiveThread className="mt-6" context={context} topicId={String(shown.id)} tz={tz} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function NewTopicDialog({ open, onOpenChange, courseCanvasId, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; courseCanvasId: string; onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function create() {
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      const html = message.split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`).join("");
      await canvasWrite("POST", `/courses/${courseCanvasId}/discussion_topics`, { title: title.trim(), message: html, discussion_type: "threaded" });
      toast.success("Discussion started");
      setTitle("");
      setMessage("");
      onOpenChange(false);
      onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Your teacher may not allow students to start discussions here.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Start a discussion</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" maxLength={200} />
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} placeholder="What do you want to talk about?" className="glass-field w-full resize-y rounded-[12px] px-3 py-2.5 text-[14px] outline-none placeholder:text-foreground-subtle" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={() => void create()} disabled={!title.trim() || busy}>{busy ? "Posting…" : "Post"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function GroupDialog({ group, tz, onClose }: { group: Group | null; tz: string; onClose: () => void }) {
  const shown = useLastDefined(group ?? undefined);
  const [tab, setTab] = useState<"people" | "discussions" | "files">("discussions");
  const [topic, setTopic] = useState<Topic | null>(null);
  const members = useCanvas<{ id: number; name: string; avatar_url?: string | null }[]>(group && tab === "people" ? `/groups/${group.id}/users` : null, { per_page: "100" }, { all: true });
  const topics = useCanvas<Topic[]>(group && tab === "discussions" ? `/groups/${group.id}/discussion_topics` : null, { per_page: "50" });
  const ctx: DiscussionContext | null = shown ? { kind: "groups", canvasId: String(shown.id) } : null;
  return (
    <>
      <Dialog open={!!group} onOpenChange={(v) => !v && onClose()}>
        <DialogContent className="flex max-h-[88dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          {shown && (
            <>
              <DialogHeader className="mb-0 shrink-0 border-b border-border px-5 pb-3 pt-5">
                <DialogTitle className="pr-8 text-[20px]">{shown.name}</DialogTitle>
                <div className="mt-2 flex gap-1">
                  {(["discussions", "files", "people"] as const).map((t) => (
                    <button key={t} onClick={() => setTab(t)} className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold capitalize transition-colors", tab === t ? "bg-accent-soft text-accent" : "text-foreground-muted hover:bg-overlay-hover")}>
                      {t}
                    </button>
                  ))}
                </div>
              </DialogHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                {tab === "people" &&
                  (members.loading ? <Loader2 className="mx-auto size-4 animate-spin" /> : (
                    <ul className="flex flex-col gap-1">
                      {(members.data ?? []).map((m) => (
                        <li key={m.id} className="flex items-center gap-3 rounded-[12px] px-2 py-2">
                          <span className="flex size-8 items-center justify-center rounded-full bg-overlay-hover-strong text-[12px] font-semibold text-foreground-muted">{m.name.slice(0, 1)}</span>
                          <span className="text-[14px] text-foreground">{m.name}</span>
                        </li>
                      ))}
                    </ul>
                  ))}
                {tab === "files" && <FileBrowser scope={{ kind: "group", id: String(shown.id) }} color="var(--accent)" />}
                {tab === "discussions" &&
                  (topics.loading ? <Loader2 className="mx-auto size-4 animate-spin" /> : !(topics.data ?? []).length ? (
                    <p className="py-8 text-center text-[14px] text-foreground-muted">No group discussions yet.</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {(topics.data ?? []).map((t) => (
                        <li key={t.id}>
                          <button onClick={() => setTopic(t)} className="flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left hover:bg-overlay-hover">
                            <MessageSquare className="size-4 shrink-0 text-accent" />
                            <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{t.title}</span>
                            <span className="text-[12px] text-foreground-subtle">{t.discussion_subentry_count ?? 0}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      {ctx && <TopicDialog context={ctx} topic={topic} tz={tz} onClose={() => setTopic(null)} />}
    </>
  );
}

/** A class's Discuss tab: discussions with unread counts, starting a new
 * one, your groups, live sessions and shared docs. All live from Canvas. */
export function DiscussHub({ courseCanvasId, tz }: { courseCanvasId: string; tz: string }) {
  const ctx: DiscussionContext = { kind: "courses", canvasId: courseCanvasId };
  const topics = useCanvas<Topic[]>(`/courses/${courseCanvasId}/discussion_topics`, { per_page: "50" }, { all: true });
  const groups = useCanvas<Group[]>("/users/self/groups", { per_page: "100" }, { all: true });
  const conferences = useCanvas<{ conferences?: Conference[] } | Conference[]>(`/courses/${courseCanvasId}/conferences`);
  const collabs = useCanvas<Collab[]>(`/courses/${courseCanvasId}/collaborations`);
  const [open, setOpen] = useState<Topic | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [creating, setCreating] = useState(false);

  const myGroups = (groups.data ?? []).filter((g) => String(g.course_id) === courseCanvasId);
  const sessions = Array.isArray(conferences.data) ? conferences.data : (conferences.data?.conferences ?? []);
  const docs = Array.isArray(collabs.data) ? collabs.data : [];
  const list = [...(topics.data ?? [])].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.last_reply_at ?? b.posted_at ?? "").localeCompare(a.last_reply_at ?? a.posted_at ?? ""));

  async function join(c: Conference) {
    try {
      const out = await canvasWrite<{ url?: string }>("POST", `/courses/${courseCanvasId}/conferences/${c.id}/join`);
      if (out?.url) window.open(out.url, "_blank", "noopener,noreferrer");
      else toast.error("Couldn't get a link to join.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't join");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section>
        <SectionTitle
          action={
            <button onClick={() => setCreating(true)} className="glass-control flex items-center gap-1 rounded-full px-3 py-1 text-[13px] font-semibold text-accent">
              <Plus className="size-3.5" /> New
            </button>
          }
        >
          Discussions
        </SectionTitle>
        <div className="glass overflow-hidden rounded-[var(--radius-xl)]">
          {topics.loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-foreground-muted">
              <Loader2 className="size-4 animate-spin" /> Loading discussions
            </div>
          ) : topics.error ? (
            <p className="px-4 py-8 text-center text-[14px] text-foreground-muted">Discussions need a Canvas token connection.</p>
          ) : list.length === 0 ? (
            <p className="px-4 py-8 text-center text-[14px] text-foreground-muted">No discussions in this class yet.</p>
          ) : (
            <ul>
              {list.map((t, i) => (
                <li key={t.id} className={i ? "border-t border-border" : ""}>
                  <button onClick={() => setOpen(t)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-overlay-hover">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] text-accent">
                      {t.locked ? <Lock className="size-4" /> : <MessageSquare className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-semibold text-foreground">{t.title}</span>
                        {!!t.unread_count && <span className="shrink-0 rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-foreground">{t.unread_count}</span>}
                      </span>
                      <span className="block truncate text-[12px] text-foreground-subtle">
                        {[t.author?.display_name ?? t.user_name, `${t.discussion_subentry_count ?? 0} replies`, t.last_reply_at ? `active ${DateTime.fromISO(t.last_reply_at).setZone(tz).toRelative()}` : null, t.assignment?.points_possible ? `${t.assignment.points_possible} pts` : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {myGroups.length > 0 && (
        <section>
          <SectionTitle>Your groups</SectionTitle>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {myGroups.map((g) => (
              <button key={g.id} onClick={() => setGroup(g)} className="glass flex items-center gap-3 rounded-[var(--radius-xl)] p-4 text-left transition-[filter] hover:brightness-[1.03]">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] text-accent">
                  <UsersRound className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-foreground">{g.name}</span>
                  <span className="block text-[12px] text-foreground-subtle">{g.members_count ?? 0} members</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {sessions.length > 0 && (
        <section>
          <SectionTitle>Live sessions</SectionTitle>
          <div className="glass overflow-hidden rounded-[var(--radius-xl)]">
            {sessions.map((c, i) => (
              <div key={c.id} className={cn("flex items-center gap-3 px-4 py-3", i && "border-t border-border")}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-overlay-hover text-foreground-muted">
                  <Video className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{c.title}</span>
                  <span className="block text-[12px] text-foreground-subtle">{c.started_at && !c.ended_at ? "Live now" : c.started_at ? `Last held ${DateTime.fromISO(c.started_at).setZone(tz).toFormat("MMM d")}` : "Not started"}</span>
                </span>
                {c.started_at && !c.ended_at && (
                  <button onClick={() => void join(c)} className="glass-tint h-8 rounded-full px-4 text-[13px] font-semibold text-accent-foreground">
                    Join
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {docs.length > 0 && (
        <section>
          <SectionTitle>Shared documents</SectionTitle>
          <div className="glass overflow-hidden rounded-[var(--radius-xl)]">
            {docs.map((d, i) => (
              <a key={d.id} href={d.url ?? "#"} target="_blank" rel="noopener noreferrer" className={cn("flex items-center gap-3 px-4 py-3 transition-colors hover:bg-overlay-hover", i && "border-t border-border")}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-overlay-hover text-foreground-muted">
                  <FileText className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{d.title}</span>
                  <span className="block truncate text-[12px] text-foreground-subtle">{[d.user_name, d.updated_at && `updated ${DateTime.fromISO(d.updated_at).setZone(tz).toRelative()}`].filter(Boolean).join(" · ")}</span>
                </span>
                <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle" />
              </a>
            ))}
          </div>
        </section>
      )}

      <TopicDialog context={ctx} topic={open} tz={tz} onClose={() => setOpen(null)} />
      <GroupDialog group={group} tz={tz} onClose={() => setGroup(null)} />
      <NewTopicDialog open={creating} onOpenChange={setCreating} courseCanvasId={courseCanvasId} onCreated={() => void topics.mutate()} />
    </div>
  );
}
