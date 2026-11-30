"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";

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
  lastSync: string | null;
  online: "active" | "idle" | null;
  openTabs: number;
  minutes7: number;
  totalMinutes: number;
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

interface LiveTab {
  tabId: string;
  name: string;
  email: string;
  idle: boolean;
  device: string | null;
  since: string;
  lastSeenAt: string;
}

interface Data {
  live: { people: number; idlePeople: number; tabs: number; activeTabs: number; list: LiveTab[] };
  kpis: Record<string, number | null>;
  daily: { day: string; activeUsers: number; opens: number; minutes: number; signups: number }[];
  cohorts: { weekOf: string; size: number; weeks: (number | null)[] }[];
  users: Row[];
}

function mins(m: number) {
  if (!m) return "—";
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}



function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-[22px] border border-[var(--admin-line)] bg-[var(--ag-control)] p-4">
      <p className="text-[12px] font-medium text-foreground-muted">{label}</p>
      <p className="mt-1 text-[24px] font-semibold leading-none tabular-nums tracking-tight text-foreground">{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-foreground-subtle">{hint}</p>}
    </div>
  );
}

const pct = (v: number | null | undefined) => (v == null ? "—" : `${v}%`);

function DailyChart({ daily }: { daily: Data["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.activeUsers));
  const maxOpens = Math.max(1, ...daily.map((d) => d.opens));
  return (
    <div className="rounded-[22px] border border-[var(--admin-line)] bg-[var(--ag-control)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] font-semibold text-foreground">Last 30 days</p>
        <div className="flex items-center gap-4 text-[12px] text-foreground-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-accent" /> Active users</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 bg-warning" /> Visits</span>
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
                {d.day.slice(5)} · {d.activeUsers} active · {d.opens} visits · {mins(d.minutes)} · {d.signups} new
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
      <div className="mt-1.5 flex justify-between text-[11px] text-foreground-subtle">
        <span>{daily[0]?.day.slice(5)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function Cohorts({ cohorts }: { cohorts: Data["cohorts"] }) {
  return (
    <div className="overflow-x-auto rounded-[22px] border border-[var(--admin-line)] bg-[var(--ag-control)] p-4">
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


/** Activity: how much Docket gets used and whether people come back.
 * Who's behind the numbers lives in People > Directory, and who's in
 * right now in Home > Live, so neither is repeated here. */
export function AnalyticsTab({ go }: { go: (id: string) => void }) {
  const { data } = useSWR<Data>("/api/admin/analytics", fetcher, { refreshInterval: 120_000 });
  if (!data) return <div className="lg-skeleton h-40 rounded-[18px]" />;
  const k = data.kpis;
  return (
    <div className="flex flex-col gap-5">
      <section>
        <h2 className="mb-2 px-1 text-[15px] font-semibold text-foreground">Use</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Active today" value={k.dau ?? 0} hint={`${k.wau} this week · ${k.mau} this month`} />
          <Kpi label="Stickiness" value={pct(k.stickiness)} hint="Daily ÷ monthly active" />
          <Kpi label="Visits, 7 days" value={k.opens7 ?? 0} hint={`${k.avgOpensPerActiveUser7} per active student`} />
          <Kpi label="Time in Docket, 7 days" value={mins(k.minutes7 ?? 0)} hint={`${mins(k.avgMinutesPerActiveUser7 ?? 0)} per active student`} />
        </div>
      </section>
      <section>
        <h2 className="mb-2 px-1 text-[15px] font-semibold text-foreground">Coming back</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="Next day" value={pct(k.d1)} hint="Came back the day after signing up" />
          <Kpi label="A week later" value={pct(k.d7)} hint="Still using it after 7 days" />
          <Kpi label="A month later" value={pct(k.d30)} hint="Still using it after 30 days" />
          <Kpi label="Never came back" value={k.neverReturned ?? 0} hint="Signed up, never returned" />
        </div>
      </section>
      <DailyChart daily={data.daily} />
      <Cohorts cohorts={data.cohorts} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[13px] text-foreground-muted">
        <span>Looking for the people behind these numbers?</span>
        <button onClick={() => go("users")} className="font-semibold text-accent">Open the Directory</button>
        <button onClick={() => go("retention")} className="font-semibold text-accent">See who&apos;s slipping</button>
      </div>
    </div>
  );
}
