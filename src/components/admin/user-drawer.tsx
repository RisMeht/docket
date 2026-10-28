"use client";

import { useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { X, RefreshCw, BellRing, Megaphone, Ban, CheckCircle2, Send, Smartphone, CalendarDays, Link2, KeyRound, Sparkles, Clock, AlertTriangle, Trash2 } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SHOP } from "@/lib/rewards/catalog";
import { Card, Chip, Empty, Heatmap, Initials, minutes, pageName, timeAgo } from "@/components/admin/ui";

interface Profile {
  user: {
    id: string;
    name: string;
    email: string;
    timezone: string;
    isActive: boolean;
    guideSince?: string | null;
    createdAt: string;
    lastLoginAt: string | null;
    lastLoginMethod: string | null;
    loginCount: number;
    lastActiveAt: string | null;
    lastPath: string | null;
    totalOpens: number;
    totalActiveMinutes: number;
    emailVerified: boolean;
    emailNotifications: boolean;
    weeklySummary: boolean;
    workspaceLabel: string | null;
    scene: string | null;
    canvasReadOnly: boolean;
  };
  setup: {
    canvas: { connectionSource: string; canvasName: string | null; baseUrl: string; lastSyncedAt: string | null; lastSyncStatus: string | null; lastSyncError: string | null; tokenExpiresAt: string | null } | null;
    google: { email: string | null; since: string } | null;
    ics: { label: string; provider: string; lastSyncedAt: string | null; lastSyncError: string | null }[];
    push: { device: string; lastUsedAt: string | null }[];
    workspaces: { id: string; name: string; workspaceLabel: string | null }[];
  };
  counts: { courses: number; assignments: number; tasks: number; notes: number; lists: number; bugReports: number; completed: number; missing: number; events: number };
  activity: { days: { day: string; opens: number; activeMinutes: number }[]; streak: number; online: { path: string; idle: boolean; device: string | null; startedAt: string }[]; pages: { path: string; device: string | null; at: string }[]; topPages: { path: string; n: number }[] };
  ai: { d7: { requests: number; tokens: number }; d30: { requests: number; tokens: number } };
  syncs: { status: string; startedAt: string; error: string | null; created: number | null; updated: number | null }[];
  note: { note: string; tags: string[] };
  rewards?: { enabled: boolean; leagueOut: boolean; level: number; title: string; xp: number; spent: number; streak: number; badges: number; unlocked: number } | null;
  messages: { id: string; fromAdmin: boolean; body: string; createdAt: string; readAt: string | null }[];
}

async function post(url: string, body: unknown, method = "POST") {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work");
  return data;
}

