"use client";
import { CALM_EASE } from "@/lib/motion";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Check, Copy, Lock, Mail, MessageSquare, Share, Sparkles, Users } from "@/components/icons";
import { Flame, Gem } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { FLAME_SKINS } from "@/lib/rewards/catalog";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { LoadError } from "@/components/load-error";
import { cn } from "@/lib/utils";

type Data = {
  code: string;
  link: string;
  gems: number;
  activeDays: number;
  maxPaid: number;
  paid: number;
  friends: { userId: string; name: string; joinedAt: string; canvas: boolean; days: number; active: boolean; paid: boolean }[];
  milestones: { id: string; name: string; kind: string; at: number }[];
  top: { name: string; n: number }[];
  invitedBy: { name: string; paid: boolean } | null;
};

/** A QR code friends can scan off your phone in class. The encoder loads only
 * when it's opened. */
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
    <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="mt-4 inline-flex flex-col items-center gap-2 rounded-[22px] bg-white p-3 text-neutral-900 shadow-[0_14px_40px_rgba(0,0,0,0.25)]">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
      {src ? <img src={src} alt="QR code for your invite link" className="size-44 rounded-[12px]" /> : <span className="size-44 animate-pulse rounded-[12px] bg-overlay-hover" />}
      <span className="text-[12px] font-semibold">Scan to join Docket</span>
    </motion.div>
  );
}

function Prize({ id, kind, initials, name }: { id: string; kind: string; initials: string; name: string }) {
  if (kind === "icon") return <span className="block size-12"><IconTile id={id} /></span>;
  if (kind === "frame") return <RewardAvatar initials={initials} icon={null} frame={id} className="size-11" />;
  if (kind === "flame") {
    const k = FLAME_SKINS[id];
    return <span style={{ ["--fl-c" as string]: k.c, ["--fl-b" as string]: k.b, ["--fl-a" as string]: k.a, ["--fl-end" as string]: k.end }}><Flame className="h-12 w-9" /></span>;
  }
  if (kind === "effect") return <Sparkles className="size-9 text-accent" />;
  return <span className="rounded-full bg-overlay-hover-strong px-2.5 py-1 text-[12px] font-semibold text-foreground">{name}</span>;
}

const STEPS = (d: Data) => [
  { n: 1, t: "Share your link", s: "With anyone at your school, or anywhere." },
  { n: 2, t: "They join and connect Canvas", s: `Then use Docket on ${d.activeDays} different days.` },
  { n: 3, t: `You both get ${d.gems} gems`, s: "Plus they get the Plus one icon, and you climb the milestones." },
];

/** Invite friends: your link, rewards for both of you, milestones, and how
 * each friend is getting on. */
