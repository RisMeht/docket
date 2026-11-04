"use client";

import { useState } from "react";
import useSWR from "swr";
import { Eye, MessagesSquare, Megaphone } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Card, Chip, Empty, Initials, Kpi, pageName, timeAgo } from "@/components/admin/ui";

/*
 * Is Docket sticking? Every student in a segment with a health score,
 * weekly active broken into new, returning and came back, and where
 * people were when they went quiet. Each segment can be messaged or sent
 * a pop-up in one click.
 */

type Segment = "new" | "power" | "regular" | "casual" | "slipping" | "churned" | "never";
type Person = { id: string; name: string; email: string; segment: Segment; score: number; d7: number; prev7: number; d30: number; quietDays: number | null; ageDays: number; canvas: boolean; lastPath: string | null; lastActiveAt: string | null; minutes14: number };
type Data = { segments: { id: Segment; n: number }[]; people: Person[]; weeks: { weekOf: string; active: number; new: number; returning: number; resurrected: number }[]; lastPages: { path: string; n: number }[]; averageScore: number };

export const SEGMENT: Record<Segment, { label: string; hint: string; tone: "good" | "accent" | "neutral" | "warn" | "bad" }> = {
  power: { label: "Power", hint: "5+ days this week", tone: "good" },
  regular: { label: "Regular", hint: "2 to 4 days this week", tone: "accent" },
  casual: { label: "Casual", hint: "1 day this week", tone: "neutral" },
  new: { label: "New", hint: "joined in the last 7 days", tone: "accent" },
  slipping: { label: "Slipping", hint: "using it less than before", tone: "warn" },
  churned: { label: "Gone quiet", hint: "nothing for 30+ days", tone: "bad" },
  never: { label: "Never started", hint: "signed up, didn't come back", tone: "bad" },
};

const scoreColor = (s: number) => (s >= 70 ? "var(--success)" : s >= 40 ? "var(--accent)" : s >= 20 ? "var(--warning)" : "var(--danger)");

