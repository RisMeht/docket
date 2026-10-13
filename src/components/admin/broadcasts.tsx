"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Megaphone, AlertTriangle, LayoutDashboard, Trash2 } from "@/components/icons";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BannerStrip, PopupCard, type BroadcastItem } from "@/components/broadcasts";
import { Card, Chip, Empty, timeAgo } from "@/components/admin/ui";
import { useAnalytics } from "@/components/admin/data";
import { CTA_ACTIONS, CTA_PAGES } from "@/lib/cta-actions";
import { RELEASES } from "@/lib/changelog";

type Row = BroadcastItem & { audience: string; startsAt: string; endsAt: string | null; createdAt: string; status: "live" | "scheduled" | "expired" | "ended"; reach: number; seen: number; dismissed: number; clicked: number };

const AUDIENCES = [
  { id: "all", label: "Everyone" },
  { id: "active7", label: "Active this week" },
  { id: "dormant14", label: "Haven't been back in 2 weeks" },
  { id: "never_used", label: "Signed up, never used it" },
  { id: "no_canvas", label: "No Canvas connected" },
  { id: "canvas_stale", label: "Canvas sync broken or stale" },
  { id: "picked", label: "Specific students…" },
];

const KINDS = [
  { id: "popup", label: "Pop-up", hint: "A window they see once", icon: Megaphone },
  { id: "banner", label: "Banner", hint: "A strip under the top bar until closed", icon: LayoutDashboard },
  { id: "urgent", label: "Urgent", hint: "A red strip that can't be closed until it ends", icon: AlertTriangle },
] as const;

