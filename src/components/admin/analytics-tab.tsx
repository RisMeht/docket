"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { Search } from "lucide-react";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Row {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  isActive: boolean;
  lastLoginAt: string | null;
  lastLoginMethod: string | null;
  loginCount: number;
  lastSeen: string | null;
  totalOpens: number;
  opens7: number;
  activeDays30: number;
  streak: number;
  canvas: string | null;
  assignments: number;
  completed: number;
  tasks: number;
  notes: number;
  activeToday: boolean;
}

interface Data {
  kpis: Record<string, number | null>;
  daily: { day: string; activeUsers: number; opens: number; signups: number }[];
  cohorts: { weekOf: string; size: number; weeks: (number | null)[] }[];
  users: Row[];
}

function ago(iso: string | null) {
  if (!iso) return "—";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  const d = Math.floor(s / 86400);
  return d < 30 ? `${d}d ago` : new Date(iso).toLocaleDateString();
}

function segment(r: Row): { label: string; cls: string } {
  if (!r.lastSeen) return { label: "Never used", cls: "bg-overlay-hover text-foreground-muted" };
  const days = (Date.now() - new Date(r.lastSeen).getTime()) / 86_400_000;
  if (days < 1) return { label: "Active today", cls: "bg-success-soft text-success" };
  if (days < 7) return { label: "This week", cls: "bg-accent-soft text-accent" };
  if (days < 30) return { label: "Cooling", cls: "bg-warning-soft text-warning" };
  return { label: "Dormant", cls: "bg-danger-soft text-danger" };
}

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
      <p className="text-[12px] font-medium text-foreground-muted">{label}</p>
      <p className="mt-1 text-[26px] font-bold leading-none tabular-nums tracking-tight text-foreground">{value}</p>
      {hint && <p className="mt-1.5 text-[11.5px] text-foreground-subtle">{hint}</p>}
    </div>
  );
}

const pct = (v: number | null | undefined) => (v == null ? "—" : `${v}%`);

