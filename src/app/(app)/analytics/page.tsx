"use client";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { useAnalytics } from "@/lib/hooks";
import { STATUS_LABEL, type AssignmentStatus } from "@/lib/status";
import { AlertTriangle, CalendarRange, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";

const STATUS_COLOR: Record<string, string> = {
  completed: "var(--success)",
  missing: "var(--danger)",
  overdue: "var(--warning)",
  due_today: "var(--accent)",
  upcoming: "color-mix(in srgb, var(--accent) 45%, var(--foreground-subtle))",
  excused: "var(--foreground-subtle)",
  no_due_date: "color-mix(in srgb, var(--foreground-subtle) 60%, transparent)",
};

function Ring({ value }: { value: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 128 128" className="size-32 shrink-0 -rotate-90">
      <circle cx="64" cy="64" r={r} fill="none" stroke="var(--overlay-hover-strong)" strokeWidth="12" />
      <circle
        cx="64"
        cy="64"
        r={r}
        fill="none"
        stroke="url(#ring)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value)}
        style={{ transition: "stroke-dashoffset 900ms cubic-bezier(0.32,0.72,0,1)" }}
      />
      <defs>
        <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--success)" />
          <stop offset="100%" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Mini({ icon, label, value, tone }: { icon: ReactNode; label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="glass-control flex flex-col items-start gap-2 rounded-[var(--radius-lg)] px-3 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-overlay-hover sm:size-9" style={{ color: tone }}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[22px] font-bold leading-none tabular-nums text-foreground" style={{ color: tone }}>
          {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
        </p>
        <p className="mt-1 text-[12px] text-foreground-muted">{label}</p>
      </div>
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`glass relative rounded-[var(--radius-xl)] p-5 sm:p-6 ${className}`}>
      <h3 className="mb-4 text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
      {children}
    </section>
  );
}

export default function AnalyticsPage() {
  const { data, isLoading } = useAnalytics();

  if (isLoading || !data) {
    return (
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="h-44 animate-pulse rounded-[var(--radius-xl)] bg-surface" />
        <div className="h-80 animate-pulse rounded-[var(--radius-xl)] bg-surface" />
      </div>
    );
  }

  const missing = data.statusCounts["missing"] ?? 0;
  const completed = data.statusCounts["completed"] ?? 0;
  const upcoming = (data.statusCounts["upcoming"] ?? 0) + (data.statusCounts["due_today"] ?? 0);
  const avgPerWeek = data.workload.length ? Math.round(data.workload.reduce((s, w) => s + w.count, 0) / data.workload.length) : 0;
  const pct = Math.round(data.completionRate * 100);
  const statuses = Object.entries(data.statusCounts)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const courses = [...data.byCourse].sort((a, b) => (b.total ? b.completed / b.total : 0) - (a.total ? a.completed / a.total : 0));

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 p-4 md:p-6">
      {/* Hero: how you're doing, at a glance. */}
      <section className="glass relative flex flex-col gap-6 overflow-hidden rounded-[var(--radius-xl)] p-5 sm:p-6 lg:flex-row lg:items-center">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ background: "radial-gradient(60% 120% at 0% 0%, color-mix(in srgb, var(--success) 18%, transparent), transparent 70%)" }}
        />
        <div className="relative flex items-center gap-5">
          <div className="relative">
            <Ring value={data.completionRate} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[30px] font-bold leading-none tabular-nums text-foreground"><AnimatedNumber value={`${pct}%`} /></span>
              <span className="mt-1 text-[11px] font-medium text-foreground-muted">complete</span>
            </div>
          </div>
          <div>
            <p className="text-[22px] font-bold tracking-tight text-foreground">
              {completed} of {data.totalAssignments} done
            </p>
            <p className="mt-1 max-w-xs text-[13.5px] text-foreground-muted">
              {missing ? `${missing} missing — knock those out first.` : "Nothing missing. You're on top of it."}
            </p>
          </div>
        </div>
        <div className="relative grid flex-1 grid-cols-3 gap-2 sm:gap-3">
          <Mini icon={<CalendarRange className="size-4" />} label="Still to do" value={upcoming} tone="var(--accent)" />
          <Mini icon={<AlertTriangle className="size-4" />} label="Missing" value={missing} tone={missing ? "var(--danger)" : undefined} />
          <Mini icon={<TrendingUp className="size-4" />} label="Avg per week" value={avgPerWeek} />
        </div>
      </section>

      <Card title="Workload — assignments due each week">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.workload} margin={{ left: -18, right: 4, top: 6 }}>
              <defs>
                <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity={1} />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.45} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 6" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" stroke="var(--foreground-subtle)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--foreground-subtle)" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: "var(--overlay-hover)", radius: 8 }}
                contentStyle={{
                  background: "color-mix(in srgb, var(--surface-glass) 85%, transparent)",
                  backdropFilter: "blur(12px)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 12,
                  fontSize: 12,
                  color: "var(--foreground)",
                  boxShadow: "0 8px 24px -8px rgba(0,0,0,0.35)",
                }}
                labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
                itemStyle={{ color: "var(--accent)" }}
              />
              <Bar dataKey="count" name="Assignments" fill="url(#bar)" radius={[8, 8, 3, 3]} maxBarSize={34} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <Card title="Status" className="lg:col-span-2">
          {/* One stacked bar reads faster than a bar per status. */}
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-overlay-hover">
            {statuses.map(([status, count]) => (
              <div
                key={status}
                title={`${STATUS_LABEL[status as AssignmentStatus] ?? status}: ${count}`}
                className="h-full first:rounded-l-full last:rounded-r-full"
                style={{ width: `${(count / Math.max(1, data.totalAssignments)) * 100}%`, background: STATUS_COLOR[status] ?? "var(--foreground-subtle)" }}
              />
            ))}
          </div>
          <ul className="mt-5 flex flex-col gap-2.5">
            {statuses.map(([status, count]) => (
              <li key={status} className="flex items-center gap-2.5 text-[13.5px]">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[status] ?? "var(--foreground-subtle)" }} />
                <span className="flex-1 text-foreground-muted">{STATUS_LABEL[status as AssignmentStatus] ?? status}</span>
                <span className="font-semibold tabular-nums text-foreground"><AnimatedNumber value={count} /></span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="By class" className="lg:col-span-3">
          <ul className="flex flex-col gap-3.5">
            {courses.map((c) => {
              const p = c.total ? Math.round((c.completed / c.total) * 100) : 0;
              return (
                <li key={c.courseId}>
                  <div className="mb-1.5 flex items-center gap-2 text-[13px]">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{c.name}</span>
                    <span className="shrink-0 tabular-nums text-foreground-subtle">
                      {c.completed}/{c.total}
                    </span>
                    <span className="w-10 shrink-0 text-right font-semibold tabular-nums text-foreground"><AnimatedNumber value={`${p}%`} /></span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-overlay-hover">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${p}%`, background: `linear-gradient(90deg, color-mix(in srgb, ${c.color} 70%, transparent), ${c.color})`, transition: "width 700ms cubic-bezier(0.32,0.72,0,1)" }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}
