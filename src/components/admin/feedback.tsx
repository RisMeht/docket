"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Bug, Lightbulb, MessageSquare, Reply, Search, Star, Trash2, AlertTriangle, Smartphone, ExternalLink, Heart, Copy } from "@/components/icons";
import { Card, Chip, Empty, Kpi, Segmented, timeAgo } from "@/components/admin/ui";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AREAS, AREA_LABELS, SEVERITY_LABELS, STATUSES, deviceLine, isClosed, sortFeedback, wishTone, type FeedbackTone, type Area, type DeviceInfo, type FeedbackKind, type FeedbackStatus, type Severity } from "@/lib/feedback";

/*
 * Feedback, for the owner: one inbox of bug reports, ideas and notes with
 * a status each (New → Looking → Planned → Fixed / Not planned), a reply
 * that lands in the student's messages, and "Tell them" when something is
 * fixed. Ratings shows the 1-5 check-ins, the average, and the features
 * students ask for most.
 */

type Report = {
  id: string;
  message: string;
  pageUrl: string | null;
  createdAt: string;
  userId: string;
  name: string;
  email: string;
  kind: FeedbackKind;
  severity?: Severity;
  area: Area;
  expected?: string;
  device?: DeviceInfo;
  status: FeedbackStatus;
  reply?: string;
  repliedAt?: string;
  guide?: string | null;
};

const ADMIN_STATUS: Record<FeedbackStatus, string> = { new: "New", looking: "Looking", planned: "Planned", fixed: "Fixed", wont: "Not planned" };
const STATUS_TONE: Record<FeedbackStatus, "neutral" | "good" | "warn" | "bad" | "accent"> = { new: "bad", looking: "warn", planned: "accent", fixed: "good", wont: "neutral" };

export function FeedbackSection({ openUser, go }: { openUser?: (id: string) => void; go?: (id: string) => void }) {
  const [view, setView] = useState<"inbox" | "ratings">("inbox");
  const { data } = useSWR<{ reports: Report[] }>("/api/admin/bug-reports", fetcher, { refreshInterval: 120_000 });
  const { data: rv } = useSWR<ReviewsData>("/api/admin/reviews", fetcher, { refreshInterval: 120_000 });
  const reports = data?.reports ?? [];
  const open = reports.filter((r) => !isClosed(r.status));
  const [weekAgo] = useState(() => Date.now() - 7 * 86_400_000);

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Open bugs" value={open.filter((r) => r.kind === "bug").length} sub={`${open.filter((r) => r.severity === "blocking").length} stopping someone`} />
        <Kpi label="Open ideas" value={open.filter((r) => r.kind === "idea").length} sub={`${reports.filter((r) => r.kind === "idea" && r.status === "planned").length} planned`} tone="#f59e0b" />
        <Kpi label="New this week" value={reports.filter((r) => new Date(r.createdAt).getTime() > weekAgo).length} sub={`${reports.filter((r) => r.status === "fixed" && new Date(r.createdAt).getTime() > weekAgo).length} already fixed`} tone="#16a34a" />
        <Kpi label="Rating" value={rv?.average != null ? rv.average.toFixed(1) : "None yet"} sub={rv?.count ? `from ${rv.count} ${rv.count === 1 ? "answer" : "answers"}` : "Send a rating check-in"} tone="#f5b301" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={view} onChange={setView} options={[{ id: "inbox", label: `Inbox (${open.length})` }, { id: "ratings", label: `Ratings (${rv?.count ?? 0})` }]} />
        {go && (
          <button
            onClick={() => {
              try {
                sessionStorage.setItem("docket-admin-template", "rate");
              } catch {}
              go("broadcasts");
            }}
            className="admin-field ml-auto flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-foreground"
          >
            <Star className="size-3.5" /> Send a rating check-in
          </button>
        )}
        <button
          onClick={() => void copyAll(reports, rv)}
          disabled={!data || !rv}
          className={cn("admin-field flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-foreground disabled:opacity-50", !go && "ml-auto")}
          title="Copies every report and rating as plain text, sorted into likes, wants and problems"
        >
          <Copy className="size-3.5" /> Copy all
        </button>
      </div>

      {view === "inbox" ? <Inbox reports={reports} loading={!data} openUser={openUser} /> : <ReviewsCard />}
    </div>
  );
}