function DailyChart({ daily }: { daily: Data["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.activeUsers));
  const maxOpens = Math.max(1, ...daily.map((d) => d.opens));
  return (
    <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] font-semibold text-foreground">Last 30 days</p>
        <div className="flex items-center gap-4 text-[11.5px] text-foreground-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-accent" /> Active users</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-warning" /> Opens</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-success" /> Signups</span>
        </div>
      </div>
      <div className="relative h-40">
        <div className="absolute inset-0 flex items-end gap-[3px]">
          {daily.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
              <div className="rounded-t-[3px] bg-accent/80 transition-colors group-hover:bg-accent" style={{ height: `${(d.activeUsers / max) * 100}%`, minHeight: d.activeUsers ? 3 : 0 }} />
              {d.signups > 0 && <span className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rounded-full bg-success" />}
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[11px] text-background group-hover:block">
                {d.day.slice(5)} · {d.activeUsers} active · {d.opens} opens · {d.signups} new
              </div>
            </div>
          ))}
        </div>
        <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 300 100" preserveAspectRatio="none">
          <polyline
            fill="none"
            stroke="var(--warning)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            points={daily.map((d, i) => `${(i + 0.5) * 10},${100 - (d.opens / maxOpens) * 100}`).join(" ")}
          />
        </svg>
      </div>
      <div className="mt-1.5 flex justify-between text-[10.5px] text-foreground-subtle">
        <span>{daily[0]?.day.slice(5)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function Cohorts({ cohorts }: { cohorts: Data["cohorts"] }) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-border bg-surface p-4">
      <p className="text-[14px] font-semibold text-foreground">Weekly retention by signup cohort</p>
      <p className="mb-3 text-[12px] text-foreground-subtle">% of each week&apos;s signups who opened Docket in each following week.</p>
      <table className="w-full min-w-[560px] border-separate border-spacing-1 text-[12px]">
        <thead>
          <tr className="text-foreground-muted">
            <th className="text-left font-medium">Week of</th>
            <th className="text-right font-medium">Users</th>
            {Array.from({ length: 8 }, (_, i) => (
              <th key={i} className="font-medium">W{i}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map((c) => (
            <tr key={c.weekOf}>
              <td className="whitespace-nowrap text-foreground">{c.weekOf.slice(5)}</td>
              <td className="text-right tabular-nums text-foreground-muted">{c.size}</td>
              {Array.from({ length: 8 }, (_, i) => {
                const v = c.weeks[i];
                return (
                  <td
                    key={i}
                    className="h-7 min-w-10 rounded text-center tabular-nums"
                    style={
                      v == null
                        ? undefined
                        : { background: `color-mix(in srgb, var(--accent) ${Math.max(6, v)}%, transparent)`, color: v > 55 ? "white" : "var(--foreground)" }
                    }
                  >
                    {v == null ? "" : `${v}%`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type SortKey = "lastSeen" | "lastLoginAt" | "totalOpens" | "opens7" | "activeDays30" | "streak" | "createdAt" | "completed";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "lastSeen", label: "Last used" },
  { key: "lastLoginAt", label: "Last login" },
  { key: "opens7", label: "Opens 7d" },
  { key: "totalOpens", label: "Opens all" },
  { key: "activeDays30", label: "Days active /30" },
  { key: "streak", label: "Streak" },
  { key: "completed", label: "Done" },
  { key: "createdAt", label: "Joined" },
];

export function AnalyticsTab() {
  const { data } = useSWR<Data>("/api/admin/analytics", fetcher, { refreshInterval: 60_000 });
  const [q, setQ] = useState("");
  const [seg, setSeg] = useState("All");
  const [sort, setSort] = useState<SortKey>("lastSeen");

  const rows = useMemo(() => {
    if (!data) return [];
    const val = (r: Row, k: SortKey) => {
      const v = r[k];
      return typeof v === "string" ? new Date(v).getTime() : (v ?? 0);
    };
    return data.users
      .filter((r) => (seg === "All" ? true : segment(r).label === seg))
      .filter((r) => !q || `${r.name} ${r.email}`.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => (val(b, sort) as number) - (val(a, sort) as number));
  }, [data, q, seg, sort]);

  if (!data) return <div className="h-40 animate-pulse rounded-[var(--radius-lg)] bg-surface" />;
  const k = data.kpis;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Total users" value={k.totalUsers ?? 0} hint={`+${k.newUsers7} this week · +${k.newUsers30} this month`} />
        <Kpi label="Active today (DAU)" value={k.dau ?? 0} hint={`${k.wau} this week · ${k.mau} this month`} />
        <Kpi label="Stickiness" value={pct(k.stickiness)} hint="DAU ÷ MAU" />
        <Kpi label="Opens (7 days)" value={k.opens7 ?? 0} hint={`${k.avgOpensPerActiveUser7} per active user`} />
        <Kpi label="Day-1 retention" value={pct(k.d1)} hint="Came back the day after signup" />
        <Kpi label="Day-7 retention" value={pct(k.d7)} hint="Still using a week later" />
        <Kpi label="Day-30 retention" value={pct(k.d30)} hint="Still using a month later" />
        <Kpi label="Canvas connected" value={pct(k.canvasConnectedPct)} hint={`${k.extensionUsers} via extension · ${k.neverReturned} never returned`} />
      </div>

      <DailyChart daily={data.daily} />
      <Cohorts cohorts={data.cohorts} />

      <div className="rounded-[var(--radius-lg)] border border-border bg-surface">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="relative min-w-48 flex-1">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-foreground-subtle" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search users"
              className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-2 text-[13px] outline-none focus:border-accent"
            />
          </div>
          {["All", "Active today", "This week", "Cooling", "Dormant", "Never used"].map((s) => (
            <button
              key={s}
              onClick={() => setSeg(s)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors",
                seg === s ? "bg-foreground text-background" : "text-foreground-muted hover:bg-overlay-hover"
              )}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-[12.5px]">
            <thead>
              <tr className="border-b border-border text-left text-foreground-muted">
                <th className="px-3 py-2 font-medium">User</th>
                <th className="px-3 py-2 font-medium">Status</th>
                {COLUMNS.map((c) => (
                  <th key={c.key} className="px-3 py-2 font-medium">
                    <button onClick={() => setSort(c.key)} className={cn("hover:text-foreground", sort === c.key && "text-foreground")}>
                      {c.label}
                      {sort === c.key ? " ↓" : ""}
                    </button>
                  </th>
                ))}
                <th className="px-3 py-2 font-medium">Canvas</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const sg = segment(r);
                return (
                  <tr key={r.id} className="border-b border-border/60 last:border-0 hover:bg-overlay-hover">
                    <td className="max-w-56 px-3 py-2">
                      <p className="truncate font-medium text-foreground">{r.name}</p>
                      <p className="truncate text-[11.5px] text-foreground-subtle">{r.email}</p>
                    </td>
                    <td className="px-3 py-2">
                      <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold", sg.cls)}>{sg.label}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-foreground">{ago(r.lastSeen)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-foreground-muted">
                      {ago(r.lastLoginAt)}
                      {r.lastLoginMethod && <span className="text-foreground-subtle"> · {r.lastLoginMethod}</span>}
                      {r.loginCount > 0 && <span className="text-foreground-subtle"> · {r.loginCount}×</span>}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-foreground">{r.opens7}</td>
                    <td className="px-3 py-2 tabular-nums text-foreground-muted">{r.totalOpens}</td>
                    <td className="px-3 py-2 tabular-nums text-foreground-muted">{r.activeDays30}</td>
                    <td className="px-3 py-2 tabular-nums text-foreground-muted">{r.streak ? `${r.streak}d` : "—"}</td>
                    <td className="px-3 py-2 tabular-nums text-foreground-muted">
                      {r.completed}/{r.assignments}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-foreground-muted">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td className="px-3 py-2 text-foreground-muted">{r.canvas ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
