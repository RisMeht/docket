"use client";

import { useEffect, useRef, useState } from "react";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Check, Crown, Lock, Sparkles } from "@/components/icons";
import { Crystal, Gem } from "@/components/rewards/art";
import { ArtFit, fillsStage, rarityClass } from "@/components/rewards/item-art";
import { Pet } from "@/components/rewards/pet";
import { useMe } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { CALM_EASE } from "@/lib/motion";
import { itemById } from "@/lib/rewards/catalog";
import { SEASON, passState, premiumGems, seasonLive, type PassReward } from "@/lib/rewards/pass";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;

/**
 * The Docket Pass: one season, thirty tiers, a free lane and a premium
 * lane. Every XP you earn this season moves you along it.
 */
export function PassTab({ r, initials }: { r: R; initials: string }) {
  const { data: me } = useMe();
  const tier = me?.user?.isGuide ? (me.user.guideTier ?? "guide") : null;
  const p = r.progress!;
  const st = passState(p.events, tier);
  const mine = r.prefs.pass?.season === SEASON.id ? r.prefs.pass : { season: SEASON.id, premium: false, free: [] as number[], paid: [] as number[] };
  const [busy, setBusy] = useState<string | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const live = seasonLive(p.today);
  const daysLeft = Math.max(0, Math.ceil(DateTime.fromISO(SEASON.ends).diff(DateTime.fromISO(p.today), "days").days));
  const claimable = SEASON.tiers.flatMap((t) => [
    ...(t.free && t.n <= st.tier && !mine.free.includes(t.n) ? [{ n: t.n, lane: "free" as const }] : []),
    ...(mine.premium && t.n <= st.tier && !mine.paid.includes(t.n) ? [{ n: t.n, lane: "paid" as const }] : []),
  ]);

  // Open on the tier you're at.
  useEffect(() => {
    const el = track.current?.querySelector<HTMLElement>(`[data-tier="${Math.max(1, st.tier)}"]`);
    if (el && track.current) track.current.scrollLeft = el.offsetLeft - track.current.clientWidth / 2 + el.offsetWidth / 2;
  }, [st.tier]);

  async function claim(n: number, lane: "free" | "paid") {
    setBusy(`${lane}-${n}`);
    try {
      await r.claimPass(n, lane);
    } finally {
      setBusy(null);
    }
  }
  async function claimAll() {
    setBusy("all");
    try {
      for (const c of claimable) await r.claimPass(c.n, c.lane);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Hero */}
      <section className="reward-glass reward-hero relative overflow-hidden rounded-[30px] p-5 sm:p-7" style={{ ["--hero" as string]: "#38bdf8" }}>
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-overlay-hover px-3 py-1 text-[12px] font-semibold text-foreground-muted">
              <Sparkles className="size-3.5" weight="bold" /> Docket Pass · {live ? `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left` : "Season over"}
            </p>
            <h2 className="mt-3 text-[34px] font-bold leading-none tracking-[-0.035em] text-foreground sm:text-[44px]">{SEASON.name}</h2>
            <p className="mt-2 max-w-[44ch] text-[15px] leading-snug text-foreground-muted">Every XP you earn this season moves you up. Thirty tiers, a free lane for everyone, and a premium lane with pieces you can&apos;t get anywhere else.</p>
            <div className="mt-5 flex items-end gap-4">
              <div>
                <p className="text-[12px] font-semibold text-foreground-muted">Tier</p>
                <p className="text-[48px] font-bold leading-none tabular-nums tracking-[-0.04em] text-foreground">{st.tier}<span className="text-[20px] text-foreground-muted">/{SEASON.tiers.length}</span></p>
              </div>
              <div className="min-w-0 flex-1 pb-1.5">
                <div className="h-2.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                  <motion.span className="origin-left block h-full rounded-full bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, st.into) }} transition={{ duration: 0.7, ease: CALM_EASE }} />
                </div>
                <p className="mt-1.5 text-[13px] text-foreground-muted">{st.tier >= SEASON.tiers.length ? "You've finished the pass." : <><b className="tabular-nums text-foreground">{st.toNext}</b> XP to tier {st.tier + 1} · {st.xp.toLocaleString()} XP this season</>}</p>
              </div>
            </div>
            {st.head > 0 && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent"><Crown className="size-3.5" weight="bold" /> Guide head start: {st.head} free tier{st.head === 1 ? "" : "s"}</p>}
          </div>

          <div className="rounded-[24px] bg-overlay-hover p-4">
            <div className="flex items-center gap-4">
              <Pet id="pet-frostfox" stage="grown" mood="happy" className="size-24 shrink-0" />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Premium lane</p>
                <p className="text-[18px] font-bold leading-tight text-foreground">Frost fox, Aurora name, Solstice banner and more</p>
                <p className="mt-1 text-[13px] text-foreground-muted">Pays back {premiumGems().toLocaleString()} gems if you finish it.</p>
              </div>
            </div>
            {mine.premium ? (
              <p className="mt-4 flex items-center justify-center gap-1.5 rounded-full bg-success-soft py-2.5 text-[14px] font-semibold text-success"><Check className="size-4" weight="bold" /> Premium unlocked</p>
            ) : (
              <button
                type="button"
                disabled={!live || busy !== null || r.balance < SEASON.price}
                onClick={async () => {
                  setBusy("buy");
                  try {
                    await r.buyPass();
                  } finally {
                    setBusy(null);
                  }
                }}
                className={cn("mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-semibold disabled:opacity-60", r.balance >= SEASON.price ? "glass-tint text-accent-foreground" : "bg-overlay-hover-strong text-foreground-muted")}
              >
                {r.balance >= SEASON.price ? "Unlock premium" : `${(SEASON.price - r.balance).toLocaleString()} more gems`}
                <span className="flex items-center gap-1 tabular-nums"><Gem className="size-4" />{SEASON.price.toLocaleString()}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* The track */}
      <section className="reward-glass overflow-hidden rounded-[26px] p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">The track</h2>
            <p className="text-[13px] text-foreground-muted">Top row is free. Bottom row is premium. Claim anything you&apos;ve reached.</p>
          </div>
          {claimable.length > 0 && (
            <button type="button" disabled={busy !== null} onClick={() => void claimAll()} className="glass-tint h-10 rounded-full px-5 text-[14px] font-semibold text-accent-foreground disabled:opacity-60">
              Claim all {claimable.length}
            </button>
          )}
        </div>
        <div ref={track} className="-mx-3 overflow-x-auto overscroll-x-contain px-3 pb-2 [scrollbar-width:thin] sm:-mx-4 sm:px-4">
          <ol className="flex gap-2">
            {SEASON.tiers.map((t) => {
              const reached = t.n <= st.tier;
              const current = t.n === st.tier + 1;
              return (
                <li key={t.n} data-tier={t.n} className="flex w-[108px] shrink-0 flex-col gap-2">
                  <span className={cn("grid h-8 place-items-center rounded-full text-[13px] font-bold tabular-nums", reached ? "bg-accent text-accent-foreground" : current ? "bg-accent-soft text-accent ring-1 ring-accent/40" : "bg-overlay-hover text-foreground-muted")}>
                    {reached ? <Check className="size-4" weight="bold" /> : t.n}
                  </span>
                  <Cell reward={t.free} reached={reached} claimed={mine.free.includes(t.n)} locked={false} busy={busy === `free-${t.n}`} onClaim={() => void claim(t.n, "free")} initials={initials} />
                  <Cell reward={t.paid} reached={reached} claimed={mine.paid.includes(t.n)} locked={!mine.premium} premium busy={busy === `paid-${t.n}`} onClaim={() => void claim(t.n, "paid")} initials={initials} />
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <p className="glass-note text-[13px] text-foreground-muted">
        Every XP you earn from {DateTime.fromISO(SEASON.starts).toFormat("LLL d")} to {DateTime.fromISO(SEASON.ends).minus({ days: 1 }).toFormat("LLL d")} counts, {SEASON.xpPerTier} per tier. Awards and the welcome gift don&apos;t. Pass pieces never come back after the season.
      </p>
    </div>
  );
}

function Cell({ reward, reached, claimed, locked, premium, busy, onClaim, initials }: { reward: PassReward | null; reached: boolean; claimed: boolean; locked: boolean; premium?: boolean; busy: boolean; onClaim: () => void; initials: string }) {
  if (!reward) return <span className="h-[124px] rounded-[18px] border border-dashed border-border" />;
  const item = reward.item ? itemById(reward.item) : null;
  const can = reached && !claimed && !locked;
  return (
    <div className={cn("relative flex h-[124px] flex-col items-center justify-between overflow-hidden rounded-[18px] p-2 text-center", premium ? "bg-[color-mix(in_srgb,#38bdf8_10%,var(--surface))] ring-1 ring-sky-400/30" : "bg-overlay-hover", can && "ring-2 ring-accent", claimed && "opacity-60")}>
      <span className={cn("relative grid h-14 w-full place-items-center overflow-hidden rounded-[12px]", item && rarityClass(item), item && fillsStage(item) && "p-0")}>
        {item ? (
          item.kind === "title" ? <span className="px-1 text-[10px] font-bold leading-tight text-foreground">{item.name}</span> : <ArtFit still scale="0.6" item={item} size="md" initials={initials} />
        ) : reward.freezes && !reward.gems ? (
          <Crystal className="size-9" />
        ) : (
          <span className="flex items-center gap-1 text-[17px] font-bold tabular-nums text-foreground"><Gem className="size-5" />{reward.gems}</span>
        )}
        {locked && <span className="absolute inset-0 grid place-items-center bg-surface/50"><Lock className="size-4 text-foreground-muted" /></span>}
      </span>
      <span className="line-clamp-1 text-[11px] font-semibold text-foreground-muted">{item ? item.name : reward.gems && reward.freezes ? `+${reward.freezes} freeze` : reward.freezes ? "Streak freeze" : "Gems"}</span>
      {claimed ? (
        <span className="flex items-center gap-1 text-[11px] font-semibold text-success"><Check className="size-3" weight="bold" /> Claimed</span>
      ) : can ? (
        <button type="button" disabled={busy} onClick={onClaim} className="glass-tint h-7 w-full rounded-full text-[12px] font-semibold text-accent-foreground">Claim</button>
      ) : (
        <span className="text-[11px] font-semibold text-foreground-muted">{locked ? "Premium" : "Not yet"}</span>
      )}
    </div>
  );
}