const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function BroadcastsSection({ preset }: { preset: string[] | null }) {
  const { data, mutate } = useSWR<{ broadcasts: Row[] }>("/api/admin/broadcasts", fetcher, { refreshInterval: 60_000 });
  const { data: a } = useAnalytics();
  const users = a?.users ?? [];
  const [kind, setKind] = useState<"popup" | "banner" | "urgent">("popup");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  // What the button does: an in-app action, a page, or any link.
  const [ctaKind, setCtaKind] = useState<"action" | "page" | "link">("action");
  const [ctaAction, setCtaAction] = useState<string>(CTA_ACTIONS[0].id);
  const [ctaPage, setCtaPage] = useState<string>(CTA_PAGES[0].id);
  const [ctaLink, setCtaLink] = useState("");
  const ctaUrl = ctaKind === "action" ? ctaAction : ctaKind === "page" ? ctaPage : ctaLink;
  const [aud, setAud] = useState(preset?.length ? "picked" : "all");
  const [picked, setPicked] = useState<string[]>(preset ?? []);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [push, setPush] = useState(false);
  const [sending, setSending] = useState(false);

  const preview: BroadcastItem = { id: "preview", kind, title: title || "Your headline", body: body || (kind === "popup" ? "What you want them to know, in a sentence or two." : ""), ctaLabel: ctaLabel || null, ctaUrl: ctaUrl || null, dismissible: kind !== "urgent" };

  async function publish() {
    if (kind === "urgent" && !endsAt) return toast.error("Urgent strips need an end time, since students can't close them");
    setSending(true);
    const res = await fetch("/api/admin/broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind,
        title,
        body,
        ctaLabel: ctaLabel || null,
        ctaUrl: ctaUrl || null,
        audience: aud === "picked" ? `users:${picked.join(",")}` : aud,
        startsAt: startsAt ? new Date(startsAt) : undefined,
        endsAt: endsAt ? new Date(endsAt) : null,
        push,
      }),
    });
    setSending(false);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(d.error ?? "Couldn't publish");
    toast.success(startsAt && new Date(startsAt) > new Date() ? "Scheduled" : `Live now${d.pushed ? ` · pushed to ${d.pushed}` : ""}`);
    setTitle("");
    setBody("");
    setCtaLabel("");
    setCtaLink("");
    void mutate();
  }

  async function end(id: string, del = false) {
    await fetch(`/api/admin/broadcasts/${id}`, { method: del ? "DELETE" : "PATCH" });
    void mutate();
  }

  const list = data?.broadcasts ?? [];
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <Card title="Compose">
          <div className="grid grid-cols-3 gap-2">
            {KINDS.map((k) => (
              <button
                key={k.id}
                onClick={() => setKind(k.id)}
                className={cn("flex flex-col items-start gap-1 rounded-[16px] border p-3 text-left transition-colors", kind === k.id ? (k.id === "urgent" ? "border-danger bg-danger/8" : "border-accent bg-accent-soft") : "border-border hover:bg-overlay-hover")}
              >
                <k.icon className={cn("size-4", kind === k.id ? (k.id === "urgent" ? "text-danger" : "text-accent") : "text-foreground-subtle")} />
                <span className="text-[13px] font-semibold text-foreground">{k.label}</span>
                <span className="text-[11px] leading-snug text-foreground-muted">{k.hint}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2.5">
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Headline" className="glass-field h-11 rounded-[12px] px-3 text-[14px] font-semibold outline-none" />
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} placeholder="Message (optional for banners)" className="glass-field resize-none rounded-[12px] px-3 py-2 text-[13.5px] outline-none" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[12px] font-semibold text-foreground-muted">Button (leave the label empty for none)</label>
              <button
                type="button"
                onClick={() => {
                  const r = RELEASES[0];
                  setTitle(`What's new in Docket ${r.version}`);
                  setBody(r.items.slice(0, 4).map((x) => `• ${x}`).join("\n"));
                  setCtaLabel("See what's new");
                  setCtaKind("action");
                  setCtaAction("docket:updates");
                }}
                className="rounded-full bg-overlay-hover px-3 py-1 text-[12px] font-semibold text-foreground hover:bg-overlay-hover-strong"
              >
                Use the latest release notes
              </button>
            </div>
            <input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} maxLength={40} placeholder="Button label, e.g. Ask the assistant" className="glass-field h-10 rounded-[12px] px-3 text-[13px] outline-none" />
            <div className="grid grid-cols-[1fr_1.6fr] gap-2">
              <select value={ctaKind} onChange={(e) => setCtaKind(e.target.value as "action" | "page" | "link")} className="glass-field h-10 rounded-[12px] px-3 text-[13px] outline-none">
                <option value="action">Does something in the app</option>
                <option value="page">Opens a page</option>
                <option value="link">Opens a link</option>
              </select>
              {ctaKind === "action" ? (
                <select value={ctaAction} onChange={(e) => setCtaAction(e.target.value)} className="glass-field h-10 rounded-[12px] px-3 text-[13px] outline-none">
                  {CTA_ACTIONS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              ) : ctaKind === "page" ? (
                <select value={ctaPage} onChange={(e) => setCtaPage(e.target.value)} className="glass-field h-10 rounded-[12px] px-3 text-[13px] outline-none">
                  {CTA_PAGES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input value={ctaLink} onChange={(e) => setCtaLink(e.target.value)} placeholder="https://…" className="glass-field h-10 rounded-[12px] px-3 text-[13px] outline-none" />
              )}
            </div>
            <label className="text-[12px] font-semibold text-foreground-muted">Who sees it</label>
            <select value={aud} onChange={(e) => setAud(e.target.value)} className="glass-field h-10 rounded-[12px] px-3 text-[13px] outline-none">
              {AUDIENCES.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
            {aud === "picked" && (
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-[12px] border border-border p-2">
                {users.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => setPicked(picked.includes(u.id) ? picked.filter((x) => x !== u.id) : [...picked, u.id])}
                    className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold", picked.includes(u.id) ? "bg-accent text-accent-foreground" : "bg-overlay-hover text-foreground-muted")}
                  >
                    {u.name}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-foreground-muted">
                Starts
                <input type="datetime-local" value={startsAt} min={local(new Date())} onChange={(e) => setStartsAt(e.target.value)} className="glass-field h-10 rounded-[12px] px-3 text-[13px] font-normal text-foreground outline-none" />
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold text-foreground-muted">
                Ends {kind === "urgent" && <span className="text-danger">(required)</span>}
                <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="glass-field h-10 rounded-[12px] px-3 text-[13px] font-normal text-foreground outline-none" />
              </label>
            </div>
            <label className="flex items-center gap-2 text-[12.5px] text-foreground-muted">
              <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> Also send it as a push notification
            </label>
            <button
              onClick={publish}
              disabled={sending || !title.trim() || (aud === "picked" && !picked.length)}
              className={cn("mt-1 h-11 rounded-full text-[14px] font-semibold disabled:opacity-50", kind === "urgent" ? "bg-danger text-white" : "glass-tint text-accent-foreground")}
            >
              {startsAt && new Date(startsAt) > new Date() ? "Schedule" : kind === "urgent" ? "Publish urgent notice" : "Publish"}
            </button>
          </div>
        </Card>

        <Card title="What students will see">
          <div className="admin-preview relative flex min-h-[360px] flex-col gap-3 overflow-hidden rounded-[18px] p-4">
            {kind === "popup" ? (
              <div className="m-auto w-full max-w-[320px] rounded-[26px] bg-surface p-6 shadow-2xl">
                <PopupCard b={preview} onClose={() => {}} />
              </div>
            ) : (
              <>
                <div className="h-10 rounded-[14px] bg-surface/70" />
                <BannerStrip b={preview} onClose={() => {}} />
                <div className="h-24 rounded-[18px] bg-surface/60" />
                <div className="h-16 rounded-[18px] bg-surface/50" />
              </>
            )}
          </div>
        </Card>
      </div>

      <Card title="Sent and scheduled">
        {list.length === 0 ? (
          <Empty>Nothing yet. Your first broadcast will show up here with how many saw it.</Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {list.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", b.kind === "urgent" ? "bg-danger/12 text-danger" : "bg-accent-soft text-accent")}>
                  {b.kind === "urgent" ? <AlertTriangle className="size-4" /> : b.kind === "banner" ? <LayoutDashboard className="size-4" /> : <Megaphone className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-[13.5px] font-semibold text-foreground">
                    {b.title}
                    <Chip tone={b.status === "live" ? "good" : b.status === "scheduled" ? "accent" : "neutral"}>{b.status}</Chip>
                  </p>
                  <p className="text-[12px] text-foreground-muted">
                    {b.kind} · {b.audience.startsWith("users:") ? `${b.audience.split(",").length} students` : AUDIENCES.find((x) => x.id === b.audience)?.label ?? b.audience} · {timeAgo(b.createdAt)}
                    {b.endsAt ? ` · ends ${new Date(b.endsAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-center text-[11px] text-foreground-muted">
                  <Stat n={b.seen} of={b.reach} label="saw it" />
                  <Stat n={b.clicked} of={b.seen} label="clicked" />
                  <Stat n={b.dismissed} of={b.seen} label="closed" />
                </div>
                <div className="flex gap-1">
                  {(b.status === "live" || b.status === "scheduled") && (
                    <button onClick={() => end(b.id)} className="rounded-full bg-overlay-hover px-3 py-1.5 text-[12px] font-semibold text-foreground hover:bg-overlay-hover-strong">
                      End
                    </button>
                  )}
                  <button onClick={() => confirm("Delete this broadcast and its stats?") && end(b.id, true)} className="rounded-full p-1.5 text-foreground-subtle hover:bg-danger/10 hover:text-danger" aria-label="Delete">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Stat({ n, of, label }: { n: number; of: number; label: string }) {
  return (
    <span className="w-14">
      <span className="block text-[15px] font-bold tabular-nums text-foreground">{n}</span>
      {label}
      {of > 0 && <span className="block text-[10px]">{Math.round((n / of) * 100)}%</span>}
    </span>
  );
}
