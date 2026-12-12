"use client";

import { useState, type ReactNode } from "react";
import { ConnectFunnelCard } from "@/components/admin/connect-funnel";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ArrowRight } from "@/components/icons";
import { Bars, Card, Chip, Empty, Initials, Kpi, timeAgo } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

type Drill = { key: string; title: string };
type Open = (key: string, title: string) => void;

/** Any number on this page: tap it to see who's behind it. */
function Tap({ onClick, children, className }: { onClick: () => void; children: ReactNode; className?: string }) {
  return <button type="button" onClick={onClick} className={cn("hover-surface block w-full rounded-[inherit] text-left focus-visible:outline-2 focus-visible:outline-accent", className)}>{children}</button>;
}

function StudentList({ drill, onClose, openUser }: { drill: Drill | null; onClose: () => void; openUser: (id: string) => void }) {
  const { data, error } = useSWR<{ students: { id: string; name: string; email: string; lastLoginAt: string | null; detail: string | null }[] }>(drill ? `/api/admin/insights?list=${encodeURIComponent(drill.key)}` : null, fetcher, { revalidateOnFocus: false });
  return (
    <Dialog open={!!drill} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[80dvh] max-w-lg flex-col gap-0 p-0">
        <div className="border-b border-[var(--admin-line)] px-5 pb-4 pt-5">
          <DialogTitle className="pr-8 text-[18px]">{drill?.title}</DialogTitle>
          <DialogDescription className="mt-1">{data ? `${data.students.length}${data.students.length === 200 ? "+" : ""} student${data.students.length === 1 ? "" : "s"} · tap one for their full profile` : "Loading…"}</DialogDescription>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {error && <li className="p-4"><Empty>Couldn&apos;t load this list.</Empty></li>}
          {data?.students.length === 0 && <li className="p-4"><Empty>Nobody here right now.</Empty></li>}
          {data?.students.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => { onClose(); openUser(u.id); }} className="hover-surface flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left">
                <Initials name={u.name} className="size-9 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{u.name}</span>
                  <span className="block truncate text-[12px] text-foreground-muted">{u.detail ?? u.email}</span>
                </span>
                <span className="shrink-0 text-[12px] text-foreground-subtle">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : "never"}</span>
                <ArrowRight className="size-3.5 shrink-0 text-foreground-subtle" />
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

type Insights = {
  funnel: { users: number; connected: number; active7: number; activeToday: number; newWeek: number; newMonth: number };
  canvas: { sources: Record<string, number>; states: Record<string, number>; expiringSoon: number; expired: number; runs24h: Record<string, number> };
  coursework: { assignments: number; submitted: number; graded: number; missing: number; markedDone: number };
  reach: { logins: Record<string, number>; verified: number; pushDevices: number; pushUsers: number };
  days: string[];
  ai: { requests: number; tokens: number }[];
  signups: number[];
};

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
const SOURCE: Record<string, string> = { token: "Access token", oauth: "School sign-in (OAuth)", extension: "Browser extension" };
const LOGIN: Record<string, string> = { password: "Email & password", google: "Google", canvas: "Canvas", oauth: "Canvas sign-in", unknown: "Not recorded", null: "Not recorded" };

/** One bar per stage of the student journey, each a share of everyone. */
function Funnel({ steps, open }: { steps: { label: string; value: number; key: string; title?: string }[]; open: Open }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => (
        <li key={s.label}><Tap onClick={() => open(s.key, s.title ?? s.label)} className="-mx-2 rounded-[10px] px-2 py-1">
          <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
            <span className="font-medium text-foreground">{s.label}</span>
            <span className="tabular-nums text-foreground-muted"><b className="text-foreground">{s.value}</b>{i > 0 && ` · ${pct(s.value, top)}%`}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-overlay-hover">
            <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${Math.max(2, (s.value / top) * 100)}%`, opacity: 1 - i * 0.15 }} />
          </div>
        </Tap></li>
      ))}
    </ol>
  );
}

function Split({ rows, labels, prefix, open }: { rows: Record<string, number>; labels?: Record<string, string>; prefix: string; open: Open }) {
  const total = Object.values(rows).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(rows).sort((a, b) => b[1] - a[1]);
  if (!total) return <Empty>Nothing yet.</Empty>;
  return (
    <ul className="flex flex-col gap-2">
      {sorted.map(([k, v]) => (
        <li key={k}><Tap onClick={() => open(`${prefix}:${k === "null" ? "unknown" : k}`, labels?.[k] ?? k)} className="-mx-2 flex items-center gap-3 rounded-[10px] px-2 py-1 text-[13px]">
          <span className="w-40 shrink-0 truncate text-foreground-muted">{labels?.[k] ?? k}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover"><span className="block h-full rounded-full bg-accent/80" style={{ width: `${pct(v, total)}%` }} /></span>
          <span className="w-16 shrink-0 text-right tabular-nums text-foreground">{v} <span className="text-foreground-subtle">{pct(v, total)}%</span></span>
        </Tap></li>
      ))}
    </ul>
  );
}

export function HealthSection({ go, openUser }: { go: (id: string) => void; openUser: (id: string) => void }) {
  const [drill, setDrill] = useState<Drill | null>(null);
  const open: Open = (key, title) => setDrill({ key, title });
  const { data, error } = useSWR<Insights>("/api/admin/insights", fetcher, { refreshInterval: 120_000, revalidateOnFocus: false });
  if (error) return <Empty>Couldn&apos;t load health right now.</Empty>;
  if (!data) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-28 lg-skeleton rounded-[18px] bg-overlay-hover" />)}</div>;
  const { funnel: f, canvas: c, coursework: w, reach: r } = data;
  const errors = c.states.error ?? 0;
  const runs = Object.values(c.runs24h).reduce((a, b) => a + b, 0);
  const failedRuns = c.runs24h.error ?? 0;
  const labels = data.days.map((d) => d.slice(5).replace("-", "/"));

  return (
    <div className="flex flex-col gap-5">
      <StudentList drill={drill} onClose={() => setDrill(null)} openUser={openUser} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tap onClick={() => open("newWeek", "New this week")} className="rounded-[18px]"><Kpi label="Students" value={f.users} sub={`+${f.newWeek} this week · +${f.newMonth} this month`} spark={data.signups} /></Tap>
        <Tap onClick={() => open("notConnected", "Not connected to Canvas yet")} className="rounded-[18px]"><Kpi label="Connected to Canvas" value={`${pct(f.connected, f.users)}%`} sub={`${f.users - f.connected} not yet · tap to see`} /></Tap>
        <Tap onClick={() => open("active7", "Active this week")} className="rounded-[18px]"><Kpi label="Active this week" value={f.active7} sub={`${f.activeToday} today`} /></Tap>
        <Tap onClick={() => open("syncErrors", "Canvas sync errors")} className="rounded-[18px]"><Kpi label="Canvas sync errors" value={errors} tone={errors ? "var(--danger)" : undefined} sub={`${failedRuns} of ${runs} syncs failed in 24h`} /></Tap>
      </div>

      <ConnectFunnelCard />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Student journey">
          <Funnel open={open} steps={[
            { label: "Signed up", value: f.users, key: "notConnected", title: "Signed up, but not connected to Canvas yet" },
            { label: "Connected Canvas", value: f.connected, key: "connected" },
            { label: "Active this week", value: f.active7, key: "active7" },
            { label: "Active today", value: f.activeToday, key: "activeToday" },
          ]} />
          <p className="mt-3 text-[12px] text-foreground-subtle">The biggest drop shows where onboarding loses people.</p>
        </Card>
        <Card title="Canvas connections" action={<button onClick={() => go("users")} className="text-[12px] font-semibold text-accent hover:underline">See students</button>}>
          <Split rows={c.sources} labels={SOURCE} prefix="source" open={open} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => open("syncErrors", "Canvas sync errors")}><Chip tone={errors ? "bad" : "good"}>{errors} sync errors</Chip></button>
            <button type="button" onClick={() => open("expiringSoon", "Tokens ending within 7 days")}><Chip tone={c.expiringSoon ? "warn" : "neutral"}>{c.expiringSoon} tokens end within 7 days</Chip></button>
            <button type="button" onClick={() => open("expired", "Tokens already ended")}><Chip tone={c.expired ? "bad" : "neutral"}>{c.expired} tokens already ended</Chip></button>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Coursework in Docket">
          <dl className="grid grid-cols-2 gap-3 text-[13px]">
            {[["Assignments", w.assignments], ["Turned in", w.submitted], ["Graded", w.graded], ["Checked off in Docket", w.markedDone]].map(([k, v]) => (
              <div key={k as string} className="rounded-[14px] bg-overlay-hover px-3 py-2.5"><dt className="text-foreground-subtle">{k}</dt><dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-foreground">{v as number}</dd></div>
            ))}
            <div className="rounded-[14px] bg-danger-soft px-3 py-2.5"><dt className="text-danger">Missing</dt><dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-danger">{w.missing}</dd></div>
            <div className="rounded-[14px] bg-accent-soft px-3 py-2.5"><dt className="text-accent">Turn-in rate</dt><dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-accent">{pct(w.submitted, w.assignments)}%</dd></div>
          </dl>
        </Card>
        <Card title="How students sign in"><Split rows={r.logins} labels={LOGIN} prefix="login" open={open} /></Card>
        <Card title="Reach">
          <dl className="grid grid-cols-1 gap-3 text-[13px]">
            <Tap onClick={() => open("unverified", "Email not verified")} className="-mx-2 rounded-[10px] px-2 py-1"><div className="flex justify-between"><dt className="text-foreground-muted">Verified email</dt><dd className="tabular-nums font-semibold">{r.verified} <span className="text-foreground-subtle">{pct(r.verified, f.users)}%</span></dd></div></Tap>
            <Tap onClick={() => open("pushOn", "Push notifications on")} className="-mx-2 rounded-[10px] px-2 py-1"><div className="flex justify-between"><dt className="text-foreground-muted">Push notifications on</dt><dd className="tabular-nums font-semibold">{r.pushUsers} <span className="text-foreground-subtle">{pct(r.pushUsers, f.users)}%</span></dd></div></Tap>
            <div className="flex justify-between"><dt className="text-foreground-muted">Push devices</dt><dd className="tabular-nums font-semibold">{r.pushDevices}</dd></div>
          </dl>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Assistant questions, last 14 days" action={<button onClick={() => go("ai")} className="text-[12px] font-semibold text-accent hover:underline">Details</button>}>
          <Bars values={data.ai.map((d) => d.requests)} labels={labels} />
        </Card>
        <Card title="New students, last 14 days" action={<button onClick={() => go("analytics")} className="text-[12px] font-semibold text-accent hover:underline">Analytics</button>}>
          <Bars values={data.signups} labels={labels} color="var(--success)" />
        </Card>
      </div>
    </div>
  );
}