export function RetentionSection({ openUser, onBulk }: { openUser: (id: string) => void; onBulk: (kind: "message" | "broadcast", ids: string[]) => void }) {
  const { data } = useSWR<Data>("/api/admin/retention", fetcher, { refreshInterval: 5 * 60_000 });
  const [seg, setSeg] = useState<Segment | "all">("slipping");
  if (!data) return <div className="h-96 animate-pulse rounded-[20px] bg-overlay-hover" />;

  const n = (s: Segment) => data.segments.find((x) => x.id === s)?.n ?? 0;
  const total = data.people.length;
  const healthy = n("power") + n("regular");
  const atRisk = n("slipping");
  const thisWeek = data.weeks.at(-1);
  const lastWeek = data.weeks.at(-2);
  const shown = data.people.filter((p) => seg === "all" || p.segment === seg).sort((a, b) => (seg === "slipping" ? b.prev7 - a.prev7 : b.score - a.score));
  const maxWeek = Math.max(1, ...data.weeks.map((w) => w.active));

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Health score" value={data.averageScore} sub="average, 0 to 100" tone={scoreColor(data.averageScore)} />
        <Kpi label="Sticking" value={`${total ? Math.round((healthy / total) * 100) : 0}%`} sub={`${healthy} use it 2+ days a week`} />
        <Kpi label="Slipping" value={atRisk} sub="worth a nudge this week" tone={atRisk ? "var(--warning)" : undefined} />
        <Kpi label="Active this week" value={thisWeek?.active ?? 0} trend={lastWeek?.active ? Math.round((((thisWeek?.active ?? 0) - lastWeek.active) / lastWeek.active) * 100) : null} sub={`${thisWeek?.returning ?? 0} came back from last week`} />
      </div>

      <Card title="Weekly active students" action={<span className="flex gap-3 text-[11px] text-foreground-subtle"><Legend c="var(--accent)" t="Returning" /><Legend c="var(--success)" t="New" /><Legend c="var(--warning)" t="Came back" /></span>}>
        <div className="flex h-[150px] items-end gap-1.5">
          {data.weeks.map((w) => {
            const other = Math.max(0, w.active - w.new - w.returning - w.resurrected);
            return (
              <div key={w.weekOf} className="group relative flex h-full flex-1 flex-col justify-end">
                <div className="flex flex-col overflow-hidden rounded-t-[5px]" style={{ height: `${(w.active / maxWeek) * 100}%` }}>
                  <span style={{ flex: w.resurrected, background: "var(--warning)" }} />
                  <span style={{ flex: w.new, background: "var(--success)" }} />
                  <span style={{ flex: w.returning + other, background: "var(--accent)" }} />
                </div>
                <span className="pointer-events-none absolute -top-9 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[11px] font-semibold text-background group-hover:block">
                  Week of {w.weekOf.slice(5)}: {w.active} ({w.new} new, {w.resurrected} came back)
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-foreground-subtle">
          <span>{data.weeks[0]?.weekOf.slice(5)}</span>
          <span>this week</span>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <Card
          title="Students by how they use Docket"
          action={
            shown.length > 0 && seg !== "all" ? (
              <span className="flex gap-1.5">
                <button onClick={() => onBulk("message", shown.map((p) => p.id))} className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-[12px] font-semibold text-accent-foreground"><MessagesSquare className="size-3.5" /> Message {shown.length}</button>
                <button onClick={() => onBulk("broadcast", shown.map((p) => p.id))} className="flex items-center gap-1 rounded-full bg-overlay-hover px-3 py-1 text-[12px] font-semibold text-foreground-muted"><Megaphone className="size-3.5" /> Pop-up</button>
              </span>
            ) : null
          }
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(["slipping", "power", "regular", "casual", "new", "churned", "never", "all"] as const).map((s) => (
              <button key={s} onClick={() => setSeg(s)} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold", seg === s ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
                {s === "all" ? "Everyone" : SEGMENT[s].label}
                <span className="tabular-nums opacity-70">{s === "all" ? total : n(s)}</span>
              </button>
            ))}
          </div>
          {seg !== "all" && <p className="mb-2 text-[12px] text-foreground-muted">{SEGMENT[seg].label}: {SEGMENT[seg].hint}.</p>}
          {shown.length === 0 ? (
            <Empty>Nobody here right now.</Empty>
          ) : (
            <ul className="flex max-h-[520px] flex-col overflow-y-auto">
              {shown.map((p) => (
                <li key={p.id}>
                  <button onClick={() => openUser(p.id)} className="flex w-full items-center gap-3 rounded-[12px] px-2 py-2 text-left hover:bg-overlay-hover">
                    <Initials name={p.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-semibold text-foreground">{p.name}</span>
                        {seg === "all" && <Chip tone={SEGMENT[p.segment].tone}>{SEGMENT[p.segment].label}</Chip>}
                        {!p.canvas && <Chip tone="warn">no Canvas</Chip>}
                      </span>
                      <span className="block truncate text-[12px] text-foreground-muted">
                        {p.d7} days this week, {p.prev7} last week · last on {pageName(p.lastPath)} {timeAgo(p.lastActiveAt)}
                      </span>
                    </span>
                    <span className="flex w-24 shrink-0 items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                        <span className="block h-full rounded-full" style={{ width: `${p.score}%`, background: scoreColor(p.score) }} />
                      </span>
                      <span className="w-6 text-right text-[12px] font-semibold tabular-nums text-foreground">{p.score}</span>
                    </span>
                    <Eye className="size-3.5 shrink-0 text-foreground-subtle" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-5">
          <Card title="The mix">
            <div className="flex h-3 overflow-hidden rounded-full">
              {(["power", "regular", "casual", "new", "slipping", "churned", "never"] as Segment[]).map((s) => (
                <span key={s} title={`${SEGMENT[s].label}: ${n(s)}`} style={{ flex: n(s), background: { good: "var(--success)", accent: "var(--accent)", neutral: "var(--border-strong)", warn: "var(--warning)", bad: "var(--danger)" }[SEGMENT[s].tone], opacity: s === "new" ? 0.55 : s === "never" ? 0.55 : 1 }} />
              ))}
            </div>
            <ul className="mt-3 flex flex-col gap-1 text-[13px]">
              {(["power", "regular", "casual", "new", "slipping", "churned", "never"] as Segment[]).map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <Chip tone={SEGMENT[s].tone}>{SEGMENT[s].label}</Chip>
                  <span className="text-foreground-muted">{SEGMENT[s].hint}</span>
                  <b className="ml-auto tabular-nums text-foreground">{n(s)}</b>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Where people went quiet">
            {data.lastPages.length === 0 ? (
              <Empty>No one has gone quiet yet.</Empty>
            ) : (
              <ul className="flex flex-col gap-1.5 text-[13px]">
                {data.lastPages.map((p) => (
                  <li key={p.path} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-foreground">{pageName(p.path)}</span>
                    <b className="tabular-nums text-foreground">{p.n}</b>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11px] text-foreground-subtle">The last page slipping and quiet students had open. A page that keeps showing up here may be where Docket loses people.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="size-2 rounded-full" style={{ background: c }} /> {t}
    </span>
  );
}
