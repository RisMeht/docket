"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { Card } from "@/components/admin/ui";
import type { FunnelReport, FunnelRow, FunnelSplit } from "@/lib/connect-funnel";

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/** Signup to coming back, step by step, for the last 30 days of signups,
 * with which ways students used and how each device and browser did. */
export function ConnectFunnelCard() {
  const { data } = useSWR<FunnelReport>("/api/admin/funnel", fetcher, { refreshInterval: 5 * 60_000, revalidateOnFocus: false });
  if (!data) return <div className="h-80 lg-skeleton rounded-[22px] bg-overlay-hover" />;
  const top = Math.max(1, data.signups);
  let worst = { i: -1, drop: 0 };
  data.rows.forEach((r, i) => {
    if (i === 0) return;
    const drop = data.rows[i - 1].n - r.n;
    if (drop > worst.drop) worst = { i, drop };
  });
  return (
    <Card title="Canvas connect funnel" sub={`Students who signed up in the last ${data.days} days. Steps logged from Dec 11; older signups only count from data Docket already had.`}>
      <ol className="flex flex-col gap-1.5" aria-label="Funnel">
        {data.rows.map((r, i) => (
          <li key={r.id} className="grid grid-cols-[9.5rem_1fr_4.5rem] items-center gap-3 text-[13px]">
            <span className="truncate font-medium text-foreground">{r.label}</span>
            <span className="relative h-5 overflow-hidden rounded-full bg-overlay-hover">
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(2, (r.n / top) * 100)}%`, background: i === worst.i ? "var(--danger)" : "var(--accent)" }} />
            </span>
            <span className="text-right tabular-nums text-foreground-muted">{r.n} · {pct(r.n, top)}%</span>
          </li>
        ))}
      </ol>
      {worst.i > 0 && <p className="mt-2 text-[12px] text-foreground-muted">Biggest drop: {data.rows[worst.i - 1].label} → {data.rows[worst.i].label} ({worst.drop} students).</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Mini title="Ways" rows={data.ways.filter((w) => w.n > 0)} />
        <Split title="Device" rows={data.byDevice} />
        <Split title="Browser" rows={data.byBrowser} />
      </div>
      {data.errors.length > 0 && <p className="mt-3 text-[12px] text-foreground-muted">Connect errors: {data.errors.map((e) => `${e.reason} (${e.n})`).join(", ")}</p>}
    </Card>
  );
}

function Mini({ title, rows }: { title: string; rows: FunnelRow[] }) {
  return (
    <div>
      <h4 className="mb-1.5 text-[12px] font-semibold text-foreground-muted">{title}</h4>
      {rows.length ? <ul className="flex flex-col gap-1 text-[13px]">{rows.map((r) => <li key={r.id} className="flex justify-between gap-2"><span className="truncate">{r.label}</span><span className="tabular-nums text-foreground-muted">{r.n}</span></li>)}</ul> : <p className="text-[12px] text-foreground-subtle">Nothing logged yet.</p>}
    </div>
  );
}

function Split({ title, rows }: { title: string; rows: FunnelSplit[] }) {
  return (
    <div>
      <h4 className="mb-1.5 text-[12px] font-semibold text-foreground-muted">{title} (connected / signups)</h4>
      <ul className="flex flex-col gap-1 text-[13px]">{rows.slice(0, 7).map((r) => <li key={r.key} className="flex justify-between gap-2"><span className="truncate capitalize">{r.key}</span><span className="tabular-nums text-foreground-muted">{r.connected}/{r.signups}</span></li>)}</ul>
    </div>
  );
}