function Inbox({ reports, loading, openUser }: { reports: Report[]; loading: boolean; openUser?: (id: string) => void }) {
  const { mutate } = useSWR<{ reports: Report[] }>("/api/admin/bug-reports", fetcher);
  const [kind, setKind] = useState<"all" | FeedbackKind>("all");
  const [state, setState] = useState<"open" | FeedbackStatus | "all">("open");
  const [area, setArea] = useState<"all" | Area>("all");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const sev = { blocking: 0, annoying: 1, small: 2 } as const;
    return reports
      .filter((r) => kind === "all" || r.kind === kind)
      .filter((r) => (state === "all" ? true : state === "open" ? !isClosed(r.status) : r.status === state))
      .filter((r) => area === "all" || r.area === area)
      .filter((r) => !needle || `${r.message} ${r.expected ?? ""} ${r.name} ${r.email} ${r.pageUrl ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => (state === "open" ? (a.severity ? sev[a.severity] : 3) - (b.severity ? sev[b.severity] : 3) : 0) || +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [reports, kind, state, area, q]);

  const areaCounts = useMemo(() => {
    const m = new Map<Area, number>();
    for (const r of reports) if (!isClosed(r.status)) m.set(r.area, (m.get(r.area) ?? 0) + 1);
    return m;
  }, [reports]);

  async function patch(r: Report, body: Record<string, unknown>, msg?: string) {
    const res = await fetch(`/api/admin/bug-reports/${r.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return toast.error((await res.json().catch(() => ({}))).error ?? "Couldn't save that");
    if (msg) toast.success(msg);
    void mutate();
  }
  async function remove(r: Report) {
    if (!confirm("Delete this report?")) return;
    await fetch(`/api/admin/bug-reports/${r.id}`, { method: "DELETE" });
    void mutate();
    toast.success("Deleted");
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={kind} onChange={setKind} options={[{ id: "all", label: "Everything" }, { id: "bug", label: "Bugs" }, { id: "idea", label: "Ideas" }, { id: "other", label: "Other" }]} />
          <Segmented
            value={state}
            onChange={setState}
            options={[{ id: "open", label: "Open" }, ...STATUSES.map((s) => ({ id: s, label: ADMIN_STATUS[s] })), { id: "all", label: "All" }]}
          />
          <label className="admin-input flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-full px-3">
            <Search className="size-3.5 text-foreground-subtle" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reports" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <AreaPill on={area === "all"} onClick={() => setArea("all")}>All areas</AreaPill>
          {AREAS.filter((a) => areaCounts.get(a)).map((a) => (
            <AreaPill key={a} on={area === a} onClick={() => setArea(a)}>
              {AREA_LABELS[a]} <span className="tabular-nums opacity-70">{areaCounts.get(a)}</span>
            </AreaPill>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-48 lg-skeleton rounded-[22px] bg-overlay-hover" />
      ) : list.length === 0 ? (
        <Empty>{state === "open" ? "Nothing open. Nice." : "No reports match."}</Empty>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map((r) => (
            <ReportRow key={r.id} r={r} patch={patch} remove={remove} openUser={openUser} />
          ))}
        </ul>
      )}
    </div>
  );
}

function AreaPill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cn("flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors", on ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
      {children}
    </button>
  );
}

