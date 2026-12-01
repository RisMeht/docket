"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/marketing-analytics";
import useSWR from "swr";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Check, Clock, Copy, Crown, Gift, Lock, Mail, Megaphone, MessageSquare, Send, Share, Users, Zap } from "@/components/icons";
import { Flame, Gem } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { FLAME_SKINS, itemById } from "@/lib/rewards/catalog";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { LoadError } from "@/components/load-error";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { cn } from "@/lib/utils";
import { AMBASSADOR_AT, nextStep, type InviteCampaign, type LadderStep } from "@/lib/referral-tiers";

type Row = { name: string; n: number; you: boolean };
type Data = {
  code: string;
  link: string;
  gems: number;
  multiplier: number;
  campaign: InviteCampaign | null;
  activeDays: number;
  maxPaid: number;
  nudgeDays: number;
  paid: number;
  role: { name: string; at: number } | null;
  ladder: LadderStep[];
  friends: { userId: string; name: string; joinedAt: string; canvas: boolean; days: number; active: boolean; paid: boolean; nudgedAt: string | null; canNudge: boolean }[];
  month: { key: string; board: Row[]; rank: number | null; mine: number; prizes: number[] };
  allTime: Row[];
  lastMonth: { month: string; winners: { name: string; n: number; gems: number }[] } | null;
  earned: number;
  invitedBy: { name: string; paid: boolean; gems: number } | null;
  canClaim?: boolean;
};

const EASE = [0.32, 0.72, 0, 1] as const;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The look of each Ambassador role: rose for Ambassador, gold for Legend,
 * a rose-gold shimmer for the Hall of Fame. */
const ROLE_LOOK: Record<string, string> = {
  Ambassador: "linear-gradient(135deg, #fda4af, #e11d48)",
  Legend: "linear-gradient(135deg, #fde68a, #d97706)",
  "Hall of Fame": "linear-gradient(135deg, #fde68a, #f472b6 55%, #be185d)",
};

export function RoleBadge({ role, size = 40 }: { role: string; size?: number }) {
  return (
    <span className="relative inline-grid shrink-0 place-items-center rounded-[30%] text-white shadow-[0_6px_16px_-6px_rgba(225,29,72,0.6)]" style={{ width: size, height: size, background: ROLE_LOOK[role] ?? ROLE_LOOK.Ambassador }} aria-label={role} role="img">
      {role === "Ambassador" ? <Megaphone style={{ width: size * 0.45, height: size * 0.45 }} weight="bold" /> : <Crown style={{ width: size * 0.45, height: size * 0.45 }} weight="bold" />}
    </span>
  );
}

function InviteQr({ link }: { link: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void import("qrcode").then((q) => q.toDataURL(link, { margin: 1, width: 360, color: { dark: "#111111", light: "#ffffff" } })).then((u) => live && setSrc(u));
    return () => {
      live = false;
    };
  }, [link]);
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: EASE }} className="inline-flex flex-col items-center gap-2 rounded-[22px] bg-white p-3 text-neutral-900 shadow-[0_14px_40px_rgba(0,0,0,0.25)]">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
      {src ? <img src={src} alt="QR code for your invite link" className="size-44 rounded-[12px]" /> : <span className="size-44 animate-pulse rounded-[12px] bg-neutral-100" />}
      <span className="text-[12px] font-semibold">Scan to join Docket</span>
    </motion.div>
  );
}

function Prize({ id, initials }: { id: string; initials: string }) {
  const item = itemById(id);
  if (!item) return null;
  if (item.kind === "icon") return <span className="block size-10"><IconTile id={id} /></span>;
  if (item.kind === "frame") return <RewardAvatar initials={initials} icon={null} frame={id} className="size-10" />;
  if (item.kind === "flame") {
    const k = FLAME_SKINS[id];
    return <span style={{ ["--fl-c" as string]: k.c, ["--fl-b" as string]: k.b, ["--fl-a" as string]: k.a, ["--fl-end" as string]: k.end }}><Flame className="h-10 w-8" /></span>;
  }
  if (item.kind === "effect") return <span className="grid size-10 place-items-center rounded-full bg-overlay-hover-strong"><Zap className="size-5 text-accent" weight="bold" /></span>;
  return <span className="max-w-full rounded-full bg-overlay-hover-strong px-2.5 py-1 text-center text-[12px] font-semibold leading-tight text-foreground">{item.name}</span>;
}

