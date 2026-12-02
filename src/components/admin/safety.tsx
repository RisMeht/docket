"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { AlertTriangle, Check, ShieldCheck } from "@/components/icons";
import { Card, Chip, Empty, Segmented, timeAgo } from "@/components/admin/ui";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { REPORT_REASONS } from "@/lib/chat-filter";
import type { Mute, Report } from "@/lib/chat";

type Data = { reports: Report[]; users: Record<string, { name: string | null; email: string }>; mutes: Record<string, Mute | null> };

const reasonLabel = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;
const MUTES = [
  { days: null, label: "Don't pause" },
  { days: 3, label: "Pause 3 days" },
  { days: 14, label: "Pause 2 weeks" },
  { days: -1, label: "Pause until I lift it" },
] as const;

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/admin/safety", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "That didn't work");
}

/** Reported friend chats. Docket only ever sees messages someone reported. */
export function SafetySection({ openUser }: { openUser?: (id: string) => void }) {
  const { data, mutate } = useSWR<Data>("/api/admin/safety", fetcher);
  const [tab, setTab] = useState<"open" | "closed">("open");
  if (!data) return <div className="h-64 animate-pulse rounded-[22px] bg-overlay-hover" />;
  const list = data.reports.filter((r) => (tab === "open" ? r.status === "open" : r.status !== "open"));
  const name = (id: string) => data.users[id]?.name ?? "Someone";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented value={tab} onChange={setTab} options={[{ id: "open", label: `Open (${data.reports.filter((r) => r.status === "open").length})` }, { id: "closed", label: "Closed" }]} />
        <p className="text-[12px] text-foreground-muted">Students can only message friends. Swears are masked and slurs, sexual messages and self-harm taunts are refused before they send.</p>
      </div>
      {list.length === 0 ? (
        <Empty>{tab === "open" ? "No reports waiting. When a student reports a chat, it shows up here with the conversation." : "Nothing closed yet."}</Empty>
      ) : (
        list.map((r) => <ReportCard key={r.id} r={r} name={name} email={(id) => data.users[id]?.email ?? ""} mute={data.mutes[r.about] ?? null} openUser={openUser} done={() => void mutate()} />)
      )}
    </div>
  );
}

function ReportCard({ r, name, email, mute, openUser, done }: { r: Report; name: (id: string) => string; email: (id: string) => string; mute: Mute | null; openUser?: (id: string) => void; done: () => void }) {
  const [pick, setPick] = useState<string[]>([]);
  const [muteDays, setMuteDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(body: Record<string, unknown>, ok: string) {
    setBusy(true);
    try {
      await post(body);
      toast.success(ok);
      done();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const open = r.status === "open";
  return (
    <Card
      icon={<AlertTriangle />}
      title={<span><button type="button" onClick={() => openUser?.(r.by)} className="hover:underline">{name(r.by)}</button> reported <button type="button" onClick={() => openUser?.(r.about)} className="hover:underline">{name(r.about)}</button></span>}
      sub={`${reasonLabel(r.reason)} · ${timeAgo(r.at)} · ${email(r.about)}`}
      action={open ? <Chip tone="warn">Open</Chip> : <Chip tone={r.status === "actioned" ? "good" : "neutral"}>{r.action ?? r.status}</Chip>}
    >
      {r.note && <p className="mb-3 rounded-[14px] bg-[var(--ag-well)] px-3 py-2 text-[13px] text-foreground">&ldquo;{r.note}&rdquo;</p>}
      {mute && <p className="mb-3 flex items-center justify-between gap-2 text-[12px] text-foreground-muted">Messages paused {mute.until ? `until ${new Date(mute.until).toLocaleDateString()}` : "until lifted"}<button type="button" disabled={busy} onClick={() => void run({ action: "unmute", userId: r.about }, "Messages turned back on")} className="font-semibold text-accent">Lift pause</button></p>}
      {r.context.length === 0 ? (
        <Empty>They hadn&apos;t messaged each other yet.</Empty>
      ) : (
        <ol className="flex max-h-[360px] flex-col gap-1.5 overflow-y-auto rounded-[14px] bg-[var(--ag-well)] p-3">
          {r.context.map((m) => {
            const theirs = m.from === r.about;
            const on = pick.includes(m.id);
            return (
              <li key={m.id} className={cn("flex", theirs ? "justify-start" : "justify-end")}>
                <button
                  type="button"
                  disabled={!open || !theirs}
                  onClick={() => setPick((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id]))}
                  title={open && theirs ? "Select to remove" : undefined}
                  className={cn("max-w-[80%] whitespace-pre-wrap break-words rounded-[16px] px-3 py-1.5 text-left text-[13px]", theirs ? "bg-surface text-foreground" : "bg-accent-soft text-foreground", on && "ring-2 ring-danger")}
                >
                  <span className="block text-[10px] font-semibold text-foreground-muted">{name(m.from)} · {new Date(m.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  {m.body}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {open && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select value={String(muteDays)} onChange={(e) => setMuteDays(e.target.value === "null" ? null : Number(e.target.value))} className="glass-field h-9 rounded-full px-3 text-[13px]">
            {MUTES.map((m) => <option key={String(m.days)} value={String(m.days)}>{m.label}</option>)}
          </select>
          <span className="flex-1 text-[12px] text-foreground-muted">{pick.length ? `${pick.length} message${pick.length === 1 ? "" : "s"} will be removed` : "Tap their messages to remove them"}</span>
          <button type="button" disabled={busy} onClick={() => void run({ action: "dismiss", id: r.id }, "Report dismissed")} className="glass-control h-9 rounded-full px-4 text-[13px] font-semibold">Dismiss</button>
          <button type="button" disabled={busy || (!pick.length && muteDays === null)} onClick={() => void run({ action: "act", id: r.id, remove: pick, muteDays }, "Done")} className="glass-tint flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
            <Check className="size-3.5" weight="bold" /> Take action
          </button>
        </div>
      )}
      {!open && <p className="mt-2 flex items-center gap-1.5 text-[12px] text-foreground-muted"><ShieldCheck className="size-3.5" /> Closed {timeAgo(r.closedAt)}</p>}
    </Card>
  );
}
