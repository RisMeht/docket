"use client";

import { useState } from "react";
import { Crown, Loader2, MessageSquare, UsersRound } from "@/components/icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileBrowser } from "@/components/files/file-browser";
import { TopicDialog, type Topic } from "@/components/discuss/discuss-hub";
import type { DiscussionContext } from "@/components/discuss/live-thread";
import { useLastDefined } from "@/lib/use-last-defined";
import { useCanvas } from "@/lib/use-canvas";
import { cn } from "@/lib/utils";

/*
 * Canvas groups: the student's project and discussion groups, with who is
 * in them and who leads them. Each class has a Groups tab, and /groups
 * lists every group across classes. All live from Canvas.
 */

type Person = { id: number; name?: string; display_name?: string; short_name?: string; avatar_url?: string | null; avatar_image_url?: string | null };
export type Group = {
  id: number;
  name: string;
  description?: string | null;
  members_count?: number;
  course_id?: number | null;
  context_type?: string;
  group_category_id?: number | null;
  leader?: Person | null;
};

const nameOf = (p: Person) => p.name ?? p.display_name ?? p.short_name ?? "Someone";
const firstName = (p: Person) => nameOf(p).split(/\s+/)[0];
// Canvas hands out a generic silhouette when nobody uploaded a photo.
const photoOf = (p: Person) => {
  const url = p.avatar_url ?? p.avatar_image_url;
  return url && !/avatar-50\.png|images\/messages\/avatar/.test(url) ? url : null;
};

/** Every group the student is in, from all classes. */
export function useMyGroups() {
  return useCanvas<Group[]>("/users/self/groups", { per_page: "100" }, { all: true });
}

function Avatar({ person }: { person: Person }) {
  const photo = photoOf(person);
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt="" className="size-8 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-overlay-hover-strong text-[12px] font-semibold text-foreground-muted">{nameOf(person).slice(0, 1)}</span>
  );
}

function LeaderBadge() {
  return (
    <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
      <Crown className="size-3" /> Leader
    </span>
  );
}

export function GroupDialog({ group, tz, onClose }: { group: Group | null; tz: string; onClose: () => void }) {
  const shown = useLastDefined(group ?? undefined);
  const [tab, setTab] = useState<"people" | "discussions" | "files">("people");
  const [topic, setTopic] = useState<Topic | null>(null);
  // The group itself, fresh, so a leader picked since the list loaded shows.
  const detail = useCanvas<Group>(group ? `/groups/${group.id}` : null);
  const members = useCanvas<Person[]>(group && tab === "people" ? `/groups/${group.id}/users` : null, { per_page: "100", "include[]": "avatar_url" }, { all: true });
  const topics = useCanvas<Topic[]>(group && tab === "discussions" ? `/groups/${group.id}/discussion_topics` : null, { per_page: "50" });
  const ctx: DiscussionContext | null = shown ? { kind: "groups", canvasId: String(shown.id) } : null;
  const leader = detail.data?.leader ?? shown?.leader ?? null;
  const people = [...(members.data ?? [])].sort((a, b) => Number(b.id === leader?.id) - Number(a.id === leader?.id) || nameOf(a).localeCompare(nameOf(b)));

  return (
    <>
      <Dialog open={!!group} onOpenChange={(v) => { if (!v) { onClose(); setTab("people"); } }}>
        <DialogContent className="flex max-h-[88dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          {shown && (
            <>
              <DialogHeader className="mb-0 shrink-0 border-b border-border px-5 pb-3 pt-5">
                <DialogTitle className="pr-8 text-[20px]">{shown.name}</DialogTitle>
                <p className="text-[13px] text-foreground-muted">
                  {[`${detail.data?.members_count ?? shown.members_count ?? 0} members`, leader ? `Led by ${nameOf(leader)}` : null].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-2 flex gap-1">
                  {(["people", "discussions", "files"] as const).map((t) => (
                    <button key={t} onClick={() => setTab(t)} className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold capitalize transition-colors", tab === t ? "bg-accent-soft text-accent" : "text-foreground-muted hover:bg-overlay-hover")}>
                      {t}
                    </button>
                  ))}
                </div>
              </DialogHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                {tab === "people" &&
                  (members.loading ? <Loader2 className="mx-auto size-4 animate-spin" /> : !people.length ? (
                    <p className="py-8 text-center text-[14px] text-foreground-muted">Canvas didn&apos;t share who is in this group.</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {people.map((m) => (
                        <li key={m.id} className="flex items-center gap-3 rounded-[12px] px-2 py-2">
                          <Avatar person={m} />
                          <span className="min-w-0 flex-1 truncate text-[14px] text-foreground">{nameOf(m)}</span>
                          {m.id === leader?.id && <LeaderBadge />}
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

export function GroupCard({ group, subtitle, onOpen }: { group: Group; subtitle?: string; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="glass flex items-center gap-3 rounded-[var(--radius-xl)] p-4 text-left transition-[filter] hover:brightness-[1.03]">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] text-accent">
        <UsersRound className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-foreground">{group.name}</span>
        <span className="block truncate text-[12px] text-foreground-subtle">
          {[subtitle, `${group.members_count ?? 0} members`, group.leader ? `Led by ${firstName(group.leader)}` : null].filter(Boolean).join(" · ")}
        </span>
      </span>
    </button>
  );
}

/** A class's Groups tab. */
export function CourseGroups({ courseCanvasId, tz }: { courseCanvasId: string; tz: string }) {
  const groups = useMyGroups();
  const [open, setOpen] = useState<Group | null>(null);
  const mine = (groups.data ?? []).filter((g) => String(g.course_id) === courseCanvasId).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="flex flex-col gap-3">
      {groups.loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-foreground-muted">
          <Loader2 className="size-4 animate-spin" /> Loading your groups
        </div>
      ) : groups.status === 409 ? (
        <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">Groups need a Canvas token connection.</p>
      ) : mine.length === 0 ? (
        <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">You aren&apos;t in a group in this class yet. When your teacher puts you in one, it shows up here.</p>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {mine.map((g) => <GroupCard key={g.id} group={g} onOpen={() => setOpen(g)} />)}
        </div>
      )}
      <GroupDialog group={open} tz={tz} onClose={() => setOpen(null)} />
    </div>
  );
}
