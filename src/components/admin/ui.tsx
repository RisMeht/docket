"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* Small shared pieces for the admin command center. */

export function timeAgo(d: string | Date | null | undefined): string {
  if (!d) return "never";
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function minutes(n: number): string {
  if (n < 60) return `${n}m`;
  const h = Math.floor(n / 60);
  return `${h}h${n % 60 ? ` ${n % 60}m` : ""}`;
}

/** Turns an app path into words: "/courses/abc?x" → "Class page". */
export function pageName(path: string | null | undefined): string {
  if (!path) return "—";
  const p = path.split("?")[0];
  const map: Record<string, string> = {
    "/today": "Today",
    "/calendar": "Calendar",
    "/inbox": "Inbox",
    "/grades": "Grades",
    "/notes": "Notes",
    "/settings": "Settings",
    "/analytics": "Insights",
    "/missing": "Missing",
    "/upcoming": "Upcoming",
    "/everything": "Everything",
    "/onboarding": "Onboarding",
    "/admin": "Admin",
    "/groups": "Groups",
    "/courses": "Classes",
    "/rewards": "Rewards",
    "/more": "More",
    "/files": "My files",
    "/activity": "Recent activity",
    "/office-hours": "Office hours",
    "/starred": "Starred",
    "/completed": "Done",
    "/hidden": "Hidden",
    "/updates": "What's new",
    "/": "Landing page",
    "/login": "Log in",
    "/signup": "Sign up",
  };
  if (map[p]) return map[p] + (path.includes("assignment=") ? " · assignment" : "");
  if (p.startsWith("/courses/")) {
    const tab = path.match(/[?&]tab=([a-z]+)/)?.[1];
    return `Class page${tab ? ` · ${tab}` : ""}${path.includes("assignment=") ? " · assignment" : ""}`;
  }
  if (p.startsWith("/onboarding")) return "Onboarding";
  return p;
}

export function Initials({ name, className }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  // A stable hue per person so they're easy to tell apart at a glance.
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span
      className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold text-white", className)}
      style={{ background: `linear-gradient(135deg, hsl(${h} 70% 62%), hsl(${(h + 40) % 360} 65% 46%))` }}
    >
      {letters || "?"}
    </span>
  );
}

export function Dot({ state }: { state: "active" | "idle" | null }) {
  if (!state) return null;
  return (
    <span className="relative flex size-2.5">
      {state === "active" && <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-50" />}
      <span className={cn("relative size-2.5 rounded-full border-2 border-surface", state === "active" ? "bg-success" : "bg-warning")} />
    </span>
  );
}

export function Chip({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" | "accent"; className?: string }) {
  const tones = {
    neutral: "bg-overlay-hover text-foreground-muted",
    good: "bg-success/12 text-success",
    warn: "bg-warning/15 text-warning",
    bad: "bg-danger/12 text-danger",
    accent: "bg-accent-soft text-accent",
  };
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold", tones[tone], className)}>{children}</span>;
}

/** A white card with a hairline border. Title, an optional one-line
 * subtitle and icon, and anything on the right. */
export function Card({ title, sub, icon, action, children, className }: { title?: ReactNode; sub?: ReactNode; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("admin-card min-w-0 rounded-[22px] p-4 sm:p-5", className)}>
      {(title || action) && (
        <header className="mb-4 flex items-start gap-2.5">
          {icon && <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent">{icon}</span>}
          <div className="min-w-0 flex-1">
            {title && <h3 className="text-[14px] font-semibold leading-tight tracking-tight text-foreground">{title}</h3>}
            {sub && <p className="mt-0.5 text-[12px] leading-snug text-foreground-muted">{sub}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Sparkline({ values, className, color = "var(--accent)" }: { values: number[]; className?: string; color?: string }) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const w = 100;
  const h = 28;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - (v / max) * (h - 3) - 1.5] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const id = `spark-${Math.round(max * 1000)}-${values.length}-${values[values.length - 1]}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn("h-7 w-full overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** One number with its label. The trend chip says "vs last week" in words
 * and hides itself when there's too little to compare. */
export function Kpi({ label, value, sub, trend, spark, tone }: { label: string; value: ReactNode; sub?: ReactNode; trend?: number | null; spark?: number[]; tone?: string }) {
  const showTrend = trend != null && trend !== 0 && trend > -100 && Math.abs(trend) < 1000;
  return (
    <div className="admin-card flex min-w-0 flex-col gap-1.5 rounded-[20px] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[12px] font-semibold text-foreground-muted">{label}</span>
        {showTrend && (
          <span title="Compared with the week before" className={cn("shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums", trend! > 0 ? "bg-success/12 text-success" : "bg-danger/10 text-danger")}>
            {trend! > 0 ? "+" : "-"}
            {Math.abs(trend!)}% wk
          </span>
        )}
      </div>
      <span className="text-[30px] font-semibold leading-none tracking-tight tabular-nums text-foreground">{value}</span>
      {sub && <span className="text-[12px] leading-snug text-foreground-muted">{sub}</span>}
      {spark && <Sparkline values={spark} className="mt-1" color={tone ?? "var(--accent)"} />}
    </div>
  );
}

/** GitHub-style activity grid: one square per day, darker = more minutes. */
export function Heatmap({ days, weeks = 13 }: { days: { day: string; activeMinutes: number; opens: number }[]; weeks?: number }) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const today = new Date();
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - (weeks * 7 - 1) - start.getUTCDay());
  const cells = Array.from({ length: weeks * 7 + today.getUTCDay() + 1 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const row = byDay.get(key);
    const m = row ? row.activeMinutes + row.opens * 2 : 0;
    const level = m === 0 ? 0 : m < 10 ? 1 : m < 30 ? 2 : m < 60 ? 3 : 4;
    return { key, level, row };
  });
  const cols: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) cols.push(cells.slice(i, i + 7));
  return (
    <div className="flex gap-[3px] overflow-x-auto pb-1">
      {cols.map((col, i) => (
        <div key={i} className="flex flex-col gap-[3px]">
          {col.map((c) => (
            <span
              key={c.key}
              title={`${c.key}: ${c.row ? `${c.row.opens} opens, ${c.row.activeMinutes} min` : "no activity"}`}
              className="size-[11px] rounded-[3px]"
              style={{ background: c.level ? `color-mix(in srgb, var(--accent) ${[0, 28, 50, 72, 100][c.level]}%, var(--surface))` : "var(--overlay-hover)" }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Bars for a 30-day series, with the latest day labelled. */
export function Bars({ values, labels, color = "var(--accent)", height = 120 }: { values: number[]; labels?: string[]; color?: string; height?: number }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-[3px]" style={{ height }}>
      {values.map((v, i) => (
        <div key={i} className="group relative flex h-full flex-1 items-end">
          <div className="w-full rounded-[5px] transition-[filter,opacity] group-hover:opacity-100 group-hover:brightness-110" style={{ height: `${Math.max(3, (v / max) * 100)}%`, background: color, opacity: i === values.length - 1 ? 1 : 0.45 }} />
          <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 text-[11px] font-semibold text-background group-hover:block">
            {labels?.[i] ? `${labels[i]}: ` : ""}
            {v}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-[16px] bg-overlay-hover/70 px-4 py-6 text-center text-[13px] leading-snug text-foreground-muted">{children}</p>;
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-full bg-overlay-hover p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cn("rounded-full px-3 py-1 text-[12px] font-semibold transition-colors", value === o.id ? "bg-surface text-foreground shadow-[var(--shadow-sm)]" : "text-foreground-muted hover:text-foreground")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