export function UserDrawer({ userId, onClose, onPopup }: { userId: string | null; onClose: () => void; onPopup: (ids: string[]) => void }) {
  return (
    <AnimatePresence>
      {userId && (
        <>
          <motion.div key="scrim" className="fixed inset-0 z-[70] bg-black/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            key="drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            className="fixed inset-y-0 right-0 z-[71] flex w-full max-w-[640px] flex-col overflow-hidden border-l border-border bg-background shadow-2xl"
          >
            <DrawerBody userId={userId} onClose={onClose} onPopup={onPopup} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function DrawerBody({ userId, onClose, onPopup }: { userId: string; onClose: () => void; onPopup: (ids: string[]) => void }) {
  const { data: p, mutate } = useSWR<Profile>(`/api/admin/users/${userId}/profile`, fetcher, { refreshInterval: 60_000 });
  const [busy, setBusy] = useState<string | null>(null);
  const [pushOpen, setPushOpen] = useState(false);
  const [pushTitle, setPushTitle] = useState("");
  const [pushBody, setPushBody] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const { mutate: mutateAll } = useSWRConfig();

  async function deleteAccount() {
    setBusy("delete");
    try {
      await post(`/api/admin/users/${userId}`, {}, "DELETE");
      toast.success("Account deleted");
      await mutateAll((key) => typeof key === "string" && key.startsWith("/api/admin"));
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete the account");
    } finally {
      setBusy(null);
    }
  }

  async function action(name: string, body: object, success: string) {
    setBusy(name);
    try {
      await post(`/api/admin/users/${userId}/actions`, body);
      toast.success(success);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  }

  if (!p) {
    return (
      <div className="flex flex-1 flex-col gap-3 p-6">
        <div className="h-16 animate-pulse rounded-2xl bg-overlay-hover" />
        <div className="h-40 animate-pulse rounded-2xl bg-overlay-hover" />
        <div className="h-64 animate-pulse rounded-2xl bg-overlay-hover" />
      </div>
    );
  }
  const u = p.user;
  const online = p.activity.online.length ? (p.activity.online.some((t) => !t.idle) ? "active" : "idle") : null;
  const c = p.setup.canvas;
  const done = p.counts.assignments ? Math.round((p.counts.completed / p.counts.assignments) * 100) : 0;

  return (
    <>
      <header className="admin-hero relative shrink-0 px-6 pb-5 pt-5 text-white">
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
          <X className="size-4" />
        </button>
        <div className="flex items-center gap-4">
          <span className="relative">
            <Initials name={u.name} className="size-14 text-[18px] ring-2 ring-white/40" />
            {online && <span className={cn("absolute -bottom-0.5 -right-0.5 size-4 rounded-full border-2 border-white", online === "active" ? "bg-emerald-400" : "bg-amber-400")} />}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[24px] font-semibold tracking-tight">{u.name}</h2>
            <p className="truncate text-[13px] text-white/80">{u.email}</p>
            <p className="mt-1 text-[12px] text-white/70">
              {online ? `On ${pageName(p.activity.online[0].path)} right now` : `Last seen ${timeAgo(u.lastActiveAt)}${u.lastPath ? ` on ${pageName(u.lastPath)}` : ""}`} · joined {new Date(u.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          <HeroChip on={!!c}>{c ? `Canvas · ${c.connectionSource}` : "No Canvas"}</HeroChip>
          <HeroChip on={!!p.setup.google}>Google Calendar</HeroChip>
          <HeroChip on={p.setup.push.length > 0}>Push {p.setup.push.length ? `· ${p.setup.push.length}` : "off"}</HeroChip>
          {p.setup.ics.length > 0 && <HeroChip on>{p.setup.ics.length} iCal</HeroChip>}
          {u.canvasReadOnly && <HeroChip on>Read-only Canvas</HeroChip>}
          {u.guideSince && <HeroChip on>Docket Guide</HeroChip>}
          {!u.isActive && <HeroChip on={false}>Deactivated</HeroChip>}
        </div>
      </header>

      <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border bg-surface px-4 py-2.5">
        <ActionBtn icon={<Megaphone className="size-3.5" />} onClick={() => onPopup([u.id])}>
          Pop-up
        </ActionBtn>
        <ActionBtn
          icon={<BellRing className="size-3.5" />}
          busy={busy === "push"}
          onClick={() => setPushOpen((v) => !v)}
        >
          Push
        </ActionBtn>
        {c && (
          <ActionBtn icon={<RefreshCw className={cn("size-3.5", busy === "sync" && "animate-spin")} />} busy={busy === "sync"} onClick={() => action("sync", { action: "sync" }, "Synced their Canvas")}>
            Force sync
          </ActionBtn>
        )}
        <ActionBtn
          icon={<CheckCircle2 className="size-3.5" />}
          busy={busy === "guide"}
          onClick={() => action("guide", { action: "guide", on: !u.guideSince }, u.guideSince ? "Guide removed" : `${u.name} is a Guide now`)}
        >
          {u.guideSince ? "Remove Guide" : "Make Guide"}
        </ActionBtn>
        {u.isActive ? (
          <ActionBtn
            icon={<Ban className="size-3.5" />}
            danger
            busy={busy === "deactivate"}
            onClick={() => confirm(`Deactivate ${u.name}? They won't be able to sign in until you reactivate them.`) && action("deactivate", { action: "deactivate" }, "Deactivated")}
          >
            Deactivate
          </ActionBtn>
        ) : (
          <ActionBtn icon={<CheckCircle2 className="size-3.5" />} busy={busy === "reactivate"} onClick={() => action("reactivate", { action: "reactivate" }, "Reactivated")}>
            Reactivate
          </ActionBtn>
        )}
        <ActionBtn icon={<Trash2 className="size-3.5" />} danger busy={busy === "delete"} onClick={() => { setDeleteOpen((v) => !v); setDeleteText(""); }}>
          Delete account
        </ActionBtn>
      </div>

      <AnimatePresence initial={false}>
        {deleteOpen && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="shrink-0 overflow-hidden border-b border-border bg-danger-soft">
            <form className="flex flex-col gap-2.5 p-4" onSubmit={(e) => { e.preventDefault(); if (deleteText.trim().toLowerCase() === u.email.toLowerCase()) void deleteAccount(); }}>
              <p className="text-[13px] font-semibold text-danger">Permanently delete {u.name}&apos;s account?</p>
              <p className="text-[12px] leading-relaxed text-foreground-muted">This removes their account, Canvas connection, assignments, notes, tasks and rewards. It can&apos;t be undone. Type their email to confirm.</p>
              <input autoFocus value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder={u.email} aria-label="Type the student's email to confirm" className="glass-field h-9 rounded-[10px] px-3 text-[13px] outline-none" />
              <div className="flex gap-2">
                <button type="submit" disabled={deleteText.trim().toLowerCase() !== u.email.toLowerCase() || busy === "delete"} className="h-9 rounded-full bg-danger px-4 text-[13px] font-semibold text-white disabled:opacity-40">{busy === "delete" ? "Deleting…" : "Delete forever"}</button>
                <button type="button" onClick={() => setDeleteOpen(false)} className="h-9 rounded-full px-4 text-[13px] font-medium text-foreground-muted hover:text-foreground">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {pushOpen && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="shrink-0 overflow-hidden border-b border-border bg-surface">
            <form
              className="flex flex-col gap-2 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!pushTitle.trim()) return;
                void action("push", { action: "push", title: pushTitle.trim(), body: pushBody.trim() }, "Push sent").then(() => {
                  setPushOpen(false);
                  setPushTitle("");
                  setPushBody("");
                });
              }}
            >
              <p className="text-[12px] font-semibold text-foreground-muted">Push notification to {u.name.split(" ")[0]}&apos;s devices</p>
              <input autoFocus value={pushTitle} onChange={(e) => setPushTitle(e.target.value)} placeholder="Title" maxLength={120} className="glass-field h-9 rounded-[10px] px-3 text-[13px] outline-none" />
              <input value={pushBody} onChange={(e) => setPushBody(e.target.value)} placeholder="Message (optional)" maxLength={400} className="glass-field h-9 rounded-[10px] px-3 text-[13px] outline-none" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPushOpen(false)} className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground-muted">
                  Cancel
                </button>
                <button disabled={!pushTitle.trim() || busy === "push"} className="glass-tint rounded-full px-4 py-1.5 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
                  Send push
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 overflow-y-auto overscroll-contain bg-background p-4 sm:p-5">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label="Streak" value={p.activity.streak ? `${p.activity.streak} days` : "—"} />
            <Stat label="Time in app" value={minutes(u.totalActiveMinutes)} />
            <Stat label="Visits" value={u.totalOpens} />
            <Stat label="Sign-ins" value={u.loginCount} sub={u.lastLoginMethod ?? undefined} />
          </div>

          <Card title="Activity, last 13 weeks">
            <Heatmap days={p.activity.days} />
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card title="Page history">
              {p.activity.pages.length ? (
                <ol className="relative flex max-h-72 flex-col gap-2 overflow-y-auto pl-4 before:absolute before:inset-y-1 before:left-[5px] before:w-px before:bg-border">
                  {p.activity.pages.map((v, i) => (
                    <li key={i} className="relative text-[13px]">
                      <span className="absolute -left-4 top-1.5 size-2.5 rounded-full border-2 border-surface bg-accent" />
                      <span className="font-medium text-foreground">{pageName(v.path)}</span>
                      <span className="text-foreground-subtle">
                        {" "}
                        · {timeAgo(v.at)}
                        {v.device === "mobile" ? " · phone" : ""}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <Empty>No page history yet (it started Oct 7).</Empty>
              )}
            </Card>
            <Card title="Favourite pages">
              {p.activity.topPages.length ? (
                <ul className="flex flex-col gap-2">
                  {p.activity.topPages.map((t) => (
                    <li key={t.path} className="flex items-center gap-2 text-[13px]">
                      <span className="w-24 shrink-0 truncate font-medium text-foreground">{pageName(t.path)}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${(t.n / p.activity.topPages[0].n) * 100}%` }} />
                      </span>
                      <span className="w-6 text-right tabular-nums text-foreground-subtle">{t.n}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Nothing yet.</Empty>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-3 text-[12px] text-foreground-muted">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-accent" /> {p.ai.d7.requests} AI asks this week
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="size-3.5" /> {u.timezone.replace("_", " ")}
                </span>
              </div>
            </Card>
          </div>

          <Card title="Their Docket">
            <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
              {(
                [
                  ["Classes", p.counts.courses],
                  ["Assignments", p.counts.assignments],
                  ["Done", `${done}%`],
                  ["Missing", p.counts.missing],
                  ["Tasks", p.counts.tasks],
                  ["Notes", p.counts.notes],
                ] as const
              ).map(([label, v]) => (
                <div key={label} className="rounded-[12px] bg-overlay-hover px-2 py-2.5">
                  <p className={cn("text-[18px] font-semibold tabular-nums text-foreground", label === "Missing" && Number(v) > 5 && "text-danger")}>{v}</p>
                  <p className="text-[11px] text-foreground-muted">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-foreground-subtle">Counts only. Their notes, tasks and messages stay private.</p>
          </Card>

          <Card title="Rewards">
            {!p.rewards ? (
              <p className="text-[13px] text-foreground-muted">Hasn&apos;t opened Rewards yet.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-5">
                  {(
                    [
                      ["Level", `${p.rewards.level}`],
                      ["XP", p.rewards.xp],
                      ["Streak", `${p.rewards.streak} days`],
                      ["Badges", p.rewards.badges],
                      ["Unlocked", p.rewards.unlocked],
                    ] as const
                  ).map(([label, v]) => (
                    <div key={label} className="rounded-[12px] bg-overlay-hover px-2 py-2.5">
                      <p className="text-[18px] font-semibold tabular-nums text-foreground">{v}</p>
                      <p className="text-[11px] text-foreground-muted">{label}</p>
                    </div>
                  ))}
                </div>
                <RewardPowers onAct={(body, ok) => action(String((body as { action: string }).action), body, ok)} busy={busy} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Chip tone="accent">{p.rewards.title}</Chip>
                  <Chip tone={p.rewards.enabled ? "good" : "warn"}>{p.rewards.enabled ? "Rewards on" : "Rewards off"}</Chip>
                  <Chip tone={p.rewards.leagueOut ? "warn" : "neutral"}>{p.rewards.leagueOut ? "Left the league" : "In the league"}</Chip>
                  <Chip>{p.rewards.spent} XP spent</Chip>
                </div>
              </>
            )}
          </Card>

          <Card title="Setup and health">
            <ul className="flex flex-col divide-y divide-border text-[13px]">
              <HealthRow icon={<Link2 className="size-4" />} label="Canvas" ok={!!c && c.lastSyncStatus !== "error"}>
                {c ? (
                  <>
                    {c.canvasName} · {c.connectionSource} · synced {timeAgo(c.lastSyncedAt)}
                    {c.lastSyncError && <span className="block text-danger">{c.lastSyncError}</span>}
                    {c.tokenExpiresAt && <span className="block text-foreground-subtle">Token expires {new Date(c.tokenExpiresAt).toLocaleDateString()}</span>}
                  </>
                ) : (
                  "Not connected"
                )}
              </HealthRow>
              <HealthRow icon={<CalendarDays className="size-4" />} label="Google Calendar" ok={!!p.setup.google}>
                {p.setup.google ? `${p.setup.google.email ?? "connected"} · since ${new Date(p.setup.google.since).toLocaleDateString()}` : "Not connected"}
              </HealthRow>
              {p.setup.ics.map((f, i) => (
                <HealthRow key={i} icon={<CalendarDays className="size-4" />} label={f.label} ok={!f.lastSyncError}>
                  {f.provider} · {f.lastSyncError ?? `read ${timeAgo(f.lastSyncedAt)}`}
                </HealthRow>
              ))}
              <HealthRow icon={<Smartphone className="size-4" />} label="Devices with push" ok={p.setup.push.length > 0}>
                {p.setup.push.length ? p.setup.push.map((d) => d.device).join(", ") : "None"}
              </HealthRow>
              <HealthRow icon={<KeyRound className="size-4" />} label="Email" ok={u.emailNotifications}>
                {u.emailNotifications ? "Reminders on" : "Reminders off"} · weekly summary {u.weeklySummary ? "on" : "off"}
              </HealthRow>
              {p.setup.workspaces.length > 0 && (
                <HealthRow icon={<Link2 className="size-4" />} label="Linked workspaces" ok>
                  {p.setup.workspaces.map((w) => w.workspaceLabel || w.name).join(", ")}
                </HealthRow>
              )}
            </ul>
            {p.syncs.length > 0 && (
              <div className="mt-3 flex items-center gap-1" title="Last 10 syncs, newest first">
                {p.syncs.map((s, i) => (
                  <span key={i} title={`${new Date(s.startedAt).toLocaleString()}: ${s.status}${s.error ? ` (${s.error})` : ""}`} className={cn("h-5 flex-1 rounded-[4px]", s.status === "success" ? "bg-success/70" : s.status === "error" ? "bg-danger/80" : "bg-warning/70")} />
                ))}
              </div>
            )}
          </Card>

          <NoteCard userId={u.id} initial={p.note} />
          <Thread userId={u.id} name={u.name} messages={p.messages} onSent={() => mutate()} />
        </div>
      </div>
    </>
  );
}

function HeroChip({ on, children }: { on: boolean; children: React.ReactNode }) {
  return <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold", on ? "bg-white/22 text-white" : "bg-black/15 text-white/60 line-through decoration-white/40")}>{children}</span>;
}

function ActionBtn({ icon, children, onClick, danger, busy }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean; busy?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-60", danger ? "text-danger hover:bg-danger/10" : "bg-overlay-hover text-foreground hover:bg-overlay-hover-strong")}
    >
      {icon}
      {children}
    </button>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-[16px] border border-border/70 bg-surface px-3 py-2.5">
      <p className="text-[12px] font-semibold text-foreground-subtle">{label}</p>
      <p className="text-[20px] font-semibold tabular-nums text-foreground">{value}</p>
      {sub && <p className="text-[11px] text-foreground-muted">{sub}</p>}
    </div>
  );
}

function HealthRow({ icon, label, ok, children }: { icon: React.ReactNode; label: string; ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 py-2.5">
      <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full", ok ? "bg-success/12 text-success" : "bg-overlay-hover text-foreground-subtle")}>{ok ? icon : <AlertTriangle className="size-4" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-foreground">{label}</span>
        <span className="block text-[13px] text-foreground-muted">{children}</span>
      </span>
    </li>
  );
}

function NoteCard({ userId, initial }: { userId: string; initial: { note: string; tags: string[] } }) {
  const [note, setNote] = useState(initial.note);
  const [tags, setTags] = useState(initial.tags);
  const [tag, setTag] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const save = (body: object) => post(`/api/admin/notes/${userId}`, body, "PUT").catch(() => toast.error("Couldn't save the note"));
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return (
    <Card title="Your private note" action={<span className="text-[11px] text-foreground-subtle">only you see this</span>}>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {tags.map((t) => (
          <button
            key={t}
            onClick={() => {
              const next = tags.filter((x) => x !== t);
              setTags(next);
              void save({ tags: next });
            }}
            className="group"
          >
            <Chip tone="accent">
              {t} <span className="opacity-50 group-hover:opacity-100">×</span>
            </Chip>
          </button>
        ))}
        <input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && tag.trim()) {
              const next = [...new Set([...tags, tag.trim()])];
              setTags(next);
              setTag("");
              void save({ tags: next });
            }
          }}
          placeholder="+ tag (Enter)"
          className="w-28 bg-transparent text-[12px] outline-none placeholder:text-foreground-subtle"
        />
      </div>
      <textarea
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          if (timer.current) clearTimeout(timer.current);
          const v = e.target.value;
          timer.current = setTimeout(() => void save({ note: v }), 700);
        }}
        rows={3}
        placeholder="Beta tester, friend of…, asked about…"
        className="glass-field w-full resize-none rounded-[12px] px-3 py-2 text-[13px] outline-none"
      />
    </Card>
  );
}

function Thread({ userId, name, messages, onSent }: { userId: string; name: string; messages: Profile["messages"]; onSent: () => void }) {
  const [text, setText] = useState("");
  const [push, setPush] = useState(true);
  const [sending, setSending] = useState(false);
  async function send() {
    if (!text.trim()) return;
    setSending(true);
    try {
      await post("/api/admin/messages", { userIds: [userId], body: text.trim(), push });
      setText("");
      toast.success(`Sent to ${name}`);
      onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send");
    } finally {
      setSending(false);
    }
  }
  return (
    <Card title={`Messages with ${name.split(" ")[0]}`}>
      <div className="mb-3 flex max-h-72 flex-col gap-2 overflow-y-auto">
        {messages.length === 0 ? (
          <p className="text-[13px] text-foreground-muted">No messages yet. They&apos;ll see yours in their bell and can reply.</p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={cn("max-w-[85%] rounded-[16px] px-3 py-2 text-[13px]", m.fromAdmin ? "self-end rounded-br-[6px] bg-accent text-accent-foreground" : "self-start rounded-bl-[6px] bg-overlay-hover text-foreground")}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={cn("mt-0.5 text-[11px]", m.fromAdmin ? "text-accent-foreground/70" : "text-foreground-subtle")}>
                {timeAgo(m.createdAt)}
                {m.fromAdmin && (m.readAt ? " · read" : " · sent")}
              </p>
            </div>
          ))
        )}
      </div>
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send();
          }}
          rows={2}
          placeholder={`Message ${name.split(" ")[0]}…  (⌘↩ to send)`}
          className="glass-field min-h-[44px] flex-1 resize-none rounded-[14px] px-3 py-2 text-[13px] outline-none"
        />
        <button onClick={send} disabled={sending || !text.trim()} className="glass-tint flex size-10 items-center justify-center rounded-full text-accent-foreground disabled:opacity-50" aria-label="Send">
          <Send className="size-4" />
        </button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-[12px] text-foreground-muted">
        <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> Also send a push notification
      </label>
    </Card>
  );
}

/** Admin powers over one student's Rewards: gems, items, freezes, league. */
function RewardPowers({ onAct, busy }: { onAct: (body: object, ok: string) => void; busy: string | null }) {
  const [gems, setGems] = useState("100");
  const [note, setNote] = useState("");
  const [item, setItem] = useState("");
  const field = "h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[13px] outline-none";
  const btn = "h-9 rounded-full bg-foreground px-3.5 text-[13px] font-semibold text-background disabled:opacity-50";
  const groups = [...new Set(SHOP.map((i) => i.kind))];
  return (
    <div className="mt-3 flex flex-col gap-2.5 rounded-[14px] border border-dashed border-border p-3">
      <p className="text-[12px] font-semibold text-foreground-subtle">Admin powers</p>
      <div className="flex flex-wrap items-center gap-2">
        <input value={gems} onChange={(e) => setGems(e.target.value.replace(/[^-0-9]/g, ""))} className={cn(field, "w-20 tabular-nums")} aria-label="Gems" />
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={140} placeholder="Note (optional)" className={cn(field, "min-w-0 flex-1")} />
        <button disabled={busy === "gems" || !Number(gems)} onClick={() => onAct({ action: "gems", amount: Number(gems), note: note || undefined }, Number(gems) > 0 ? `Gave ${gems} gems` : `Took ${-Number(gems)} gems`)} className={btn}>
          {Number(gems) < 0 ? "Take gems" : "Give gems"}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={item} onChange={(e) => setItem(e.target.value)} className={cn(field, "min-w-0 flex-1")}>
          <option value="">Give an item…</option>
          {groups.map((k) => (
            <optgroup key={k} label={k}>
              {SHOP.filter((i) => i.kind === k).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                  {i.giftOnly ? " (gift only)" : i.guideOnly ? " (Guide)" : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button disabled={!item || busy === "item"} onClick={() => onAct({ action: "item", itemId: item }, "Item given")} className={btn}>
          Give
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy === "freezes"} onClick={() => onAct({ action: "freezes", n: 1 }, "Gave a streak freeze")} className="h-9 rounded-full bg-sky-500/15 px-3.5 text-[13px] font-semibold text-sky-700 dark:text-sky-300">
          +1 freeze
        </button>
        <button disabled={busy === "freezes"} onClick={() => onAct({ action: "freezes", n: 3 }, "Gave 3 streak freezes")} className="h-9 rounded-full bg-sky-500/15 px-3.5 text-[13px] font-semibold text-sky-700 dark:text-sky-300">
          +3 freezes
        </button>
        <span className="flex-1" />
        <button disabled={busy === "league"} onClick={() => onAct({ action: "league", delta: -1 }, "Moved down a league")} className="h-9 rounded-full bg-overlay-hover px-3.5 text-[13px] font-semibold text-foreground">
          League down
        </button>
        <button disabled={busy === "league"} onClick={() => onAct({ action: "league", delta: 1 }, "Promoted a league")} className="h-9 rounded-full bg-emerald-500/15 px-3.5 text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">
          Promote
        </button>
      </div>
    </div>
  );
}