function ReportRow({ r, patch, remove, openUser }: { r: Report; patch: (r: Report, body: Record<string, unknown>, msg?: string) => Promise<unknown>; remove: (r: Report) => void; openUser?: (id: string) => void }) {
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [notify, setNotify] = useState(true);
  const dev = deviceLine(r.device);
  const Icon = r.kind === "idea" ? Lightbulb : r.kind === "bug" ? Bug : MessageSquare;

  async function sendReply() {
    if (!reply.trim() || busy) return;
    setBusy(true);
    await patch(r, { reply: reply.trim(), status: r.status === "new" ? "looking" : r.status }, `Sent to ${r.name}`);
    setBusy(false);
    setReply("");
    setReplying(false);
  }

  return (
    <li className={cn("admin-card rounded-[20px] p-4", isClosed(r.status) && "opacity-70")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-[11px]", r.severity === "blocking" ? "bg-danger/12 text-danger" : r.kind === "idea" ? "bg-amber-500/15 text-amber-600 dark:text-amber-300" : "bg-accent-soft text-accent")}>
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip tone={STATUS_TONE[r.status]}>{ADMIN_STATUS[r.status]}</Chip>
            {r.severity && (
              <Chip tone={r.severity === "blocking" ? "bad" : r.severity === "annoying" ? "warn" : "neutral"}>
                {r.severity === "blocking" && <AlertTriangle className="size-3" />} {SEVERITY_LABELS[r.severity]}
              </Chip>
            )}
            <Chip>{AREA_LABELS[r.area]}</Chip>
            {r.guide && <Chip tone="accent">{r.guide === "og" ? "OG Guide" : "Guide"}</Chip>}
          </div>
          <Parts text={r.message} fallback={r.kind === "idea" ? "want" : r.kind === "bug" ? "problem" : "note"} className="mt-2" />
          {r.expected && (
            <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground-muted">
              <span className="font-semibold text-foreground-muted">{r.kind === "bug" ? "Expected: " : "Why: "}</span>
              {r.expected}
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-subtle">
            <button onClick={() => openUser?.(r.userId)} className="font-semibold text-foreground-muted hover:text-foreground">{r.name}</button>
            <span>{timeAgo(r.createdAt)}</span>
            {r.pageUrl && (
              <a href={r.pageUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:text-foreground">
                {r.pageUrl} <ExternalLink className="size-3" />
              </a>
            )}
            {dev && (
              <span className="flex items-center gap-1" title={r.device?.ua}>
                <Smartphone className="size-3" /> {dev}
              </span>
            )}
          </p>
          {r.reply && (
            <div className="mt-2.5 rounded-[12px] bg-overlay-hover px-3 py-2">
              <p className="text-[11px] font-semibold text-accent">You replied {r.repliedAt ? timeAgo(r.repliedAt) : ""}</p>
              <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-foreground-muted">{r.reply}</p>
            </div>
          )}
          {replying && (
            <div className="mt-3 flex flex-col gap-2">
              <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={2000} autoFocus placeholder={`Reply to ${r.name}. It shows in their messages and on this report.`} className="admin-input w-full resize-none rounded-[14px] px-3 py-2 text-[13px] outline-none" />
              <div className="flex justify-end gap-2">
                <button onClick={() => setReplying(false)} className="h-8 rounded-full px-3 text-[12px] font-semibold text-foreground-muted hover:bg-overlay-hover">Cancel</button>
                <button onClick={() => void sendReply()} disabled={!reply.trim() || busy} className="admin-primary h-8 rounded-full px-4 text-[12px] font-semibold text-accent-foreground disabled:opacity-50">{busy ? "Sending…" : "Send reply"}</button>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--admin-line)] pt-3">
        {STATUSES.filter((s) => s !== r.status).map((s) => (
          <button
            key={s}
            onClick={() => void patch(r, { status: s, notify: notify && s !== "new" }, notify && s !== "new" ? `${ADMIN_STATUS[s]} · ${r.name} was told` : ADMIN_STATUS[s])}
            className={cn("rounded-full px-3 py-1 text-[12px] font-semibold transition-colors", s === "fixed" ? "bg-success/12 text-success hover:bg-success/20" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}
          >
            {s === "new" ? "Reopen" : ADMIN_STATUS[s]}
          </button>
        ))}
        <label className="ml-1 flex items-center gap-1.5 text-[12px] text-foreground-subtle" title="Puts a note in their bell when the status changes">
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Tell them
        </label>
        <span className="ml-auto flex gap-1">
          <button onClick={() => setReplying((v) => !v)} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground">
            <Reply className="size-3.5" /> Reply
          </button>
          <button onClick={() => remove(r)} className="grid size-8 place-items-center rounded-full text-foreground-subtle hover:bg-danger/10 hover:text-danger" aria-label="Delete">
            <Trash2 className="size-3.5" />
          </button>
        </span>
      </div>
    </li>
  );
}

type ReviewsData = {
  count: number;
  average: number | null;
  spread: number[];
  themes: { word: string; count: number; examples: string[] }[];
  reviews: { id: string; userId: string; name: string; stars: number; comment: string; wish: string | null; createdAt: string }[];
};

/** What students said when asked to rate Docket, and what they want next. */
export function ReviewsCard() {
  const { data } = useSWR<ReviewsData>("/api/admin/reviews", fetcher, { refreshInterval: 120_000 });
  const [filter, setFilter] = useState<number | null>(null);
  if (!data) return <div className="h-48 lg-skeleton rounded-[22px] bg-overlay-hover" />;
  if (data.count === 0) return <Empty>No ratings yet. Send a rating check-in from Broadcasts and the answers land here.</Empty>;
  const list = data.reviews.filter((r) => filter == null || r.stars === filter);
  const top = Math.max(1, ...data.spread);
  const wishes = data.reviews.filter((r) => r.wish && wishTone(r.wish) === "want");
  return (
    <div className="flex flex-col gap-4">
      <Card title="Ratings" action={<span className="text-[12px] text-foreground-subtle">{data.count} {data.count === 1 ? "answer" : "answers"}</span>}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex shrink-0 flex-col items-center gap-1 sm:w-36">
            <span className="text-[40px] font-semibold leading-none tracking-tight text-foreground tabular-nums">{data.average?.toFixed(1)}</span>
            <Stars n={Math.round(data.average ?? 0)} />
            <span className="text-[12px] text-foreground-muted">average</span>
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            {[5, 4, 3, 2, 1].map((n) => (
              <button key={n} onClick={() => setFilter(filter === n ? null : n)} className={cn("flex items-center gap-2 rounded-full px-1.5 py-0.5 text-left", filter === n && "bg-accent-soft")}>
                <span className="w-3 text-[12px] font-semibold tabular-nums text-foreground-muted">{n}</span>
                <Star weight="bold" className="size-3 text-[#f5b301]" />
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-overlay-hover">
                  <span className="block h-full rounded-full bg-gradient-to-r from-[#ffd25e] to-[#f59e0b]" style={{ width: `${(data.spread[n - 1] / top) * 100}%` }} />
                </span>
                <span className="w-6 text-right text-[12px] tabular-nums text-foreground-subtle">{data.spread[n - 1]}</span>
              </button>
            ))}
          </div>
        </div>
      </Card>

      {wishes.length > 0 && (
        <Card title="Features students want" sub={`${wishes.length} ${wishes.length === 1 ? "wish" : "wishes"} from rating check-ins. Themes need two or more people.`} icon={<Lightbulb className="size-4" />}>
          {data.themes.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {data.themes.map((t) => (
                <span key={t.word} title={t.examples.join("\n")} className="flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold text-accent">
                  {t.word} <span className="rounded-full bg-accent px-1.5 text-[11px] tabular-nums text-accent-foreground">{t.count}</span>
                </span>
              ))}
            </div>
          )}
          <ul className="flex max-h-[260px] flex-col divide-y divide-border overflow-y-auto">
            {wishes.map((r) => (
              <li key={r.id} className="flex items-start gap-2 py-2 text-[13px]">
                <span className="min-w-0 flex-1 break-words text-foreground">{r.wish}</span>
                <span className="shrink-0 text-[11px] text-foreground-subtle">{r.name}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={filter ? `${filter}-star answers` : "Every answer"}>
        <ul className="flex max-h-[420px] flex-col divide-y divide-border overflow-y-auto">
          {list.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 py-3">
              <div className="flex items-center gap-2">
                <Stars n={r.stars} />
                <span className="truncate text-[13px] font-semibold text-foreground">{r.name}</span>
                <span className="ml-auto shrink-0 text-[11px] text-foreground-subtle">{timeAgo(r.createdAt)}</span>
              </div>
              {(r.comment || r.wish) ? (
                <div className="flex flex-col gap-1.5">
                  {r.comment && <Parts text={r.comment} fallback={r.stars >= 4 ? "like" : "note"} />}
                  {r.wish && <Part tone={wishTone(r.wish)} text={r.wish} />}
                </div>
              ) : (
                <p className="text-[12px] italic text-foreground-subtle">No comment</p>
              )}
            </li>
          ))}
          {list.length === 0 && <li className="py-3 text-[13px] text-foreground-muted">No {filter}-star answers yet.</li>}
        </ul>
      </Card>
    </div>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`${n} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} weight={i <= n ? "bold" : "linear"} className={cn("size-3.5", i <= n ? "text-[#f5b301]" : "text-foreground-subtle/50")} />
      ))}
    </span>
  );
}

const TONES: Record<FeedbackTone, { label: string; Icon: typeof Heart; cls: string } | null> = {
  like: { label: "Likes", Icon: Heart, cls: "bg-success/12 text-success" },
  want: { label: "Wants", Icon: Lightbulb, cls: "bg-amber-500/15 text-amber-600 dark:text-amber-300" },
  problem: { label: "Problem", Icon: Bug, cls: "bg-danger/12 text-danger" },
  note: null,
};

/** One note, split into what the student likes, wants and finds broken,
 * each with its own label so praise never reads as a request. */
function Parts({ text, fallback, className }: { text: string; fallback: FeedbackTone; className?: string }) {
  const parts = sortFeedback(text, fallback);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {parts.map((p, i) => (
        <Part key={i} tone={p.tone} text={p.text} />
      ))}
    </div>
  );
}

function Part({ tone, text }: { tone: FeedbackTone; text: string }) {
  const t = TONES[tone];
  return (
    <p className="flex items-start gap-2 text-[14px] leading-relaxed text-foreground">
      {t ? (
        <span className={cn("mt-[3px] flex h-[18px] w-[80px] shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold", t.cls)}>
          <t.Icon className="size-3" /> {t.label}
        </span>
      ) : (
        <span className="mt-[3px] flex h-[18px] w-[80px] shrink-0 items-center rounded-full bg-overlay-hover px-2 text-[11px] font-semibold text-foreground-muted">Note</span>
      )}
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{text}</span>
    </p>
  );
}

const TAG: Record<FeedbackTone, string> = { like: "LIKES", want: "WANTS", problem: "PROBLEM", note: "NOTE" };

/** Everything as plain text, for pasting into a planning chat. */
async function copyAll(reports: Report[], rv: ReviewsData | undefined) {
  const lines: string[] = [];
  for (const r of reports) {
    lines.push(`## ${r.kind.toUpperCase()} · ${ADMIN_STATUS[r.status]} · ${AREA_LABELS[r.area]} · ${r.createdAt.slice(0, 10)} · from ${r.name}`);
    for (const p of sortFeedback(r.message, r.kind === "idea" ? "want" : r.kind === "bug" ? "problem" : "note")) lines.push(`${TAG[p.tone]}: ${p.text}`);
    if (r.expected) lines.push(`${r.kind === "bug" ? "EXPECTED" : "WHY"}: ${r.expected}`);
    if (r.reply) lines.push(`REPLIED: ${r.reply}`);
    lines.push("");
  }
  for (const r of rv?.reviews ?? []) {
    lines.push(`## RATING ${r.stars}/5 · ${r.createdAt.slice(0, 10)} · from ${r.name}`);
    for (const p of sortFeedback(r.comment, r.stars >= 4 ? "like" : "note")) lines.push(`${TAG[p.tone]}: ${p.text}`);
    if (r.wish) lines.push(`${TAG[wishTone(r.wish)]}: ${r.wish}`);
    lines.push("");
  }
  try {
    await navigator.clipboard.writeText(lines.join("\n").trim());
    toast.success(`Copied ${reports.length + (rv?.reviews.length ?? 0)} items`);
  } catch {
    toast.error("Couldn't copy");
  }
}
