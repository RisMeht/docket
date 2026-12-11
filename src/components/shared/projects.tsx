"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR, { type KeyedMutator } from "swr";
import { toast } from "sonner";
import { Check, Link2, Loader2, LogOut, Plus, Search, Send, Sparkles, Trash2, UserPlus, Users, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { useAssignments } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { sharedPost, useSharedList } from "@/components/shared/use-shared";
import { cn } from "@/lib/utils";
import type { ItemStatus } from "@/lib/shared/rules";
import type { ItemView, Person, ProjectSummary, ProjectView } from "@/lib/shared/service";

/* Shared tasks and group projects: the list (with invites), a project
   sheet with a To do / Doing / Done board, people, notes and comments.
   Polls every few seconds while open; every change shows at once and
   rolls back if the server says no. Only on for flagged accounts: the API
   answers 404 otherwise and this whole page stays hidden. */

const dueLabel = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  const days = Math.round((new Date(d.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days < 0) return `Was due ${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
  return `Due ${d.toLocaleDateString(undefined, days < 7 ? { weekday: "long" } : { month: "short", day: "numeric" })}`;
};
const initials = (name: string) => name.split(/\s+/).map((n) => n[0]).slice(0, 2).join("").toUpperCase();

function Face({ name, dim, className }: { name: string; dim?: boolean; className?: string }) {
  return (
    <span title={name} className={cn("grid size-7 shrink-0 place-items-center rounded-full bg-accent/15 text-[11px] font-semibold text-accent ring-2 ring-[var(--surface,#fff)]", dim && "opacity-50", className)}>
      {initials(name) || "?"}
    </span>
  );
}

function Bar({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-foreground/10" aria-label={`${done} of ${total} done`}>
      <span className="block h-full rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
    </span>
  );
}

/* ---------- the page ---------- */

export function ProjectsView({ openId }: { openId?: string | null }) {
  const { data, off, error, mutate } = useSharedList();
  const [open, setOpen] = useState<string | null>(openId ?? null);
  const [creating, setCreating] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const [lastOpenId, setLastOpenId] = useState(openId);
  if (openId !== lastOpenId) {
    setLastOpenId(openId);
    if (openId) setOpen(openId);
  }

  if (off) return <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">Shared projects aren&rsquo;t on for your account yet.</p>;
  if (error) return <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">We couldn&rsquo;t load your projects. Pull down or come back in a minute.</p>;
  // Only with nothing to show: the server's copy is `data` from the first
  // frame, and SWR re-checking it must not swap the page for "Loading".
  if (!data) return <div className="flex items-center justify-center gap-2 py-12 text-[13px] text-foreground-muted"><Loader2 className="size-4 animate-spin" /> Loading</div>;

  const invites = data.projects.filter((p) => p.myStatus === "invited");
  const live = data.projects.filter((p) => p.myStatus === "active" && !p.doneAt && !p.doneForMe);
  const done = data.projects.filter((p) => p.myStatus === "active" && (p.doneAt || p.doneForMe));

  const respond = async (p: ProjectSummary, accept: boolean) => {
    mutate({ ...data, projects: accept ? data.projects.map((x) => (x.id === p.id ? { ...x, myStatus: "active" } : x)) : data.projects.filter((x) => x.id !== p.id) }, { revalidate: false });
    try {
      await sharedPost(`/api/shared/${p.id}`, { action: "respond", accept });
      if (accept) setOpen(p.id);
    } catch (e) { toast.error((e as Error).message); }
    mutate();
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] text-foreground-muted">{live.length ? `${live.length} going` : "Nothing shared yet"}</p>
        <Button onClick={() => setCreating(true)} className="hit-44"><Plus className="size-4" /> New</Button>
      </div>

      {invites.length > 0 && (
        <section aria-label="Invites" className="flex flex-col gap-2">
          <h2 className="text-[13px] font-semibold uppercase tracking-wide text-foreground-muted">Invites</h2>
          {invites.map((p) => (
            <div key={p.id} className="glass flex flex-wrap items-center gap-3 rounded-[16px] p-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{p.title}</p>
                <p className="text-[13px] text-foreground-muted">{p.invitedBy ? `${p.invitedBy} invited you` : "You're invited"}{p.dueAt ? ` · ${dueLabel(p.dueAt)}` : ""}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" className="hit-44" onClick={() => respond(p, false)}>Decline</Button>
                <Button size="sm" className="hit-44" onClick={() => respond(p, true)}>Join</Button>
              </div>
            </div>
          ))}
        </section>
      )}

      {live.length === 0 && invites.length === 0 ? (
        <div className="glass flex flex-col items-start gap-3 rounded-[18px] p-5">
          <span className="grid size-10 place-items-center rounded-full bg-accent/15 text-accent"><Users className="size-5" /></span>
          <h2 className="text-[17px] font-semibold">Do group work in one place</h2>
          <ul className="flex flex-col gap-1.5 text-[14px] text-foreground-muted">
            <li>Make a group project, link it to the Canvas assignment, and the due date fills in.</li>
            <li>Invite friends or classmates, then &ldquo;Split the work&rdquo; to get a fair plan you can edit.</li>
            <li>Everyone&rsquo;s tasks show up on their Today, with a board, notes and comments here.</li>
          </ul>
          <Button onClick={() => setCreating(true)} className="hit-44"><Plus className="size-4" /> Start a project</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {live.map((p) => <ProjectCard key={p.id} p={p} onOpen={() => setOpen(p.id)} />)}
        </div>
      )}

      {done.length > 0 && (
        <section className="flex flex-col gap-2">
          <button type="button" className="hit-44 self-start text-[13px] font-semibold text-foreground-muted" onClick={() => setShowDone((v) => !v)}>
            {showDone ? "Hide" : "Show"} done ({done.length})
          </button>
          {showDone && <div className="grid gap-3 opacity-75 sm:grid-cols-2">{done.map((p) => <ProjectCard key={p.id} p={p} onOpen={() => setOpen(p.id)} />)}</div>}
        </section>
      )}

      <label className="glass-note flex items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-[14px]">
        <span>
          <span className="block font-medium">Let classmates find me</span>
          <span className="block text-[13px] text-foreground-muted">Off: only friends can find and invite you.</span>
        </span>
        <Switch
          checked={data.searchable}
          onCheckedChange={async (v) => {
            mutate({ ...data, searchable: v }, { revalidate: false });
            try { await sharedPost("/api/shared", { action: "searchable", value: v }); } catch (e) { toast.error((e as Error).message); mutate(); }
          }}
        />
      </label>

      {creating && <CreateSheet onClose={() => setCreating(false)} onMade={(id) => { setCreating(false); mutate(); setOpen(id); }} />}
      {open && <ProjectSheet id={open} onClose={() => { setOpen(null); mutate(); }} />}
    </div>
  );
}

function ProjectCard({ p, onOpen }: { p: ProjectSummary; onOpen: () => void }) {
  const total = p.counts.todo + p.counts.doing + p.counts.done;
  return (
    <button type="button" onClick={onOpen} className="glass transition-transform active:scale-[0.98] flex flex-col gap-2.5 rounded-[18px] p-4 text-left">
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate text-[16px] font-semibold">{p.title}</span>
          <span className="block truncate text-[13px] text-foreground-muted">{[p.kind === "task" ? "Shared task" : p.courseName, dueLabel(p.dueAt)].filter(Boolean).join(" · ") || "Group project"}</span>
        </span>
        <span className="flex -space-x-2">{p.members.slice(0, 4).map((m) => <Face key={m.userId} name={m.name} dim={m.status === "invited"} />)}</span>
      </span>
      {total > 0 && (
        <span className="flex flex-col gap-1">
          <Bar done={p.counts.done} total={total} />
          <span className="text-[12px] text-foreground-muted">{p.counts.done} of {total} done{p.mine.total ? ` · yours ${p.mine.done}/${p.mine.total}` : ""}</span>
        </span>
      )}
    </button>
  );
}

/* ---------- create ---------- */

function CreateSheet({ onClose, onMade }: { onClose: () => void; onMade: (id: string) => void }) {
  const [kind, setKind] = useState<"project" | "task">("project");
  const [title, setTitle] = useState("");
  const [assignmentId, setAssignmentId] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const { assignments } = useAssignments();
  const [now] = useState(() => Date.now() - 86_400_000);
  const upcoming = useMemo(() => {
    return assignments.filter((a) => a.dueAt && new Date(a.dueAt).getTime() > now).sort((a, b) => a.dueAt!.localeCompare(b.dueAt!)).slice(0, 60);
  }, [assignments, now]);
  const linked = upcoming.find((a) => a.id === assignmentId);

  const make = async () => {
    setBusy(true);
    try {
      const { id } = await sharedPost<{ id: string }>("/api/shared", { action: "create", kind, title: title.trim() || undefined, assignmentId: assignmentId || null, dueAt: !assignmentId && due ? new Date(`${due}T23:59`).toISOString() : null });
      onMade(id);
    } catch (e) { toast.error((e as Error).message); setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="sheet" className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Share some work</DialogTitle>
          <DialogDescription>Invite people after you make it.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <SegmentedControl fill options={[{ value: "project", label: "Group project" }, { value: "task", label: "Shared task" }]} value={kind} onChange={setKind} />
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">
            Canvas assignment (optional)
            <select value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} className="glass-control h-11 rounded-[12px] px-3 text-[16px] sm:text-[14px]">
              <option value="">None</option>
              {upcoming.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.course.name})</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-medium">
            Name
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={linked?.name ?? (kind === "task" ? "Study for the bio quiz" : "History presentation")} maxLength={140} className="h-11 text-[16px] sm:text-[14px]" />
          </label>
          {!assignmentId && (
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Due (optional)
              <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-11 text-[16px] sm:text-[14px]" />
            </label>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={make} disabled={busy || (!title.trim() && !assignmentId)}>{busy ? <Loader2 className="size-4 animate-spin" /> : null} Make it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- one project ---------- */

type Tab = "board" | "people" | "notes" | "chat";
const COLUMNS: { id: ItemStatus; label: string }[] = [{ id: "todo", label: "To do" }, { id: "doing", label: "Doing" }, { id: "done", label: "Done" }];
const NEXT: Record<ItemStatus, ItemStatus> = { todo: "doing", doing: "done", done: "todo" };

export function ProjectSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, mutate, error } = useSWR<ProjectView>(`/api/shared/${id}`, fetcher, { refreshInterval: 8_000, revalidateOnFocus: true });
  const [tab, setTab] = useState<Tab>("board");
  const owner = data?.myRole === "owner";

  const act = async (body: Record<string, unknown>, optimistic?: (d: ProjectView) => ProjectView) => {
    if (data && optimistic) mutate(optimistic(data), { revalidate: false });
    try { await sharedPost(`/api/shared/${id}`, body); } catch (e) { toast.error((e as Error).message); }
    mutate();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="full" className="flex max-h-[88vh] max-w-[860px] flex-col">
        {/* Full-screen on phones drops the window padding; put it back inside the safe areas. */}
        <div className="flex min-h-0 flex-1 flex-col max-md:px-4 max-md:pb-3 max-md:pt-4">
        {!data ? (
          <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-foreground-muted">
            {error ? "This project isn't available." : <><Loader2 className="size-4 animate-spin" /> Loading</>}
            <DialogTitle className="sr-only">Project</DialogTitle>
          </div>
        ) : (
          <>
            <DialogHeader className="mb-3">
              <DialogTitle className="text-[20px]">{data.title}</DialogTitle>
              <DialogDescription>{[data.kind === "task" ? "Shared task" : data.courseName ?? "Group project", dueLabel(data.dueAt), data.doneAt ? "Done for everyone" : null].filter(Boolean).join(" · ")}</DialogDescription>
            </DialogHeader>
            {data.myStatus === "invited" ? (
              <div className="flex flex-col items-start gap-3">
                <p className="text-[14px] text-foreground-muted">{data.invitedBy ?? "Someone"} invited you. Join to see the board and chat.</p>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => act({ action: "respond", accept: false }).then(onClose)}>Decline</Button>
                  <Button onClick={() => act({ action: "respond", accept: true })}>Join</Button>
                </div>
              </div>
            ) : (
              <>
                <SegmentedControl fill size="sm" className="mb-3" options={[{ value: "board", label: "Board" }, { value: "people", label: `People ${data.people.length}` }, { value: "notes", label: "Notes" }, { value: "chat", label: `Chat${data.comments.length ? ` ${data.comments.length}` : ""}` }]} value={tab} onChange={setTab} />
                <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
                  {tab === "board" && <Board data={data} act={act} owner={owner} mutate={mutate} />}
                  {tab === "people" && <People data={data} act={act} owner={owner} />}
                  {tab === "notes" && <Notes data={data} act={act} />}
                  {tab === "chat" && <Chat data={data} act={act} />}
                </div>
                <DialogFooter className="mt-3 justify-between">
                  <div className="flex flex-wrap gap-2">
                    {owner ? (
                      <Button variant="ghost" size="sm" className="hit-44 text-danger" onClick={() => { if (confirm(`Delete "${data.title}" for everyone? This can't be undone.`)) act({ action: "delete" }).then(onClose); }}><Trash2 className="size-4" /> Delete</Button>
                    ) : (
                      <Button variant="ghost" size="sm" className="hit-44" onClick={() => { if (confirm("Leave this project?")) act({ action: "remove", userId: data.people.find((p) => p.me)?.userId }).then(onClose); }}><LogOut className="size-4" /> Leave</Button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" className="hit-44" onClick={() => act({ action: "done", scope: "me", done: !data.doneForMe }, (d) => ({ ...d, doneForMe: !d.doneForMe }))}>
                      <Check className="size-4" /> {data.doneForMe ? "Not done for me" : "Done for me"}
                    </Button>
                    {owner && (
                      <Button size="sm" className="hit-44" onClick={() => act({ action: "done", scope: "everyone", done: !data.doneAt }, (d) => ({ ...d, doneAt: d.doneAt ? null : new Date().toISOString() }))}>
                        {data.doneAt ? "Reopen" : "Done for everyone"}
                      </Button>
                    )}
                  </div>
                </DialogFooter>
              </>
            )}
          </>
        )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Act = (body: Record<string, unknown>, optimistic?: (d: ProjectView) => ProjectView) => Promise<void>;

