"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { DateTime } from "luxon";
import { Copy, Pencil, Search, Trash2 } from "@/components/icons";

const Square = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden><rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" /></svg>
);
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { MarkIcon, type BroadcastItem } from "@/components/broadcasts";
import { Chip, Empty } from "@/components/admin/ui";
import { audienceLabel, Preview } from "@/components/admin/compose";
import { audienceToDraft, handOff, type ComposeKind } from "@/components/admin/compose-store";
import { DEFAULT_DESIGN, TONE_COLOR, type Design } from "@/lib/broadcast-design";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";

export type SentRow = BroadcastItem & {
  audience: string;
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
  status: "live" | "scheduled" | "expired" | "ended";
  reach: number;
  seen: number;
  dismissed: number;
  clicked: number;
  read: number;
  design: Design | null;
};

const KIND_LABEL: Record<string, string> = { note: "Notification", banner: "Banner", popup: "Pop-up", urgent: "Urgent", review: "Review", rate: "Rating check-in", invite: "Invite push" };
const STATUS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "scheduled", label: "Scheduled" },
  { id: "done", label: "Finished" },
] as const;
const statusTone = (s: SentRow["status"]) => (s === "live" ? "good" : s === "scheduled" ? "warn" : "neutral");
const statusLabel = (s: SentRow["status"]) => (s === "live" ? "Live" : s === "scheduled" ? "Scheduled" : s === "expired" ? "Finished" : "Ended");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/**
 * Sent: everything that went out or is waiting to, grouped by month, with
 * search and filters. Each row shows how far it got (reached, seen, acted
 * on). Opening one shows the exact message, its numbers, and lets you
 * edit, duplicate, end or delete it.
 */
