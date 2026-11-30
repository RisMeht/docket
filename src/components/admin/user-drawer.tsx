"use client";

import { useState } from "react";
import { TIERS, type GuideTier } from "@/lib/guide-tiers";
import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { SPRING } from "@/lib/motion";
import { X, RefreshCw, BellRing, Megaphone, Ban, CheckCircle2, Send, Smartphone, CalendarDays, Link2, KeyRound, AlertTriangle, Trash2 } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SHOP } from "@/lib/rewards/catalog";
import { Card, Chip, Heatmap, Initials, minutes, timeAgo } from "@/components/admin/ui";

interface Profile {
  user: {
    id: string;
    name: string;
    email: string;
    timezone: string;
    isActive: boolean;
    guideSince?: string | null;
    guideTier?: GuideTier | null;
    createdAt: string;
    lastLoginAt: string | null;
    lastLoginMethod: string | null;
    loginCount: number;
    lastActiveAt: string | null;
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
  activity: { days: { day: string; opens: number; activeMinutes: number }[]; streak: number; online: { idle: boolean; device: string | null; startedAt: string }[] };
  ai: { d7: { requests: number; tokens: number }; d30: { requests: number; tokens: number } };
  syncs: { status: string; startedAt: string; error: string | null; created: number | null; updated: number | null }[];
  rewards?: { enabled: boolean; leagueOut: boolean; level: number; title: string; xp: number; spent: number; streak: number; badges: number; unlocked: number } | null;
  messages: { id: string; fromAdmin: boolean; body: string; createdAt: string; readAt: string | null }[];
  received: { id: string; title: string; kind: string; seenAt: string; clickedAt: string | null; dismissedAt: string | null }[];
}

async function post(url: string, body: unknown, method = "POST") {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work");
  return data;
}

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity" },
  { id: "rewards", label: "Rewards" },
  { id: "messages", label: "Messages" },
  { id: "account", label: "Account" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const KIND: Record<string, string> = { note: "Notification", banner: "Banner", popup: "Pop-up", urgent: "Urgent", review: "Review", rate: "Rating", invite: "Invite" };

/** A student's profile. A side panel on desktop, a full screen on phones
 * (swipe in from the left edge to go back). Counts and setup only: their
 * grades, assignment titles and notes stay private. */
export function UserDrawer({ userId, onClose, onPopup }: { userId: string | null; onClose: () => void; onPopup: (ids: string[]) => void }) {
  const drag = useDragControls();
  return (
    <AnimatePresence>
      {userId && (
        <>
          <motion.div key="scrim" className="fixed inset-0 z-[70] bg-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.aside
            key="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Student profile"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={SPRING.default}
            drag="x"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 0.9 }}
            onDragEnd={(_, i) => (i.offset.x > 110 || i.velocity.x > 600) && onClose()}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
            className="admin-root fixed inset-y-0 right-0 z-[71] flex w-full flex-col overflow-hidden bg-[var(--admin-canvas)] shadow-2xl lg:max-w-[600px] lg:border-l lg:border-[var(--admin-line)]"
          >
            <div aria-hidden onPointerDown={(e) => drag.start(e)} className="absolute inset-y-0 left-0 z-10 w-5 touch-none lg:hidden" />
            <DrawerBody key={userId} userId={userId} onClose={onClose} onPopup={onPopup} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function DrawerBody({ userId, onClose, onPopup }: { userId: string; onClose: () => void; onPopup: (ids: string[]) => void }) {
  const { data: p, mutate } = useSWR<Profile>(`/api/admin/users/${userId}/profile`, fetcher, { refreshInterval: 120_000 });
  const [tab, setTab] = useState<Tab>("overview");
  const [now] = useState(() => Date.now());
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

  const top = "pt-[calc(var(--sat,env(safe-area-inset-top))+0.75rem)] lg:pt-5";
  if (!p) {
    return (
      <div className={cn("flex flex-1 flex-col gap-3 px-5", top)}>
        <div className="lg-skeleton h-16 rounded-[18px]" />
        <div className="lg-skeleton h-10 rounded-full" />
        <div className="lg-skeleton h-64 rounded-[18px]" />
      </div>
    );
  }
  const u = p.user;
  const first = u.name.split(" ")[0];
  const online = p.activity.online.length ? (p.activity.online.some((t) => !t.idle) ? "active" : "idle") : null;
  const c = p.setup.canvas;
  const done = p.counts.assignments ? Math.round((p.counts.completed / p.counts.assignments) * 100) : 0;
  const issues = [c?.lastSyncStatus === "error" && "Canvas sync is failing", c?.tokenExpiresAt && Date.parse(c.tokenExpiresAt) - now < 7 * 86400_000 && "Canvas token expires soon", !c && "No Canvas yet", !u.isActive && "Account is deactivated"].filter(Boolean) as string[];

  return (
    <>
      <header className={cn("shrink-0 border-b border-[var(--admin-line)] px-5", top)}>
        <div className="flex items-start gap-3.5">
          <span className="relative shrink-0">
            <Initials name={u.name} className="size-14 text-[18px]" />
            {online && <span className={cn("absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-[var(--admin-canvas)]", online === "active" ? "bg-success" : "bg-warning")} />}
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="truncate text-[22px] font-semibold tracking-tight text-foreground">{u.name}</h2>
            <p className="truncate text-[13px] text-foreground-muted">{u.email}</p>
            <p className="mt-0.5 text-[12px] text-foreground-subtle">
              {online ? "In Docket now" : `Seen ${timeAgo(u.lastActiveAt)}`} · joined {new Date(u.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="admin-field grid size-9 shrink-0 place-items-center rounded-full text-foreground-muted hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {u.guideTier && <Chip tone="accent">{TIERS[u.guideTier].name}</Chip>}
          {!u.isActive && <Chip tone="bad">Deactivated</Chip>}
          <Chip tone={!c ? "warn" : c.lastSyncStatus === "error" ? "bad" : "neutral"}>{!c ? "No Canvas" : c.lastSyncStatus === "error" ? "Canvas failing" : `Canvas · ${c.connectionSource}`}</Chip>
          {p.setup.google && <Chip>Google Calendar</Chip>}
          {p.setup.push.length > 0 && <Chip>Push on {p.setup.push.length === 1 ? "1 device" : `${p.setup.push.length} devices`}</Chip>}
          {u.canvasReadOnly && <Chip>Read-only Canvas</Chip>}
        </div>
        <div className="no-scrollbar -mx-5 mt-3.5 flex gap-1.5 overflow-x-auto px-5">
          <ActionBtn primary icon={<Send className="size-3.5" />} onClick={() => setTab("messages")}>Message</ActionBtn>
          <ActionBtn icon={<Megaphone className="size-3.5" />} onClick={() => onPopup([u.id])}>Notify</ActionBtn>
          <ActionBtn icon={<BellRing className="size-3.5" />} onClick={() => setPushOpen((v) => !v)} disabled={!p.setup.push.length}>Push</ActionBtn>
          {c && (
            <ActionBtn icon={<RefreshCw className={cn("size-3.5", busy === "sync" && "animate-spin")} />} busy={busy === "sync"} onClick={() => action("sync", { action: "sync" }, "Synced their Canvas")}>
              Sync Canvas
            </ActionBtn>
          )}
        </div>
        <AnimatePresence initial={false}>
          {pushOpen && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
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
              <div className="flex flex-col gap-2 pt-3">
                <p className="text-[12px] text-foreground-muted">A push to {first}&apos;s devices only. It doesn&apos;t appear in their bell.</p>
                <input autoFocus value={pushTitle} onChange={(e) => setPushTitle(e.target.value)} placeholder="Title" maxLength={120} className="admin-input h-10 rounded-[12px] px-3 text-[14px]" />
                <input value={pushBody} onChange={(e) => setPushBody(e.target.value)} placeholder="Message (optional)" maxLength={400} className="admin-input h-10 rounded-[12px] px-3 text-[14px]" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setPushOpen(false)} className="h-9 rounded-full px-3 text-[13px] font-semibold text-foreground-muted">Cancel</button>
                  <button disabled={!pushTitle.trim() || busy === "push"} className="h-9 rounded-full bg-foreground px-4 text-[13px] font-semibold text-background disabled:opacity-40">Send push</button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
        <nav className="no-scrollbar -mx-5 mt-2 flex overflow-x-auto px-3" aria-label="Profile sections">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id} className={cn("relative h-11 shrink-0 px-3 text-[14px] font-semibold transition-colors", tab === t.id ? "text-foreground" : "text-foreground-muted hover:text-foreground")}>
              {t.label}
              {t.id === "messages" && p.messages.some((m) => !m.fromAdmin && !m.readAt) && <span className="ml-1 inline-block size-1.5 -translate-y-0.5 rounded-full bg-accent" />}
              {tab === t.id && <motion.span layoutId="profile-tab" transition={SPRING.snappy} className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-foreground" />}
            </button>
          ))}
        </nav>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--sab,env(safe-area-inset-bottom))+1.5rem)] pt-4 sm:px-5">
        <div className="flex flex-col gap-3">
          {tab === "overview" && (
            <>
              {issues.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-[14px] bg-warning/10 px-3.5 py-3 text-[13px] text-foreground">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                  <span>{issues.join(". ")}.</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Streak" value={p.activity.streak ? `${p.activity.streak}d` : "–"} />
                <Stat label="This week" value={minutes(p.activity.days.filter((d) => now - Date.parse(d.day) < 7 * 86400_000).reduce((a, d) => a + d.activeMinutes, 0))} />
                <Stat label="All time" value={minutes(u.totalActiveMinutes)} />
                <Stat label="Visits" value={u.totalOpens} />
              </div>
              <Card title="Their Docket" sub="Counts only. Their work, notes and tasks stay private.">
                <div className="grid grid-cols-3 gap-y-3 sm:grid-cols-6">
                  {(
                    [
                      ["Classes", p.counts.courses],
                      ["Assignments", p.counts.assignments],
                      ["Done", `${done}%`],
                      ["Overdue", p.counts.missing],
                      ["Tasks", p.counts.tasks],
                      ["Notes", p.counts.notes],
                    ] as const
                  ).map(([label, v]) => (
                    <div key={label}>
                      <p className={cn("text-[20px] font-semibold tabular-nums text-foreground", label === "Overdue" && Number(v) > 5 && "text-danger")}>{v}</p>
                      <p className="text-[12px] text-foreground-muted">{label}</p>
                    </div>
                  ))}
                </div>
              </Card>
              <Card title="Last 13 weeks">
                <Heatmap days={p.activity.days} />
              </Card>
            </>
          )}

          {tab === "activity" && (
            <>
              <Card title="Sign-ins and use">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
                  <Fact label="Last sign-in" value={u.lastLoginAt ? `${timeAgo(u.lastLoginAt)}${u.lastLoginMethod ? ` with ${u.lastLoginMethod}` : ""}` : "Never"} />
                  <Fact label="Sign-ins" value={String(u.loginCount)} />
                  <Fact label="Assistant" value={`${p.ai.d7.requests} this week · ${p.ai.d30.requests} in 30 days`} />
                  <Fact label="Time zone" value={u.timezone.replace(/_/g, " ")} />
                  <Fact label="Open now" value={p.activity.online.length ? p.activity.online.map((t) => t.device ?? "a tab").join(", ") : "Not open"} />
                  <Fact label="Docket events" value={String(p.counts.events)} />
                </dl>
              </Card>
              <Card title="Canvas syncs" sub={p.syncs.length ? "Last 10, newest first" : undefined}>
                {p.syncs.length === 0 ? (
                  <p className="text-[13px] text-foreground-muted">No syncs yet.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-[var(--admin-line)] text-[13px]">
                    {p.syncs.map((s, i) => (
                      <li key={i} className="flex items-center gap-2.5 py-2">
                        <span className={cn("size-2 shrink-0 rounded-full", s.status === "success" ? "bg-success" : s.status === "error" ? "bg-danger" : "bg-warning")} />
                        <span className="text-foreground">{timeAgo(s.startedAt)}</span>
                        <span className="min-w-0 flex-1 truncate text-foreground-muted">{s.error ?? (s.status === "success" ? `${s.created ?? 0} new, ${s.updated ?? 0} updated` : s.status)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          )}

          {tab === "rewards" && (
            <Card title="Rewards">
              {!p.rewards ? (
                <p className="text-[13px] text-foreground-muted">{first} hasn&apos;t opened Rewards yet.</p>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-y-3 sm:grid-cols-5">
                    {(
                      [
                        ["Level", `${p.rewards.level}`],
                        ["XP", p.rewards.xp],
                        ["Streak", `${p.rewards.streak}d`],
                        ["Badges", p.rewards.badges],
                        ["Unlocked", p.rewards.unlocked],
                      ] as const
                    ).map(([label, v]) => (
                      <div key={label}>
                        <p className="text-[20px] font-semibold tabular-nums text-foreground">{v}</p>
                        <p className="text-[12px] text-foreground-muted">{label}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Chip tone="accent">{p.rewards.title}</Chip>
                    <Chip tone={p.rewards.enabled ? "good" : "warn"}>{p.rewards.enabled ? "Rewards on" : "Rewards off"}</Chip>
                    <Chip tone={p.rewards.leagueOut ? "warn" : "neutral"}>{p.rewards.leagueOut ? "Left the league" : "In the league"}</Chip>
                    <Chip>{p.rewards.spent} XP spent</Chip>
                  </div>
                  <RewardPowers onAct={(body, ok) => action(String((body as { action: string }).action), body, ok)} busy={busy} />
                </>
              )}
            </Card>
          )}

          {tab === "messages" && (
            <>
              <Thread userId={u.id} name={u.name} messages={p.messages} onSent={() => mutate()} />
              <Card title="What reached them" sub="Broadcasts they've seen, newest first">
                {p.received.length === 0 ? (
                  <p className="text-[13px] text-foreground-muted">Nothing yet.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-[var(--admin-line)] text-[13px]">
                    {p.received.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-foreground">{r.title}</span>
                          <span className="text-[12px] text-foreground-muted">{KIND[r.kind] ?? r.kind} · {timeAgo(r.seenAt)}</span>
                        </span>
                        <Chip tone={r.clickedAt ? "good" : "neutral"}>{r.clickedAt ? "Tapped" : r.dismissedAt ? "Dismissed" : "Seen"}</Chip>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          )}

          {tab === "account" && (
            <>
              <Card title="Setup and health">
                <ul className="flex flex-col divide-y divide-[var(--admin-line)] text-[13px]">
                  <HealthRow icon={<Link2 className="size-4" />} label="Canvas" ok={!!c && c.lastSyncStatus !== "error"}>
                    {c ? (
                      <>
                        {[c.canvasName, c.connectionSource, `synced ${timeAgo(c.lastSyncedAt)}`].filter(Boolean).join(" · ")}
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
                    {u.emailVerified ? "Verified" : "Not verified"} · reminders {u.emailNotifications ? "on" : "off"} · weekly summary {u.weeklySummary ? "on" : "off"}
                  </HealthRow>
                  {p.setup.workspaces.length > 0 && (
                    <HealthRow icon={<Link2 className="size-4" />} label="Linked workspaces" ok>
                      {p.setup.workspaces.map((w) => w.workspaceLabel || w.name).join(", ")}
                    </HealthRow>
                  )}
                </ul>
              </Card>

              <Card title="Guide">
                <div className="flex items-center gap-3">
                  <p className="flex-1 text-[13px] text-foreground-muted">{u.guideTier ? `${TIERS[u.guideTier].name}${u.guideSince ? ` since ${new Date(u.guideSince).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}` : "Not a Guide"}</p>
                  <select
                    aria-label="Guide tier"
                    disabled={busy === "guide"}
                    value={u.guideTier ?? ""}
                    onChange={(e) => {
                      const tier = (e.target.value || null) as GuideTier | null;
                      if (!tier && !window.confirm(`Take Guide away from ${u.name}? They keep their items.`)) return;
                      void action("guide", { action: "guide", tier }, tier ? `${u.name} is ${tier === "og" ? "an" : "a"} ${TIERS[tier].name} now` : "Guide removed");
                    }}
                    className="admin-field h-9 rounded-full px-3 text-[13px] font-semibold outline-none disabled:opacity-60"
                  >
                    <option value="">None</option>
                    <option value="rising">Rising</option>
                    <option value="guide">Guide</option>
                    <option value="og">OG</option>
                  </select>
                </div>
              </Card>

              <Card title="Access">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <p className="flex-1 text-[13px] text-foreground-muted">{u.isActive ? `${first} can sign in. Deactivating keeps their data and blocks sign-in.` : `${first} can't sign in until you reactivate them.`}</p>
                    {u.isActive ? (
                      <ActionBtn danger icon={<Ban className="size-3.5" />} busy={busy === "deactivate"} onClick={() => confirm(`Deactivate ${u.name}? They won't be able to sign in until you reactivate them.`) && action("deactivate", { action: "deactivate" }, "Deactivated")}>
                        Deactivate
                      </ActionBtn>
                    ) : (
                      <ActionBtn icon={<CheckCircle2 className="size-3.5" />} busy={busy === "reactivate"} onClick={() => action("reactivate", { action: "reactivate" }, "Reactivated")}>
                        Reactivate
                      </ActionBtn>
                    )}
                  </div>
                  {!deleteOpen ? (
                    <div className="flex items-center gap-3 border-t border-[var(--admin-line)] pt-3">
                      <p className="flex-1 text-[13px] text-foreground-muted">Delete removes their account and everything in it. It can&apos;t be undone.</p>
                      <ActionBtn danger icon={<Trash2 className="size-3.5" />} onClick={() => { setDeleteOpen(true); setDeleteText(""); }}>
                        Delete
                      </ActionBtn>
                    </div>
                  ) : (
                    <form className="flex flex-col gap-2.5 rounded-[14px] bg-danger/8 p-3.5" onSubmit={(e) => { e.preventDefault(); if (deleteText.trim().toLowerCase() === u.email.toLowerCase()) void deleteAccount(); }}>
                      <p className="text-[13px] font-semibold text-danger">Permanently delete {u.name}&apos;s account?</p>
                      <p className="text-[12px] leading-relaxed text-foreground-muted">This removes their account, Canvas connection, assignments, notes, tasks and rewards. Type their email to confirm.</p>
                      <input autoFocus value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder={u.email} aria-label="Type the student's email to confirm" className="admin-input h-10 rounded-[12px] px-3 text-[14px]" />
                      <div className="flex gap-2">
                        <button type="submit" disabled={deleteText.trim().toLowerCase() !== u.email.toLowerCase() || busy === "delete"} className="h-9 rounded-full bg-danger px-4 text-[13px] font-semibold text-white disabled:opacity-40">{busy === "delete" ? "Deleting…" : "Delete forever"}</button>
                        <button type="button" onClick={() => setDeleteOpen(false)} className="h-9 rounded-full px-4 text-[13px] font-medium text-foreground-muted hover:text-foreground">Cancel</button>
                      </div>
                    </form>
                  )}
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function ActionBtn({ icon, children, onClick, danger, busy, primary, disabled }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void; danger?: boolean; busy?: boolean; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={busy || disabled}
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-45",
        primary ? "bg-foreground text-background" : danger ? "text-danger hover:bg-danger/10" : "admin-field text-foreground"
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="admin-card rounded-[16px] px-3.5 py-3">
      <p className="text-[12px] text-foreground-muted">{label}</p>
      <p className="text-[20px] font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-foreground-muted">{label}</dt>
      <dd className="truncate text-foreground">{value}</dd>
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
          className="admin-input min-h-[44px] flex-1 resize-none rounded-[14px] px-3 py-2 text-[14px]"
        />
        <button onClick={send} disabled={sending || !text.trim()} className="flex size-10 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-40" aria-label="Send">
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
  const field = "admin-input h-9 rounded-[10px] px-2.5 text-[13px]";
  const btn = "h-9 rounded-full bg-foreground px-3.5 text-[13px] font-semibold text-background disabled:opacity-50";
  const groups = [...new Set(SHOP.map((i) => i.kind))];
  return (
    <div className="mt-4 flex flex-col gap-2.5 border-t border-[var(--admin-line)] pt-3.5">
      <p className="text-[12px] font-semibold text-foreground-muted">Give or adjust</p>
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