export function InviteHub({ embedded = false }: { embedded?: boolean }) {
  const Title = embedded ? "h2" : "h1";
  const { data: me } = useMe();
  const { data, error, mutate } = useSWR<Data>("/api/referrals", fetcher, { revalidateOnFocus: false });
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const initials = (me?.user?.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

  if (error && !data) return <div className={embedded ? "" : "px-4 py-6"}><LoadError title="Invite friends" retry={mutate} embedded={embedded} /></div>;
  if (!data) return <div className="mx-auto mt-8 h-80 w-full max-w-5xl animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />;

  const message = `I use Docket to keep track of everything on Canvas. Join with my link and we both get ${data.gems} gems: ${data.link}`;
  const copy = () =>
    void navigator.clipboard.writeText(data.link).then(() => {
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 1600);
    });
  const share = () => {
    if (typeof navigator.share === "function") void navigator.share({ title: "Join me on Docket", text: message, url: data.link }).catch(() => {});
    else copy();
  };
  const active = data.friends.filter((f) => f.active || f.paid).length;
  const next = data.milestones.find((m) => m.at > data.paid);
  const prev = [...data.milestones].reverse().find((m) => m.at <= data.paid)?.at ?? 0;
  const pct = next ? ((data.paid - prev) / (next.at - prev)) * 100 : 100;

  return (
    <div className={embedded ? "w-full" : "mx-auto w-full max-w-5xl px-4 pb-14 pt-6 md:px-8 md:pt-8"}>
      {/* Hero */}
      {/* Glass with an accent wash, like the rest of Rewards; it used to be the
          one solid saturated surface left in the app. */}
      <header className="reward-glass relative overflow-hidden rounded-[var(--radius-xl)] p-6 text-foreground sm:p-9" style={{ backgroundImage: "radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 60%)" }}>
        {/* The prize itself, set large on the right. */}
        <Gem aria-hidden className="pointer-events-none absolute -right-6 top-1/2 hidden size-48 -translate-y-1/2 rotate-12 opacity-90 sm:block" />
        <div className="relative max-w-xl">
          <p className="text-[12px] font-semibold text-accent">Invite friends</p>
          <Title className="mt-1 text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[32px]">Bring a friend. You both get {data.gems} gems.</Title>
          <p className="mt-3 text-[15px] leading-relaxed text-foreground-muted">Every friend who sticks around gets you closer to rewards nobody can buy: Recruiter, Squad, the Ambassador frame, the Wildfire flame and Party mode.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <div className="glass-field flex min-w-0 flex-1 items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5">
              <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{data.link.replace(/^https?:\/\//, "")}</span>
              <button onClick={copy} className="glass-tint flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-accent-foreground transition-transform active:scale-95">
                {copied ? <Check className="size-4" weight="bold" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <button onClick={share} className="glass-control flex h-12 items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-transform active:scale-95">
              <Share className="size-4" /> Share
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-[13px] font-semibold">
            <a href={`sms:&body=${encodeURIComponent(message)}`} className="flex items-center gap-1.5 hover-surface rounded-full bg-overlay-hover px-3 py-1.5 text-foreground"><MessageSquare className="size-3.5" /> Text it</a>
            <a href={`mailto:?subject=${encodeURIComponent("Join me on Docket")}&body=${encodeURIComponent(message)}`} className="flex items-center gap-1.5 hover-surface rounded-full bg-overlay-hover px-3 py-1.5 text-foreground"><Mail className="size-3.5" /> Email it</a>
            <button onClick={() => setQrOpen((v) => !v)} className="flex items-center gap-1.5 hover-surface rounded-full bg-overlay-hover px-3 py-1.5 text-foreground">{qrOpen ? "Hide QR code" : "Show QR code"}</button>
            <span className="rounded-full bg-overlay-hover px-3 py-1.5 text-foreground-muted">Code {data.code}</span>
          </div>
          {qrOpen && <InviteQr link={data.link} />}
        </div>
      </header>

      {data.invitedBy && (
        <p className="glass mt-4 rounded-[18px] px-4 py-3 text-[14px] text-foreground">
          You joined with <b>{data.invitedBy.name}</b>&apos;s invite.{" "}
          {data.invitedBy.paid ? "You both got your gems." : `Connect Canvas and use Docket on ${data.activeDays} days, and you both get ${data.gems} gems.`}
        </p>
      )}

      {/* Stats */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          [data.friends.length, "invited"],
          [active, "all in"],
          [Math.min(data.paid, data.maxPaid) * data.gems, "gems earned"],
        ].map(([n, l]) => (
          <div key={l as string} className="glass rounded-[20px] px-4 py-4 text-center">
            <p className="text-[30px] font-semibold leading-none tabular-nums text-foreground">{n}</p>
            <p className="mt-1.5 text-[12px] font-semibold text-foreground-muted">{l}</p>
          </div>
        ))}
      </div>

      {/* Milestones */}
      <section className="glass mt-4 rounded-[var(--radius-xl)] p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[18px] font-semibold tracking-tight text-foreground">Milestones</h2>
          <p className="text-[13px] text-foreground-muted">{next ? `${next.at - data.paid} more to ${next.name}` : "You unlocked them all"}</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-overlay-hover-strong">
          <motion.div className="h-full rounded-full" style={{ background: "linear-gradient(90deg, #7c3aed, #db2777, #f59e0b)" }} initial={{ width: 0 }} animate={{ width: `${Math.max(4, pct)}%` }} transition={{ duration: 0.9, ease: CALM_EASE }} />
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {data.milestones.map((m, i) => {
            const got = data.paid >= m.at;
            return (
              <motion.li key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className={cn("relative flex flex-col items-center gap-2 rounded-[18px] p-3 text-center", got ? "bg-gradient-to-b from-violet-500/15 to-transparent ring-1 ring-violet-500/40" : "bg-overlay-hover")}>
                <span className="absolute left-2 top-2 rounded-full bg-surface px-1.5 text-[11px] font-semibold tabular-nums text-foreground-muted">{m.at}</span>
                <span className={cn("grid h-14 place-items-center", !got && "opacity-60 grayscale")}>
                  <Prize id={m.id} kind={m.kind} initials={initials} name={m.name} />
                </span>
                <span className="text-[13px] font-semibold leading-tight text-foreground">{m.name}</span>
                <span className={cn("flex items-center gap-1 text-[11px] font-semibold", got ? "text-accent" : "text-foreground-subtle")}>
                  {got ? <Check className="size-3" weight="bold" /> : <Lock className="size-3" />} {got ? "Yours" : `${m.at} friend${m.at === 1 ? "" : "s"}`}
                </span>
              </motion.li>
            );
          })}
        </ul>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Friends */}
        <section className="glass rounded-[var(--radius-xl)] p-5">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold tracking-tight text-foreground">
            <Users className="size-4 text-foreground-subtle" /> Your friends
          </h2>
          {data.friends.length === 0 ? (
            <p className="mt-3 text-[14px] text-foreground-muted">Nobody yet. Share your link and they&apos;ll show up here.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {data.friends.map((f) => {
                const steps = [
                  { label: "Joined", done: true },
                  { label: "Canvas", done: f.canvas },
                  { label: `${Math.min(f.days, data.activeDays)}/${data.activeDays} days`, done: f.days >= data.activeDays },
                  { label: `+${data.gems}`, done: f.paid },
                ];
                return (
                  <li key={f.userId} className="flex flex-wrap items-center gap-3 rounded-[16px] bg-overlay-hover px-3 py-2.5">
                    <span className="flex size-9 items-center justify-center rounded-full bg-accent-soft text-accent text-[13px] font-semibold">{f.name.slice(0, 1)}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-foreground">{f.name}</span>
                    <span className="flex gap-1">
                      {steps.map((s) => (
                        <span key={s.label} className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", s.done ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-surface text-foreground-subtle")}>
                          {s.label}
                        </span>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
          {/* How it works */}
          <section className="glass rounded-[var(--radius-xl)] p-5">
            <h2 className="text-[16px] font-semibold tracking-tight text-foreground">How it works</h2>
            <ol className="mt-3 flex flex-col gap-3">
              {STEPS(data).map((s) => (
                <li key={s.n} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent">{s.n}</span>
                  <span>
                    <span className="block text-[14px] font-semibold text-foreground">{s.t}</span>
                    <span className="block text-[13px] text-foreground-muted">{s.s}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* Top inviters */}
          <section className="glass rounded-[var(--radius-xl)] p-5">
            <h2 className="text-[16px] font-semibold tracking-tight text-foreground">Top inviters</h2>
            {data.top.length === 0 ? (
              <p className="mt-2 text-[14px] text-foreground-muted">The board is empty. Be first.</p>
            ) : (
              <ol className="mt-2 flex flex-col">
                {data.top.map((t, i) => (
                  <li key={t.name + i} className="flex items-center gap-3 py-1.5 text-[14px]">
                    <span className={cn("w-5 text-center font-semibold tabular-nums", i < 3 ? "text-amber-700 dark:text-amber-300" : "text-foreground-subtle")}>{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{t.name}</span>
                    <span className="font-semibold tabular-nums text-foreground">{t.n}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <p className="glass-note mt-4 rounded-[14px] px-4 py-3 text-[12px] leading-relaxed text-foreground-muted">
        A friend counts once they&apos;re new to Docket, connect their own Canvas, and use Docket on {data.activeDays} different days. Your own accounts and workspaces don&apos;t count. Gems are paid for up to {data.maxPaid} friends. Gems only change what you can buy, never your level or league rank.
      </p>
    </div>
  );
}