export function SentSection({ go }: { go: (id: string) => void }) {
  const { data, mutate } = useSWR<{ broadcasts: SentRow[] }>("/api/admin/broadcasts", fetcher, { refreshInterval: 120_000 });
  const [status, setStatus] = useState<(typeof STATUS)[number]["id"]>("all");
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<SentRow | null>(null);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.broadcasts ?? []).filter(
      (b) =>
        (status === "all" || (status === "done" ? b.status === "ended" || b.status === "expired" : b.status === status)) &&
        (kind === "all" || b.kind === kind) &&
        (!needle || `${b.title} ${b.body} ${b.design?.label ?? ""}`.toLowerCase().includes(needle))
    );
  }, [data, status, kind, q]);
  const groups = useMemo(() => {
    const m = new Map<string, SentRow[]>();
    for (const b of list) {
      const k = DateTime.fromISO(b.createdAt).toFormat("LLLL yyyy");
      m.set(k, [...(m.get(k) ?? []), b]);
    }
    return [...m.entries()];
  }, [list]);
  const count = (s: string) => (data?.broadcasts ?? []).filter((b) => (s === "done" ? b.status === "ended" || b.status === "expired" : s === "all" || b.status === s)).length;
  const kinds = [...new Set((data?.broadcasts ?? []).map((b) => b.kind))];

  function edit(b: SentRow, copy = false) {
    handOff({
      kind: b.kind as ComposeKind,
      title: b.title,
      body: b.body,
      ctaLabel: b.ctaLabel ?? "",
      cta: b.ctaUrl ?? "",
      ...audienceToDraft(b.audience),
      design: b.design ?? DEFAULT_DESIGN,
      duration: b.endsAt ? "1d" : "none",
      ...(copy ? {} : { editId: b.id, editStatus: b.status }),
    });
    go("broadcasts");
  }
  async function act(b: SentRow, how: "end" | "delete") {
    const res = await fetch(`/api/admin/broadcasts/${b.id}`, { method: how === "delete" ? "DELETE" : "PATCH", headers: { "Content-Type": "application/json" }, body: how === "end" ? JSON.stringify({ action: "end" }) : undefined });
    if (!res.ok) return toast.error("That didn't work. Try again.");
    toast.success(how === "delete" ? "Deleted" : "Ended. It stays here with its numbers.");
    setOpen(null);
    void mutate();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="admin-input flex h-10 items-center gap-2 rounded-full px-3.5 sm:w-72">
          <Search className="size-4 shrink-0 text-foreground-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search what you've sent" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none sm:text-[14px]" />
        </label>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {STATUS.map((s) => (
            <button key={s.id} onClick={() => setStatus(s.id)} aria-pressed={status === s.id} className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold", status === s.id ? "bg-foreground text-background" : "admin-field text-foreground")}>
              {s.label} <span className="t-num opacity-60">{count(s.id)}</span>
            </button>
          ))}
          {kinds.length > 1 && (
            <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Format" className="admin-input h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold">
              <option value="all">Every format</option>
              {kinds.map((k) => (
                <option key={k} value={k}>{KIND_LABEL[k] ?? k}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {!data ? (
        <div className="lg-skeleton h-64 rounded-[20px]" />
      ) : list.length === 0 ? (
        <Empty>{data.broadcasts.length ? "Nothing matches those filters." : "Nothing sent yet. Write your first message in Compose."}</Empty>
      ) : (
        groups.map(([month, rows]) => (
          <section key={month}>
            <h2 className="mb-2 px-1 text-[13px] font-semibold text-foreground-muted">{month}</h2>
            <ul className="admin-card overflow-hidden rounded-[20px]">
              {rows.map((b, i) => (
                <li key={b.id} className={cn(i > 0 && "border-t border-[var(--admin-line)]")}>
                  <button onClick={() => setOpen(b)} className="admin-row flex w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="grid size-10 shrink-0 place-items-center rounded-[12px]" style={{ background: `color-mix(in srgb, ${TONE_COLOR[b.design?.tone ?? "docket"]} 14%, transparent)`, color: TONE_COLOR[b.design?.tone ?? "docket"] }}>
                      <MarkIcon mark={b.design?.mark ?? (b.kind === "urgent" ? "alert" : b.kind === "invite" ? "gift" : b.kind === "rate" || b.kind === "review" ? "star" : "megaphone")} className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold text-foreground">{b.design?.label || b.title}</span>
                        <Chip tone={statusTone(b.status)} className="shrink-0">{statusLabel(b.status)}</Chip>
                      </span>
                      <span className="block truncate text-[13px] text-foreground-muted">
                        {KIND_LABEL[b.kind] ?? b.kind} · {audienceLabel(b.audience)} · {b.status === "scheduled" ? `starts ${DateTime.fromISO(b.startsAt).toRelative()}` : DateTime.fromISO(b.startsAt).toFormat("LLL d, h:mm a")}
                      </span>
                    </span>
                    <span className="hidden shrink-0 grid-cols-3 gap-5 text-right sm:grid">
                      <Metric n={b.reach} l="reach" />
                      <Metric n={`${pct(b.kind === "note" ? b.read : b.seen, b.reach)}%`} l={b.kind === "note" ? "read" : "seen"} />
                      <Metric n={`${pct(b.clicked, b.seen)}%`} l="tapped" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <Detail row={open} onClose={() => setOpen(null)} onEdit={(b) => edit(b)} onCopy={(b) => edit(b, true)} onAct={act} />
    </div>
  );
}

function Metric({ n, l }: { n: number | string; l: string }) {
  return (
    <span className="w-14">
      <span className="t-num block text-[15px] font-semibold text-foreground">{n}</span>
      <span className="block text-[11px] text-foreground-subtle">{l}</span>
    </span>
  );
}

function Detail({ row, onClose, onEdit, onCopy, onAct }: { row: SentRow | null; onClose: () => void; onEdit: (b: SentRow) => void; onCopy: (b: SentRow) => void; onAct: (b: SentRow, how: "end" | "delete") => void }) {
  const [sure, setSure] = useState<"end" | "delete" | null>(null);
  const b = row;
  const funnel = b
    ? [
        { l: "Could get it", n: b.reach },
        { l: b.kind === "note" ? "Delivered" : "Saw it", n: b.seen },
        ...(b.kind === "note" ? [{ l: "Read it", n: b.read }] : []),
        { l: "Tapped the button", n: b.clicked },
        ...(b.kind !== "note" && b.kind !== "rate" ? [{ l: "Closed it", n: b.dismissed }] : []),
      ]
    : [];
  return (
    <Dialog open={!!b} onOpenChange={(v) => { if (!v) { onClose(); setSure(null); } }}>
      <DialogContent phone="full" className="admin-root flex max-h-[min(92dvh,860px)] max-w-[860px] flex-col overflow-y-auto p-5 sm:p-6">
        {b && (
          <>
            <div className="pr-10">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <Chip tone={statusTone(b.status)}>{statusLabel(b.status)}</Chip>
                <span className="text-[13px] text-foreground-muted">{KIND_LABEL[b.kind] ?? b.kind}</span>
              </div>
              <DialogTitle>{b.design?.label || b.title}</DialogTitle>
              <DialogDescription>
                {audienceLabel(b.audience)}. {b.status === "scheduled" ? "Starts" : "Started"} {DateTime.fromISO(b.startsAt).toFormat("ccc, LLL d 'at' h:mm a")}
                {b.endsAt ? `, ${b.status === "live" || b.status === "scheduled" ? "ends" : "ended"} ${DateTime.fromISO(b.endsAt).toFormat("ccc, LLL d 'at' h:mm a")}` : ", no end set"}.
              </DialogDescription>
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_320px]">
              <div className="flex flex-col gap-4">
                <div className="admin-card rounded-[18px] p-4">
                  <p className="mb-3 text-[14px] font-semibold text-foreground">How it landed</p>
                  <ul className="flex flex-col gap-2.5">
                    {funnel.map((f) => (
                      <li key={f.l}>
                        <div className="mb-1 flex text-[13px]">
                          <span className="text-foreground-muted">{f.l}</span>
                          <span className="t-num ml-auto font-semibold text-foreground">
                            {f.n}
                            {f.l !== "Could get it" && <span className="ml-1.5 font-normal text-foreground-subtle">{pct(f.n, b.reach)}%</span>}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-overlay-hover">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, pct(f.n, b.reach))}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[12px] text-foreground-muted">Counts students who opened Docket while it was up. Reach is who matches the audience right now.</p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  <ActionBtn icon={Pencil} label="Edit" onClick={() => onEdit(b)} disabled={b.status === "ended" || b.status === "expired"} />
                  <ActionBtn icon={Copy} label="Duplicate" onClick={() => onCopy(b)} />
                  {(b.status === "live" || b.status === "scheduled") && <ActionBtn icon={Square} label={b.status === "scheduled" ? "Cancel" : "End now"} onClick={() => setSure("end")} />}
                  <ActionBtn icon={Trash2} label="Delete" danger onClick={() => setSure("delete")} />
                </div>
                {sure && (
                  <div className="rounded-[16px] bg-danger/8 p-4">
                    <p className="text-[14px] font-medium text-foreground">{sure === "delete" ? `Delete it and its numbers?${b.kind === "note" ? " It also comes out of every student's bell." : ""}` : "Take it down for everyone now? It stays here with its numbers."}</p>
                    <div className="mt-3 flex gap-2">
                      <button onClick={() => setSure(null)} className="h-9 rounded-full px-4 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover">Keep it</button>
                      <button onClick={() => onAct(b, sure)} className="h-9 rounded-full bg-danger px-4 text-[13px] font-semibold text-white">{sure === "delete" ? "Delete" : "End it"}</button>
                    </div>
                  </div>
                )}
              </div>
              <Preview item={b} kind={b.kind as ComposeKind} body={b.body} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ActionBtn({ icon: I, label, onClick, danger, disabled }: { icon: (p: { className?: string }) => React.ReactNode; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className={cn("admin-field flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-semibold disabled:opacity-40", danger ? "text-danger" : "text-foreground")}>
      <I className="size-4" /> {label}
    </button>
  );
}

