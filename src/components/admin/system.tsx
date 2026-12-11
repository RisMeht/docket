"use client";

import useSWR from "swr";
import { toast } from "sonner";
import { ScrollText, Power, CheckCircle2, AlertTriangle } from "@/components/icons";
import { AskMark } from "@/components/ui/ask-mark";
import { fetcher } from "@/lib/types";
import { Switch } from "@/components/ui/switch";
import { ROLLOUTS, ROLLOUT_KEYS, type RolloutKey } from "@/lib/rollouts";
import { Bars, Card, Chip, Empty, Initials, Kpi, timeAgo } from "@/components/admin/ui";
import { SiteSettingsTab } from "@/components/admin/legacy";

type Ai = { days: { day: string; requests: number; tokens: number }[]; top: { id: string; name: string; email: string; requests: number; tokens: number; cost: number }[]; totals: { requests: number; tokensIn: number; tokensOut: number; cost: number } | null };

export function AiSection({ openUser }: { openUser: (id: string) => void }) {
  const { data } = useSWR<Ai>("/api/admin/ai-usage", fetcher, { refreshInterval: 120_000 });
  if (!data) return <div className="h-64 lg-skeleton rounded-[20px] bg-overlay-hover" />;
  const t = data.totals;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Questions, 30 days" value={t?.requests ?? 0} spark={data.days.map((d) => d.requests)} />
        <Kpi label="Tokens" value={`${Math.round(((t?.tokensIn ?? 0) + (t?.tokensOut ?? 0)) / 1000)}k`} sub={`${Math.round((t?.tokensIn ?? 0) / 1000)}k in · ${Math.round((t?.tokensOut ?? 0) / 1000)}k out`} tone="#8b5cf6" />
        <Kpi label="Token list value" value={`$${(t?.cost ?? 0).toFixed(3)}`} sub="Includes free calls; not actual spend" tone="var(--success)" />
        <Kpi label="List value per question" value={t?.requests ? `$${(t.cost / t.requests).toFixed(4)}` : "—"} tone="#f59e0b" />
      </div>
      <Card title="Questions per day">
        <Bars values={data.days.map((d) => d.requests)} labels={data.days.map((d) => d.day.slice(5))} color="#8b5cf6" />
      </Card>
      <Card title="Who uses the assistant most">
        {data.top.length === 0 ? (
          <Empty>No assistant use recorded yet (tracking started Oct 7).</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {data.top.map((u) => (
              <li key={u.id}>
                <button onClick={() => openUser(u.id)} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-overlay-hover">
                  <Initials name={u.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-foreground">{u.name}</span>
                    <span className="block truncate text-[12px] text-foreground-muted">{u.email}</span>
                  </span>
                  <span className="text-right text-[13px] tabular-nums text-foreground-muted">
                    <b className="text-foreground">{u.requests}</b> asks · {Math.round(u.tokens / 1000)}k tokens
                  </span>
                  <Chip tone={u.cost > 0.1 ? "warn" : "neutral"}>${u.cost.toFixed(3)}</Chip>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

type Audit = { entries: { id: string; action: string; target: string | null; targetUserId: string | null; detail: string | null; at: string }[] };
const ACTION_LABEL: Record<string, string> = {
  message: "Sent a message",
  broadcast: "Published a broadcast",
  broadcast_end: "Ended a broadcast",
  broadcast_delete: "Deleted a broadcast",
  push: "Sent a push",
  force_sync: "Forced a Canvas sync",
  deactivate: "Deactivated",
  reactivate: "Reactivated",
  clear_presence: "Cleared presence",
  flag: "Changed a switch",
};

export function AuditSection({ openUser }: { openUser: (id: string) => void }) {
  const { data } = useSWR<Audit>("/api/admin/audit", fetcher, { refreshInterval: 120_000 });
  const entries = data?.entries ?? [];
  return (
    <Card title={<span className="flex items-center gap-2"><ScrollText className="size-4" /> Everything you&apos;ve done in admin</span>}>
      {entries.length === 0 ? (
        <Empty>Nothing yet. Messages, broadcasts, syncs and account changes show up here.</Empty>
      ) : (
        <ol className="relative flex flex-col gap-3 pl-5 before:absolute before:inset-y-1 before:left-[7px] before:w-px before:bg-border">
          {entries.map((e) => (
            <li key={e.id} className="relative text-[13px]">
              <span className="absolute -left-5 top-1 size-3.5 rounded-full border-2 border-surface bg-accent" />
              <span className="font-semibold text-foreground">{ACTION_LABEL[e.action] ?? e.action}</span>
              {e.target && (
                <>
                  {" · "}
                  <button onClick={() => e.targetUserId && openUser(e.targetUserId)} className="font-semibold text-accent hover:underline">
                    {e.target}
                  </button>
                </>
              )}
              <span className="text-foreground-subtle"> · {timeAgo(e.at)}</span>
              {e.detail && <span className="block text-[13px] text-foreground-muted">{e.detail}</span>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

type Flags = { flags: { ai_assistant: boolean; signups: boolean }; rollouts?: Record<RolloutKey, boolean>; tablesReady: boolean; tables: string[] };

export function SiteSection() {
  const { data, mutate } = useSWR<Flags>("/api/admin/flags", fetcher);
  async function set(key: string, value: boolean) {
    const res = await fetch("/api/admin/flags", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) });
    if (!res.ok) return toast.error("Couldn't change that");
    toast.success("Saved");
    void mutate();
  }
  async function setRollout(rollout: RolloutKey, everyone: boolean) {
    const res = await fetch("/api/admin/flags", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rollout, everyone }) });
    if (!res.ok) return toast.error("Couldn't change that");
    toast.success(everyone ? "On for everyone (within a minute)" : "Back to admins and listed emails");
    void mutate();
  }
  async function ensure() {
    const res = await fetch("/api/admin/flags", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ensureTables: true }) });
    if (!res.ok) return toast.error("Couldn't create them");
    toast.success("Tables ready");
    void mutate();
  }
  return (
    <div className="flex flex-col gap-4">
      <Card title={<span className="flex items-center gap-2"><Power className="size-4" /> Switches</span>}>
        <ul className="flex flex-col divide-y divide-border">
          <FlagRow title="AI assistant" hint="Turn the assistant off for everyone (to save credits or if it misbehaves)." on={data?.flags.ai_assistant ?? true} onChange={(v) => set("ai_assistant", v)} icon={<AskMark className="size-4" />} />
          <FlagRow title="New email sign-ups" hint="Pause new accounts. Canvas sign-in for existing students keeps working." on={data?.flags.signups ?? true} onChange={(v) => set("signups", v)} />
          {ROLLOUT_KEYS.map((k) => (
            <FlagRow key={k} title={ROLLOUTS[k].title} hint={ROLLOUTS[k].hint} on={data?.rollouts?.[k] ?? false} onChange={(v) => setRollout(k, v)} />
          ))}
        </ul>
      </Card>
      <SiteSettingsTab />
      <Card title="Admin database tables">
        <div className="flex flex-wrap items-center gap-2">
          {data?.tablesReady ? (
            <Chip tone="good">
              <CheckCircle2 className="size-3" /> All {data.tables.length} ready
            </Chip>
          ) : (
            <Chip tone="warn">
              <AlertTriangle className="size-3" /> Not created yet
            </Chip>
          )}
          <span className="text-[12px] text-foreground-muted">{data?.tables.join(" · ")}</span>
          {!data?.tablesReady && (
            <button onClick={ensure} className="ml-auto rounded-full bg-accent px-3 py-1.5 text-[12px] font-semibold text-accent-foreground">
              Create now
            </button>
          )}
        </div>
      </Card>
    </div>
  );
}

function FlagRow({ title, hint, on, onChange, icon }: { title: string; hint: string; on: boolean; onChange: (v: boolean) => void; icon?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-3">
      {icon && <span className="flex size-8 items-center justify-center rounded-full bg-accent-soft text-accent">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-foreground">{title}</span>
        <span className="block text-[12px] text-foreground-muted">{hint}</span>
      </span>
      <Switch checked={on} onCheckedChange={onChange} />
    </li>
  );
}
