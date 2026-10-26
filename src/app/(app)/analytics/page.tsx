"use client";

import { AnimatedNumber } from "@/components/motion/animated-number";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { useAnalytics } from "@/lib/hooks";
import { STATUS_LABEL, type AssignmentStatus } from "@/lib/status";
import type { ReactNode } from "react";
import { LoadError } from "@/components/load-error";
import { Page } from "@/components/layout/page";
import { PageHeading } from "@/components/page-heading";

const STATUS_COLOR: Record<string, string> = {
  completed: "var(--success)",
  missing: "var(--danger)",
  overdue: "var(--warning)",
  due_today: "var(--accent)",
  upcoming: "color-mix(in srgb, var(--accent) 45%, var(--foreground-subtle))",
  excused: "var(--foreground-subtle)",
  no_due_date: "color-mix(in srgb, var(--foreground-subtle) 60%, transparent)",
};

/** One number in the summary strip: the figure, then what it counts. */
function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: string; tone?: string }) {
  return (
    <div className="min-w-0 px-5 py-4">
      <p className="text-[13px] text-foreground-muted">{label}</p>
      <p className="mt-1 text-[28px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-foreground" style={tone ? { color: tone } : undefined}>
        {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
      </p>
      {note && <p className="mt-1.5 text-[12px] text-foreground-subtle">{note}</p>}
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`glass relative rounded-[var(--radius-lg)] p-5 sm:p-6 ${className}`}>
      <h3 className="mb-4 text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
      {children}
    </section>
  );
}

export default function AnalyticsPage() {
  const { data, isLoading, error, retry } = useAnalytics();

  if (error && !data) return <Page><LoadError title="Insights" retry={retry} /></Page>;

  if (isLoading || !data) {
    return (
      <Page>
        <PageHeading title="Insights" subtitle="How your work is going this term" />
        <div className="h-28 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
        <div className="h-80 animate-pulse rounded-[var(--radius-lg)] bg-overlay-hover" />
      </Page>
    );
  }

  const missing = data.missingCount ?? ((data.statusCounts.missing ?? 0) + (data.statusCounts.overdue ?? 0));
  const completed = data.statusCounts["completed"] ?? 0;
  const unfinished = data.unfinishedCount ?? Object.entries(data.statusCounts).filter(([status]) => status !== "completed" && status !== "excused").reduce((total, [, count]) => total + count, 0);
  const avgPerWeek = data.workload.length ? Math.round(data.workload.reduce((s, w) => s + w.count, 0) / data.workload.length) : 0;
  const pct = Math.round(data.completionRate * 100);
  const statuses = Object.entries(data.statusCounts)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const courses = [...data.byCourse].sort((a, b) => (b.total ? b.completed / b.total : 0) - (a.total ? a.completed / a.total : 0));

  return (
    <Page>
      <PageHeading title="Insights" subtitle={missing ? `${missing} missing. Start with those.` : "Nothing missing. Nice."} />
      {/* The summary: one card split into four, no icons. */}
      <section className="glass grid grid-cols-2 divide-border overflow-hidden rounded-[var(--radius-lg)] sm:grid-cols-4 sm:divide-x [&>*:nth-child(-n+2)]:max-sm:border-b [&>*:nth-child(-n+2)]:max-sm:border-border [&>*:nth-child(odd)]:max-sm:border-r [&>*:nth-child(odd)]:max-sm:border-border">
        <Stat label="Done" value={`${pct}%`} note={`${completed} of ${data.totalAssignments}`} />
        <Stat label="Still to do" value={unfinished} note="Including missing work" />
        <Stat label="Missing" value={missing} tone={missing ? "var(--danger)" : undefined} />
        <Stat label="Due per week" value={avgPerWeek} note="on average" />
      </section>

      <Card title="Assignments due each week">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.workload} margin={{ left: -18, right: 4, top: 6 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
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
              <Bar dataKey="count" name="Assignments" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={34} />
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
              <li key={status} className="flex items-center gap-2.5 text-[14px]">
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
    </Page>
  );
}