/* ---------------------------------------------------------------- Board */

export function InviteBoard({ rows, prizes, empty }: { rows: Row[]; prizes?: number[]; empty: string }) {
  if (!rows.length) return <p className="rounded-[16px] bg-overlay-hover px-4 py-6 text-center text-[14px] text-foreground-muted">{empty}</p>;
  const medal = ["#f59e0b", "#94a3b8", "#c2763b"];
  return (
    <ol className="flex flex-col gap-1.5">
      {rows.map((r, i) => (
        <motion.li
          key={`${r.name}-${i}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE, delay: Math.min(i, 8) * 0.03 }}
          className={cn("flex items-center gap-3 rounded-[14px] px-3 py-2.5", r.you ? "bg-accent-soft ring-1 ring-accent/30" : "bg-overlay-hover")}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold tabular-nums" style={i < 3 ? { background: medal[i], color: "white" } : undefined}>
            {i + 1}
          </span>
          <span className={cn("min-w-0 flex-1 truncate text-[14px] font-semibold", r.you ? "text-accent" : "text-foreground")}>
            {r.name}
            {r.you && <span className="ml-1.5 text-[12px] font-medium text-foreground-muted">(you)</span>}
          </span>
          {prizes?.[i] ? (
            <span className="flex items-center gap-1 text-[12px] font-semibold tabular-nums text-foreground-muted">
              <Gem className="size-3.5" /> {prizes[i]}
            </span>
          ) : null}
          <span className="w-16 text-right text-[13px] font-semibold tabular-nums text-foreground">{plural(r.n, "friend")}</span>
        </motion.li>
      ))}
    </ol>
  );
}

/* -------------------------------------------------------------- Ladder */

function Ladder({ data, initials }: { data: Data; initials: string }) {
  const top = data.ladder[data.ladder.length - 1].at;
  const pct = Math.min(1, data.paid / top);
  const next = nextStep(data.paid);
  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">The Ambassador ladder</h2>
          <p className="text-[14px] text-foreground-muted">
            {!next ? "You've climbed the whole ladder. Hall of Fame, for good." : data.paid === 0 ? "Your first friend gets you the Recruiter title. Every step pays more." : `${plural(next.at - data.paid, "more friend")} to ${next.name}${next.role ? `, and the ${next.role} role` : ""}.`}
          </p>
        </div>
        <span className="text-[13px] font-semibold tabular-nums text-foreground-muted">{data.paid} all in</span>
      </div>

      <ol className="relative mt-6 grid gap-3 md:grid-cols-6">
        {/* The track: a line behind the steps that fills up to where you are. */}
        <span aria-hidden className="absolute left-[8.33%] right-[8.33%] top-[20px] hidden h-1 rounded-full bg-overlay-hover-strong md:block" />
        <motion.span aria-hidden className="absolute left-[8.33%] right-[8.33%] top-[20px] hidden h-1 origin-left rounded-full bg-accent md:block" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, positionOf(data.paid, data.ladder)) }} transition={{ duration: 0.9, ease: EASE }} />
        {data.ladder.map((s) => {
          const got = data.paid >= s.at;
          const isNext = next?.at === s.at;
          return (
            <li key={s.at} className="flex items-center gap-3 md:flex-col md:items-stretch md:gap-2">
              <span className={cn("relative z-[1] grid size-11 shrink-0 place-items-center self-center rounded-full text-[15px] font-semibold tabular-nums ring-4 ring-[var(--surface)] transition-colors", got ? "bg-accent text-accent-foreground" : isNext ? "bg-surface text-foreground ring-accent/40" : "bg-overlay-hover-strong text-foreground-muted")}>
                {got ? <Check className="size-5" weight="bold" /> : s.at}
              </span>
              <div className={cn("min-w-0 flex-1 rounded-[16px] p-3 md:text-center", got ? "bg-accent-soft" : isNext ? "bg-overlay-hover ring-1 ring-accent/30" : "bg-overlay-hover")}>
                <p className="flex items-center gap-1.5 text-[14px] font-semibold text-foreground md:justify-center">
                  {s.role && <RoleBadge role={s.role} size={18} />}
                  {s.name}
                </p>
                <p className="text-[12px] text-foreground-muted">{plural(s.at, "friend")}</p>
                <div className="mt-2 flex min-h-10 flex-wrap items-center gap-1.5 md:justify-center">
                  {s.items.slice(0, 2).map((id) => (
                    <Prize key={id} id={id} initials={initials} />
                  ))}
                </div>
                {(s.gems > 0 || s.freezes > 0) && (
                  <p className="mt-2 flex items-center gap-1 text-[12px] font-semibold text-foreground md:justify-center">
                    {s.gems > 0 && (
                      <>
                        <Gem className="size-3.5" /> +{s.gems.toLocaleString()}
                      </>
                    )}
                    {s.freezes > 0 && <span className="text-foreground-muted">· {plural(s.freezes, "freeze")}</span>}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {pct > 0 && <span className="sr-only">{Math.round(pct * 100)}% of the way up the ladder</span>}
    </section>
  );
}

/** Where on the evenly spaced track a count sits (0 to 1). */
function positionOf(paid: number, ladder: LadderStep[]) {
  if (paid <= ladder[0].at) return 0;
  for (let i = 1; i < ladder.length; i++) {
    const a = ladder[i - 1].at;
    const b = ladder[i].at;
    if (paid <= b) return (i - 1 + (paid - a) / (b - a)) / (ladder.length - 1);
  }
  return 1;
}

/* ------------------------------------------------------------- Friends */

function FriendRow({ f, activeDays, onNudge, busy }: { f: Data["friends"][number]; activeDays: number; onNudge: () => void; busy: boolean }) {
  const steps = [
    { label: "Joined", done: true },
    { label: "Canvas", done: f.canvas },
    { label: `${Math.min(f.days, activeDays)}/${activeDays} days`, done: f.days >= activeDays },
  ];
  const canNudge = f.canNudge;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-[13px] font-semibold text-foreground-muted">{f.name.slice(0, 1)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-foreground">{f.name}</p>
        <div className="mt-1 flex items-center gap-1">
          {steps.map((s, i) => (
            <span key={i} className={cn("flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", s.done ? "bg-success-soft text-success" : "bg-surface text-foreground-muted")}>
              {s.done && <Check className="size-3" weight="bold" />}
              {s.label}
            </span>
          ))}
        </div>
      </div>
      {f.paid ? (
        <span className="flex items-center gap-1 rounded-full bg-success-soft px-3 py-1.5 text-[12px] font-semibold text-success">
          <Gem className="size-3.5" /> All in
        </span>
      ) : (
        <button disabled={!canNudge || busy} onClick={onNudge} className="h-8 rounded-full bg-foreground px-3 text-[12px] font-semibold text-background transition-[opacity,scale] hover:opacity-90 active:scale-[0.97] disabled:bg-surface disabled:text-foreground-muted">
          {canNudge ? "Nudge" : "Nudged"}
        </button>
      )}
    </li>
  );
}

/* ---------------------------------------------------------------- Page */

export function InviteHub({ embedded = false }: { embedded?: boolean }) {
  const { data: me } = useMe();
  const { data, error, mutate } = useSWR<Data>("/api/referrals", fetcher, { revalidateOnFocus: false });
  const [copied, setCopied] = useState<"link" | "msg" | null>(null);
  const [qr, setQr] = useState(false);
  const [board, setBoard] = useState<"month" | "all">("month");
  const [busy, setBusy] = useState<string | null>(null);

  const wrap = embedded ? "w-full" : "mx-auto w-full max-w-5xl px-4 pb-14 pt-6 md:px-8 md:pt-8";
  if (error && !data) return <div className={wrap}><LoadError title="Invite friends" retry={mutate} embedded={embedded} /></div>;
  if (!data) return <div className={wrap}><div className="h-80 animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" /></div>;

  const initials = (me?.user?.name ?? "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const per = data.gems * data.multiplier;
  const message = `I use Docket to keep track of everything on Canvas. Join with my link and we both get ${per} gems: ${data.link}`;
  const pending = data.friends.filter((f) => !f.paid).length;

  function copy(what: "link" | "msg") {
    track("referral_share_clicked", { method: what === "link" ? "copy_link" : "copy_message" });
    void navigator.clipboard.writeText(what === "link" ? data!.link : message).then(() => {
      setCopied(what);
      toast.success(what === "link" ? "Link copied" : "Message copied");
      setTimeout(() => setCopied(null), 1800);
    });
  }
  function share() {
    track("referral_share_clicked", { method: "share_sheet" });
    if (typeof navigator.share === "function") void navigator.share({ title: "Join me on Docket", text: message, url: data!.link }).catch(() => {});
    else copy("msg");
  }
  async function nudge(id: string, name: string) {
    setBusy(id);
    try {
      const res = await fetch("/api/referrals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "nudge", friendId: id }) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error);
      toast.success(`Nudged ${name}`);
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={wrap}>
      {data.invitedBy && (
        <p className="mb-4 flex items-center gap-2 rounded-[16px] bg-accent-soft px-4 py-3 text-[14px] text-foreground">
          <Gift className="size-4 shrink-0 text-accent" />
          {data.invitedBy.paid ? `${data.invitedBy.name} invited you, and you both got your gems.` : `${data.invitedBy.name} invited you. Connect Canvas and use Docket on ${data.activeDays} days and you both get ${data.invitedBy.gems} gems.`}
        </p>
      )}

      {data.canClaim && <ClaimCode onDone={() => mutate()} />}

      {data.campaign && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[18px] px-4 py-3 text-white" style={{ background: "linear-gradient(120deg, #e11d48, #f59e0b)" }}>
          <Zap className="size-4 shrink-0" weight="bold" />
          <span className="text-[15px] font-bold">{data.multiplier}x gems on every invite</span>
          <span className="flex items-center gap-1 text-[13px] text-white/85">
            <Clock className="size-3.5" /> until {DateTime.fromISO(data.campaign.endsAt).toFormat("ccc h:mm a")}
          </span>
        </div>
      )}

      {/* Hero: your invite as a ticket */}
      <section className="reward-glass reward-hero relative overflow-hidden rounded-[30px]" style={{ ["--hero" as string]: "var(--accent)" }}>
        <div className="relative grid lg:grid-cols-[minmax(0,1.4fr)_auto]">
          <div className="p-6 sm:p-8">
            <p className="text-[13px] font-semibold text-foreground-muted">Your invite</p>
            <h1 className="mt-2 text-[34px] font-bold leading-[1.02] tracking-[-0.04em] sm:text-[44px]">Bring a friend.<br />You both get {per} gems.</h1>
            <p className="mt-3 max-w-[46ch] text-[15px] leading-snug text-foreground-muted">Every friend who goes all in pays you both, moves you up the Ambassador ladder, and counts toward this month&apos;s prizes.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="rounded-[16px] bg-overlay-hover px-4 py-2 font-mono text-[28px] font-bold tracking-[0.18em] ring-1 ring-border">{data.code}</span>
              <button onClick={() => copy("link")} className="flex h-12 items-center gap-2 rounded-full glass-tint px-5 text-[15px] font-semibold text-accent-foreground transition-transform active:scale-[0.98]">
                {copied === "link" ? <Check className="size-4" weight="bold" /> : <Copy className="size-4" />} {copied === "link" ? "Copied" : "Copy link"}
              </button>
              <button onClick={share} className="flex h-12 items-center gap-2 rounded-full bg-overlay-hover px-5 text-[15px] font-bold text-foreground ring-1 ring-border hover:bg-overlay-hover-strong">
                <Share className="size-4" /> Share
              </button>
            </div>
            <p className="mt-3 truncate font-mono text-[13px] text-foreground-muted">{data.link.replace(/^https?:\/\//, "")}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-[13px] font-semibold">
              <a href={`sms:&body=${encodeURIComponent(message)}`} className="flex items-center gap-1.5 rounded-full bg-overlay-hover px-3.5 py-2 hover:bg-overlay-hover-strong"><MessageSquare className="size-3.5" /> Text</a>
              <a href={`mailto:?subject=${encodeURIComponent("Join me on Docket")}&body=${encodeURIComponent(message)}`} className="flex items-center gap-1.5 rounded-full bg-overlay-hover px-3.5 py-2 hover:bg-overlay-hover-strong"><Mail className="size-3.5" /> Email</a>
              <button onClick={() => copy("msg")} className="flex items-center gap-1.5 rounded-full bg-overlay-hover px-3.5 py-2 hover:bg-overlay-hover-strong">{copied === "msg" ? <Check className="size-3.5" weight="bold" /> : <Copy className="size-3.5" />} Copy a message</button>
              <button onClick={() => setQr((v) => !v)} className="flex items-center gap-1.5 rounded-full bg-overlay-hover px-3.5 py-2 hover:bg-overlay-hover-strong lg:hidden">{qr ? "Hide QR code" : "QR code"}</button>
            </div>
            {qr && <div className="mt-4 lg:hidden"><InviteQr link={data.link} /></div>}
          </div>
          <div className="hidden flex-col items-center justify-center gap-3 border-l border-dashed border-border p-6 lg:flex">
            <InviteQr link={data.link} />
            <p className="max-w-[180px] text-center text-[12px] text-foreground-muted">Show this in class. They scan, sign up, and they&apos;re yours.</p>
          </div>
        </div>
      </section>

      {/* How it works, and where you stand */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="glass rounded-[var(--radius-xl)] p-5">
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">How it works</h2>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { n: 1, t: "They join with your link", d: "Brand new accounts only. Your code works too if they sign up somewhere else." },
              { n: 2, t: "They connect Canvas", d: "So Docket can actually help them." },
              { n: 3, t: `They use it ${data.activeDays} days`, d: `Then you both get ${per} gems, and they get the Plus one icon.` },
            ].map((x) => (
              <li key={x.n} className="rounded-[18px] bg-overlay-hover p-4">
                <span className="grid size-8 place-items-center rounded-full bg-accent text-[14px] font-bold text-accent-foreground">{x.n}</span>
                <p className="mt-3 text-[14px] font-semibold text-foreground">{x.t}</p>
                <p className="mt-1 text-[12px] leading-snug text-foreground-muted">{x.d}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="glass flex flex-col gap-3 rounded-[var(--radius-xl)] p-5">
          <div className="flex items-center gap-3">
            {data.role ? <RoleBadge role={data.role.name} size={48} /> : <span className="grid size-12 place-items-center rounded-[30%] bg-overlay-hover text-foreground-muted"><Users className="size-6" /></span>}
            <div className="min-w-0">
              <p className="text-[16px] font-semibold text-foreground">{data.role ? `Docket ${data.role.name}` : "Not an Ambassador yet"}</p>
              <p className="text-[13px] leading-snug text-foreground-muted">{data.role ? "Thank you for growing Docket." : `${plural(Math.max(0, AMBASSADOR_AT - data.paid), "more friend")} to become one. 5 puts you on the Guide shortlist.`}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { n: data.paid, l: "All in" },
              { n: data.earned, l: "Gems earned", gem: true },
              { n: data.month.rank ? `#${data.month.rank}` : "-", l: "This month" },
            ].map((x) => (
              <div key={x.l} className="rounded-[16px] bg-overlay-hover px-2 py-3">
                <p className="flex items-center justify-center gap-1 text-[22px] font-bold tabular-nums text-foreground">
                  {x.gem && <Gem className="size-4" />}
                  {typeof x.n === "number" ? x.n.toLocaleString() : x.n}
                </p>
                <p className="text-[12px] text-foreground-muted">{x.l}</p>
              </div>
            ))}
          </div>
          <p className="flex items-center gap-1.5 text-[13px] text-foreground-muted"><Crown className="size-4 text-amber-500" weight="bold" /> Top 3 inviters this month win {data.month.prizes.join(", ")} gems.</p>
        </section>
      </div>

      <div className="mt-4">
        <Ladder data={data} initials={initials} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="glass rounded-[var(--radius-xl)] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">Your friends</h2>
              <p className="text-[13px] text-foreground-muted">{data.friends.length ? `${data.friends.length - pending} all in, ${pending} on the way` : "Nobody yet. Your first friend is the hardest one."}</p>
            </div>
          </div>
          {data.friends.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-[16px] bg-overlay-hover px-4 py-8 text-center">
              <Send className="size-6 text-accent" />
              <p className="max-w-[34ch] text-[14px] text-foreground-muted">Send your link to the group chat for one class. That&apos;s usually all it takes.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {data.friends.map((f) => (
                <FriendRow key={f.userId} f={f} activeDays={data.activeDays} busy={busy === f.userId} onNudge={() => void nudge(f.userId, f.name)} />
              ))}
            </ul>
          )}
          <p className="mt-3 flex items-start gap-2 rounded-[14px] bg-overlay-hover px-3 py-2.5 text-[13px] leading-snug text-foreground">
            <Gift className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>Want to welcome someone? Open any piece in the Shop and tap <b>Send as a gift</b>. It lands in their collection right away.</span>
          </p>
          <p className="mt-3 text-[12px] leading-snug text-foreground-muted">
            A friend is all in once they connect Canvas and use Docket on {data.activeDays} different days. Brand new accounts only, never your own. Rewards stop after {data.maxPaid} friends.
          </p>
        </section>

        <section className="glass rounded-[var(--radius-xl)] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">Top inviters</h2>
              <p className="text-[13px] text-foreground-muted">{board === "month" ? `${DateTime.fromISO(`${data.month.key}-01`).toFormat("LLLL")}: top 3 win gems` : "All time"}</p>
            </div>
            <SlidingSegment size="sm" value={board} onChange={setBoard} options={[{ value: "month", label: "This month" }, { value: "all", label: "All time" }]} />
          </div>
          <InviteBoard rows={board === "month" ? data.month.board : data.allTime} prizes={board === "month" ? data.month.prizes : undefined} empty={board === "month" ? "Nobody's on the board this month yet. One friend puts you at the top." : "No inviters yet."} />
          {data.lastMonth && data.lastMonth.winners.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px] text-foreground-muted">
              <Crown className="size-4 text-amber-500" weight="bold" />
              {DateTime.fromISO(`${data.lastMonth.month}-01`).toFormat("LLLL")} winners: {data.lastMonth.winners.map((w) => w.name).join(", ")}. Thank you!
            </p>
          )}
          {data.month.rank === null && data.month.board.length > 0 && (
            <p className="mt-3 flex items-center gap-2 text-[13px] text-foreground-muted">
              <Lock className="size-3.5" /> One friend this month gets you on the board.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

/** For a new account that came in without the invite link (opened it in
 * another app, signed up on a laptop): type or paste the friend's code. */
function ClaimCode({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  async function claim(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/referrals/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; problem?: string; error?: string };
      if (!res.ok || !out.ok) throw new Error(out.problem ?? out.error ?? "That didn't work");
      toast.success("You're linked to your friend. Connect Canvas and use Docket for 3 days, and you both get your gems.", { duration: 8000 });
      setCode("");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "That didn't work");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={claim} className="glass mb-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] px-4 py-3">
      <Gift className="size-5 shrink-0 text-accent" />
      <span className="min-w-0 flex-1 text-[14px] text-foreground">
        <span className="block font-semibold">Did a friend invite you?</span>
        <span className="block text-[13px] text-foreground-muted">Paste their link or code so you both get the gems.</span>
      </span>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="K7QM2P"
        aria-label="Friend's invite code or link"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        className="glass-control h-10 w-full min-w-0 rounded-full px-4 text-[16px] text-foreground placeholder:text-foreground-muted sm:w-44 sm:text-[14px]"
      />
      <button type="submit" disabled={busy || !code.trim()} className="glass-tint h-10 rounded-full px-5 text-[14px] font-semibold text-accent-foreground disabled:opacity-50">
        {busy ? "Linking" : "Link"}
      </button>
    </form>
  );
}
