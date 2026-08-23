"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { StatCard } from "@/components/stat-card";
import { Progress } from "@/components/ui/progress";
import { useAnalytics } from "@/lib/hooks";
import { STATUS_LABEL, type AssignmentStatus } from "@/lib/status";
import { CheckCircle2, ListTodo, AlertTriangle, TrendingUp } from "lucide-react";

const STATUS_COLOR: Record<string, string> = {
  completed: "var(--success)",
  missing: "var(--danger)",
  overdue: "var(--warning)",
  due_today: "var(--accent)",
  upcoming: "var(--foreground-subtle)",
  excused: "var(--foreground-subtle)",
  no_due_date: "var(--foreground-subtle)",
};

export default function AnalyticsPage() {
  const { data, isLoading } = useAnalytics();

  if (isLoading || !data) {
    return (
      <div className="p-6">
        <div className="h-96 animate-pulse rounded-[var(--radius-lg)] bg-surface" />
      </div>
    );
  }

  const missing = data.statusCounts["missing"] ?? 0;
  const avgPerWeek = data.workload.length ? Math.round(data.workload.reduce((s, w) => s + w.count, 0) / data.workload.length) : 0;

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total assignments" value={data.totalAssignments} icon={<ListTodo className="size-4" />} />
        <StatCard label="Completion rate" value={`${Math.round(data.completionRate * 100)}%`} icon={<CheckCircle2 className="size-4" />} tone="success" />
        <StatCard label="Missing" value={missing} icon={<AlertTriangle className="size-4" />} tone={missing ? "danger" : "neutral"} />
        <StatCard label="Avg / week" value={avgPerWeek} icon={<TrendingUp className="size-4" />} tone="accent" />
      </div>

      <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <h3 className="mb-4 text-[13px] font-semibold text-foreground-muted">Workload — assignments due per week</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.workload}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" stroke="var(--foreground-subtle)" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--foreground-subtle)" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.04)" }}
                contentStyle={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 10,
                  fontSize: 12,
                  color: "var(--foreground)",
                }}
              />
              <Bar dataKey="count" name="Assignments" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <h3 className="mb-4 text-[13px] font-semibold text-foreground-muted">Status breakdown</h3>
          <div className="flex flex-col gap-3">
            {Object.entries(data.statusCounts)
              .sort((a, b) => b[1] - a[1])
              .map(([status, count]) => (
                <div key={status} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-[12px] text-foreground-muted">
                    {STATUS_LABEL[status as AssignmentStatus] ?? status}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${data.totalAssignments ? (count / data.totalAssignments) * 100 : 0}%`,
                        background: STATUS_COLOR[status] ?? "var(--foreground-subtle)",
                      }}
                    />
                  </div>
                  <span className="w-6 shrink-0 text-right text-[12px] text-foreground-subtle">{count}</span>
                </div>
              ))}
          </div>
        </div>

        <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <h3 className="mb-4 text-[13px] font-semibold text-foreground-muted">By course</h3>
          <div className="flex flex-col gap-4">
            {data.byCourse.map((c) => (
              <div key={c.courseId}>
                <div className="mb-1.5 flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-1.5 text-foreground-muted">
                    <span className="size-1.5 rounded-full" style={{ background: c.color }} />
                    {c.name}
                  </span>
                  <span className="text-foreground-subtle">
                    {c.completed}/{c.total}
                  </span>
                </div>
                <Progress value={c.total ? (c.completed / c.total) * 100 : 0} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
