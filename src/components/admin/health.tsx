"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { Bars, Card, Chip, Empty, Kpi } from "@/components/admin/ui";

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
function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => (
        <li key={s.label}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
            <span className="font-medium text-foreground">{s.label}</span>
            <span className="tabular-nums text-foreground-muted"><b className="text-foreground">{s.value}</b>{i > 0 && ` · ${pct(s.value, top)}%`}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-overlay-hover">
            <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${Math.max(2, (s.value / top) * 100)}%`, opacity: 1 - i * 0.15 }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Split({ rows, labels }: { rows: Record<string, number>; labels?: Record<string, string> }) {
  const total = Object.values(rows).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(rows).sort((a, b) => b[1] - a[1]);
  if (!total) return <Empty>Nothing yet.</Empty>;
  return (
    <ul className="flex flex-col gap-2">
      {sorted.map(([k, v]) => (
        <li key={k} className="flex items-center gap-3 text-[13px]">
          <span className="w-40 shrink-0 truncate text-foreground-muted">{labels?.[k] ?? k}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover"><span className="block h-full rounded-full bg-accent/80" style={{ width: `${pct(v, total)}%` }} /></span>
          <span className="w-16 shrink-0 text-right tabular-nums text-foreground">{v} <span className="text-foreground-subtle">{pct(v, total)}%</span></span>
        </li>
      ))}
    </ul>
  );
}

export function HealthSection({ go }: { go: (id: string) => void }) {
  const { data, error } = useSWR<Insights>("/api/admin/insights", fetcher, { refreshInterval: 120_000, revalidateOnFocus: false });
  if (error) return <Empty>Couldn&apos;t load health right now.</Empty>;
  if (!data) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-[18px] bg-overlay-hover" />)}</div>;
  const { funnel: f, canvas: c, coursework: w, reach: r } = data;
  const errors = c.states.error ?? 0;
  const runs = Object.values(c.runs24h).reduce((a, b) => a + b, 0);
  const failedRuns = c.runs24h.error ?? 0;
  const labels = data.days.map((d) => d.slice(5).replace("-", "/"));

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Kpi label="Students" value={f.users} sub={`+${f.newWeek} this week · +${f.newMonth} this month`} spark={data.signups} />
        <Kpi label="Connected to Canvas" value={`${pct(f.connected, f.users)}%`} sub={`${f.connected} of ${f.users}`} />
        <Kpi label="Active this week" value={f.active7} sub={`${f.activeToday} today`} />
        <Kpi label="Canvas sync errors" value={errors} tone={errors ? "var(--danger)" : undefined} sub={`${failedRuns} of ${runs} syncs failed in 24h`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Student journey">
          <Funnel steps={[
            { label: "Signed up", value: f.users },
            { label: "Connected Canvas", value: f.connected },
            { label: "Active this week", value: f.active7 },
            { label: "Active today", value: f.activeToday },
          ]} />
          <p className="mt-3 text-[12px] text-foreground-subtle">The biggest drop shows where onboarding loses people.</p>
        </Card>
        <Card title="Canvas connections" action={<button onClick={() => go("users")} className="text-[12px] font-semibold text-accent hover:underline">See students</button>}>
          <Split rows={c.sources} labels={SOURCE} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Chip tone={errors ? "bad" : "good"}>{errors} sync errors</Chip>
            <Chip tone={c.expiringSoon ? "warn" : "neutral"}>{c.expiringSoon} tokens end within 7 days</Chip>
            <Chip tone={c.expired ? "bad" : "neutral"}>{c.expired} tokens already ended</Chip>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Coursework in Docket">
          <dl className="grid grid-cols-2 gap-3 text-[13px]">
            {[["Assignments", w.assignments], ["Turned in", w.submitted], ["Graded", w.graded], ["Missing", w.missing], ["Checked off in Docket", w.markedDone]].map(([k, v]) => (
              <div key={k as string} className="rounded-[14px] bg-overlay-hover px-3 py-2.5"><dt className="text-foreground-subtle">{k}</dt><dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-foreground">{v as number}</dd></div>
            ))}
            <div className="rounded-[14px] bg-accent-soft px-3 py-2.5"><dt className="text-accent">Turn-in rate</dt><dd className="mt-0.5 text-[20px] font-semibold tabular-nums text-accent">{pct(w.submitted, w.assignments)}%</dd></div>
          </dl>
        </Card>
        <Card title="How students sign in"><Split rows={r.logins} labels={LOGIN} /></Card>
        <Card title="Reach">
          <dl className="grid grid-cols-1 gap-3 text-[13px]">
            <div className="flex justify-between"><dt className="text-foreground-muted">Verified email</dt><dd className="tabular-nums font-semibold">{r.verified} <span className="text-foreground-subtle">{pct(r.verified, f.users)}%</span></dd></div>
            <div className="flex justify-between"><dt className="text-foreground-muted">Push notifications on</dt><dd className="tabular-nums font-semibold">{r.pushUsers} <span className="text-foreground-subtle">{pct(r.pushUsers, f.users)}%</span></dd></div>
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