function AssigneeSelect({ data, value, onChange, label }: { data: ProjectView; value: string | null; onChange: (v: string | null) => void; label: string }) {
  return (
    <select aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="glass-control h-9 max-w-[9.5rem] shrink-0 truncate rounded-[10px] px-2 text-[16px] sm:text-[13px]">
      <option value="">Anyone</option>
      {data.people.map((p) => <option key={p.userId} value={p.userId}>{p.me ? "Me" : p.name.split(" ")[0]}</option>)}
    </select>
  );
}

function Board({ data, act, owner, mutate }: { data: ProjectView; act: Act; owner: boolean; mutate: KeyedMutator<ProjectView> }) {
  const [title, setTitle] = useState("");
  const [proposal, setProposal] = useState<{ title: string; assigneeId: string | null }[] | null>(null);
  const [splitting, setSplitting] = useState(false);
  const setItem = (item: ItemView, patch: Partial<ItemView>) =>
    act({ action: "item", itemId: item.id, ...patch }, (d) => ({ ...d, items: d.items.map((i) => (i.id === item.id ? { ...i, ...patch } : i)) }));

  const add = async () => {
    const t = title.trim();
    if (!t) return;
    setTitle("");
    const temp: ItemView = { id: `temp-${Date.now()}`, title: t, status: "todo", assigneeId: null, dueAt: null, position: 1e6 };
    await act({ action: "items", items: [{ title: t }] }, (d) => ({ ...d, items: [...d.items, temp] }));
  };

  const split = async () => {
    setSplitting(true);
    try {
      const { tasks } = await sharedPost<{ tasks: { title: string; assigneeId: string | null }[] }>(`/api/shared/${data.id}`, { action: "split" });
      setProposal(tasks.length ? tasks : null);
      if (!tasks.length) toast("No ideas this time. Add a few tasks yourself.");
    } catch (e) { toast.error((e as Error).message); }
    setSplitting(false);
  };

  if (proposal) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-[14px] text-foreground-muted">Here&rsquo;s a plan. Change anything, then add it to the board.</p>
        {proposal.map((t, i) => (
          <div key={i} className="glass-note flex items-center gap-2 rounded-[12px] p-2">
            <Input value={t.title} onChange={(e) => setProposal(proposal.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} className="h-9 min-w-0 flex-1 text-[16px] sm:text-[14px]" aria-label="Task" />
            <AssigneeSelect data={data} label="Who" value={t.assigneeId} onChange={(v) => setProposal(proposal.map((x, j) => (j === i ? { ...x, assigneeId: v } : x)))} />
            <button type="button" aria-label="Remove" className="hit-44 grid size-8 place-items-center text-foreground-muted" onClick={() => setProposal(proposal.filter((_, j) => j !== i))}><X className="size-4" /></button>
          </div>
        ))}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={() => setProposal(null)}>Cancel</Button>
          <Button size="sm" disabled={!proposal.some((t) => t.title.trim())} onClick={async () => { const items = proposal.filter((t) => t.title.trim()); setProposal(null); await act({ action: "items", items }); mutate(); }}>Add {proposal.length} tasks</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" maxLength={140} className="h-11 min-w-0 flex-1 text-[16px] sm:text-[14px]" aria-label="New task" />
        <Button type="submit" size="icon" className="size-11" aria-label="Add task" disabled={!title.trim()}><Plus className="size-4" /></Button>
      </form>
      {owner && data.people.length > 1 && data.items.length < 3 && (
        <Button variant="secondary" onClick={split} disabled={splitting} className="hit-44 self-start">
          {splitting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Split the work
        </Button>
      )}
      {data.items.length === 0 ? (
        <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">
          {owner && data.people.length > 1 ? "Add tasks, or tap Split the work for a fair plan you can edit." : owner ? "Add tasks here. Invite people in People, then split the work." : "No tasks yet. Add one, or wait for the owner to split the work."}
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = data.items.filter((i) => i.status === col.id);
            return (
              <section key={col.id} aria-label={col.label} className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 text-[13px] font-semibold text-foreground-muted">{col.label}<span className="tabular-nums">{items.length}</span></h3>
                {items.map((item) => (
                  <div key={item.id} className={cn("glass flex items-center gap-2 rounded-[14px] p-2 pl-1.5", item.id.startsWith("temp-") && "opacity-60")}>
                    <button
                      type="button"
                      aria-label={`Move to ${COLUMNS.find((c) => c.id === NEXT[item.status])!.label}`}
                      onClick={() => { setItem(item, { status: NEXT[item.status] }); if (navigator.vibrate) navigator.vibrate(8); }}
                      className={cn("hit-44 grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors", item.status === "done" ? "border-accent bg-accent text-white" : item.status === "doing" ? "border-accent" : "border-foreground/25")}
                    >
                      {item.status === "done" ? <Check className="size-3.5" /> : item.status === "doing" ? <span className="size-2.5 rounded-full bg-accent" /> : null}
                    </button>
                    <span className={cn("min-w-0 flex-1 text-[14px] leading-snug", item.status === "done" && "text-foreground-muted line-through")}>{item.title}</span>
                    <AssigneeSelect data={data} label={`Who does ${item.title}`} value={item.assigneeId} onChange={(v) => setItem(item, { assigneeId: v })} />
                    <button type="button" aria-label={`Delete ${item.title}`} className="hit-44 grid size-7 shrink-0 place-items-center text-foreground-muted" onClick={() => act({ action: "deleteItem", itemId: item.id }, (d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }))}><Trash2 className="size-3.5" /></button>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function People({ data, act, owner }: { data: ProjectView; act: Act; owner: boolean }) {
  const [q, setQ] = useState("");
  const [deb, setDeb] = useState("");
  useEffect(() => { const t = setTimeout(() => setDeb(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { data: found, isLoading } = useSWR<{ people: Person[] }>(deb.length >= 2 ? `/api/shared/people?q=${encodeURIComponent(deb)}` : null, fetcher);
  const inIt = new Set(data.people.map((p) => p.userId));
  const results = (found?.people ?? []).filter((p) => !inIt.has(p.id));

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2">
        {data.people.map((p) => (
          <li key={p.userId} className="glass flex items-center gap-3 rounded-[14px] p-3">
            <Face name={p.name} dim={p.status === "invited"} className="size-9 text-[12px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium">{p.me ? `${p.name} (you)` : p.name}{p.role === "owner" ? <span className="ml-1.5 text-[12px] font-normal text-foreground-muted">owner</span> : null}</p>
              {p.status === "invited" ? <p className="text-[12px] text-foreground-muted">Invited</p> : p.progress.total ? (
                <div className="mt-1 flex items-center gap-2"><Bar {...p.progress} /><span className="shrink-0 text-[12px] tabular-nums text-foreground-muted">{p.progress.done}/{p.progress.total}</span></div>
              ) : <p className="text-[12px] text-foreground-muted">{p.doneForMe ? "Done" : "No tasks yet"}</p>}
            </div>
            {!p.me && p.status === "active" && (
              <Button variant="secondary" size="sm" className="hit-44" onClick={() => act({ action: "nudge", userId: p.userId }).then(() => toast(`Sent ${p.name.split(" ")[0]} a friendly nudge.`))}>Nudge</Button>
            )}
            {owner && !p.me && (
              <button type="button" aria-label={`Remove ${p.name}`} className="hit-44 grid size-8 place-items-center text-foreground-muted" onClick={() => { if (confirm(`Remove ${p.name}?`)) act({ action: "remove", userId: p.userId }, (d) => ({ ...d, people: d.people.filter((x) => x.userId !== p.userId) })); }}><X className="size-4" /></button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <label className="relative">
          <span className="sr-only">Invite someone</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Invite a friend or classmate by name" className="h-11 pl-9 text-[16px] sm:text-[14px]" />
        </label>
        {deb.length >= 2 && (
          isLoading ? <p className="px-1 text-[13px] text-foreground-muted">Looking</p> : results.length === 0 ? (
            <p className="px-1 text-[13px] text-foreground-muted">No one found. You can invite friends and people at your school who can be found. A full email works too.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {results.map((p) => (
                <li key={p.id} className="glass-note flex items-center gap-3 rounded-[12px] p-2.5">
                  <Face name={p.name} />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{p.name}<span className="ml-1.5 text-[12px] text-foreground-muted">{p.why === "friend" ? "Friend" : "Your school"}</span></span>
                  <Button size="sm" className="hit-44" onClick={() => { setQ(""); act({ action: "invite", userId: p.id }).then(() => toast(`Invited ${p.name.split(" ")[0]}.`)); }}><UserPlus className="size-4" /> Invite</Button>
                </li>
              ))}
            </ul>
          )
        )}
      </div>
    </div>
  );
}

function Notes({ data, act }: { data: ProjectView; act: Act }) {
  const [text, setText] = useState(data.notes);
  const saved = useRef(data.notes);
  const editing = useRef(false);
  // Take others' edits when I'm not typing.
  useEffect(() => { if (!editing.current && data.notes !== saved.current) { saved.current = data.notes; setText(data.notes); } }, [data.notes]);
  const save = () => {
    editing.current = false;
    if (text === saved.current) return;
    saved.current = text;
    act({ action: "update", notes: text }, (d) => ({ ...d, notes: text }));
  };
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={text}
        onFocus={() => { editing.current = true; }}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        maxLength={8000}
        rows={12}
        placeholder="Shared notes: the plan, sources, who's presenting what. Everyone in the project can edit."
        className="glass-control min-h-[14rem] w-full resize-y rounded-[14px] p-3 text-[16px] leading-relaxed sm:text-[14px]"
      />
      <p className="text-[12px] text-foreground-muted">Saves when you tap away.</p>
    </div>
  );
}

function Chat({ data, act }: { data: ProjectView; act: Act }) {
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [showLink, setShowLink] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [data.comments.length]);
  const send = async () => {
    const b = body.trim();
    const l = link.trim();
    if (!b && !l) return;
    setBody(""); setLink(""); setShowLink(false);
    const me = data.people.find((p) => p.me);
    await act({ action: "comment", body: b, link: l || null }, (d) => ({ ...d, comments: [...d.comments, { id: `temp-${Date.now()}`, userId: me?.userId ?? "", name: me?.name ?? "You", body: b, link: l || null, at: new Date().toISOString(), me: true }] }));
  };
  const files = data.comments.filter((c) => c.link);
  return (
    <div className="flex flex-col gap-3">
      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Shared links and files">
          {files.slice(-6).map((c) => (
            <a key={c.id} href={c.link!} target="_blank" rel="noreferrer noopener" className="glass-control hit-44 inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-3 py-1.5 text-[12px]">
              <Link2 className="size-3.5 shrink-0" /> <span className="truncate">{new URL(c.link!).hostname.replace(/^www\./, "")}</span>
            </a>
          ))}
        </div>
      )}
      {data.comments.length === 0 ? (
        <p className="glass-note rounded-[14px] px-4 py-3 text-[14px] text-foreground-muted">Say hi, share a doc link, or @mention someone by first name.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.comments.map((c) => (
            <li key={c.id} className={cn("flex max-w-[85%] flex-col gap-0.5", c.me ? "self-end items-end" : "self-start")}>
              {!c.me && <span className="px-1 text-[12px] text-foreground-muted">{c.name}</span>}
              <span className={cn("rounded-[16px] px-3 py-2 text-[14px] leading-snug", c.me ? "bg-accent text-white" : "glass", c.id.startsWith("temp-") && "opacity-60")}>
                {c.body}
                {c.link && <a href={c.link} target="_blank" rel="noreferrer noopener" className="mt-1 block truncate text-[13px] underline underline-offset-2">{c.link}</a>}
              </span>
            </li>
          ))}
          <div ref={end} />
        </ul>
      )}
      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {showLink && <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a Google Doc, Slides or file link" inputMode="url" className="h-11 text-[16px] sm:text-[14px]" />}
        <div className="flex gap-2">
          <button type="button" aria-label="Add a link" aria-pressed={showLink} onClick={() => setShowLink((v) => !v)} className={cn("glass-control hit-44 grid size-11 shrink-0 place-items-center rounded-[12px]", showLink && "text-accent")}><Link2 className="size-4" /></button>
          <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message the group" maxLength={2000} className="h-11 min-w-0 flex-1 text-[16px] sm:text-[14px]" aria-label="Message" />
          <Button type="submit" size="icon" className="size-11" aria-label="Send" disabled={!body.trim() && !link.trim()}><Send className="size-4" /></Button>
        </div>
      </form>
    </div>
  );
}
