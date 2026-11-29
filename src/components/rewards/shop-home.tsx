"use client";

import { useEffect, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Clock, Lock, Sparkles, Zap } from "@/components/icons";
import { AvatarArt, bustFor } from "@/components/rewards/avatar-art";
import { Fluent } from "@/components/rewards/fluent";
import { Gem } from "@/components/rewards/art";
import { ItemArt, fillsStage, rarityClass, rarityName } from "@/components/rewards/item-art";
import { AVATAR_ITEMS, SETS, itemById, offersFor, setPieces, type ShopItem } from "@/lib/rewards/catalog";
import { SUBJECTS, type Subject } from "@/lib/rewards/avatar";
import { CHEST, chestState, chestTier, type ChestTier } from "@/lib/rewards/daily";
import { playFx } from "@/lib/rewards/fx";
import { themeFor } from "@/lib/rewards/style-contest";
import { playRewardSound } from "@/lib/rewards/sounds";
import { cn } from "@/lib/utils";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;
type Go = (tab: string) => void;

/** "5h 12m" until local midnight. */
function untilMidnight(now: number) {
  const end = DateTime.fromMillis(now).endOf("day").toMillis();
  const m = Math.max(0, Math.round((end - now) / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}
function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

/* -------------------------------------------------------------- Chest */

/** The day's reward, per tier (Fluent 3D art): a box, a gift, a treasure
 * bag. `open` pops it up a little. */
const CHEST_ART: Record<ChestTier, string> = { wood: "package", silver: "wrapped-gift", gold: "money-bag" };
export function ChestArt({ tier, open = false, className }: { tier: ChestTier; open?: boolean; className?: string }) {
  return <Fluent name={CHEST_ART[tier]} className={cn("transition-transform duration-500 [transition-timing-function:cubic-bezier(.2,1.4,.4,1)]", open && "-translate-y-1 scale-110 -rotate-6", className)} />;
}

export function DailyChest({ r }: { r: R }) {
  const now = useNow();
  const p = r.progress!;
  const last = r.prefs.chest ?? null;
  const state = chestState(p.todayDone, p.today, last);
  const tier = state === "opened" && last ? last.tier : chestTier(p.streak);
  const [opening, setOpening] = useState(false);
  const [shown, setShown] = useState<{ gems: number; item: string | null } | null>(null);
  const t = CHEST[tier];
  const prize = shown ?? (state === "opened" && last ? last : null);
  const prizeItem = prize?.item ? itemById(prize.item) : null;

  async function open(e: React.MouseEvent) {
    if (opening || state !== "ready") return;
    const { clientX: x, clientY: y } = e;
    setOpening(true);
    const got = await r.openChest();
    if (got) {
      // Let the lid fly first, then the prize.
      setTimeout(() => {
        setShown({ gems: got.gems, item: got.item });
        playFx(got.item ? "fx-gold" : "fx-confetti", x, y);
        playRewardSound(r.equipped.sound ? "sound-chime" : null);
      }, 380);
    }
    setTimeout(() => setOpening(false), 400);
  }

  return (
    <section className="glass rw-card relative flex flex-col overflow-hidden p-5">
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">Daily chest</h2>
          <p className="text-[13px] text-foreground-muted">{t.name}</p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold text-foreground-muted"><Clock className="size-3.5" /> {state === "opened" ? `New in ${untilMidnight(now)}` : `${untilMidnight(now)} left`}</span>
      </div>
      <div className="relative mt-2 flex flex-1 flex-col items-center gap-3 text-center">
        <motion.button
          type="button"
          onClick={(e) => void open(e)}
          disabled={state !== "ready" || opening}
          aria-label={state === "ready" ? `Open the ${t.name.toLowerCase()}` : t.name}
          className="relative grid w-[120px] shrink-0 place-items-center disabled:cursor-default"
          animate={state === "ready" && !opening ? { rotate: [0, -4, 4, -3, 3, 0], y: [0, -4, 0] } : { rotate: 0, y: 0 }}
          transition={state === "ready" && !opening ? { duration: 0.9, repeat: Infinity, repeatDelay: 1.6 } : { duration: 0.2 }}
        >
          <ChestArt tier={tier} open={state === "opened" || opening || !!shown} className={cn("w-full", state === "locked" && "opacity-60 grayscale-[.4]")} />
          <AnimatePresence>
            {prize && (
              <motion.span key="prize" initial={{ y: 10, scale: 0.4, opacity: 0 }} animate={{ y: -34, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18 }} className="absolute left-1/2 top-2 -translate-x-1/2">
                {prizeItem ? (
                  <span className="block size-14 overflow-hidden rounded-[16px] shadow-lg ring-2 ring-white"><AvatarArt config={{ [prizeItem.part ?? "hat"]: prizeItem.id }} bust={bustFor(prizeItem.part ?? "hat", prizeItem.id)} className="size-full" /></span>
                ) : (
                  <span className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[15px] font-bold text-foreground shadow-lg"><Gem className="size-4" />+{prize.gems}</span>
                )}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
        <div className="min-w-0">
          {state === "locked" && (
            <>
              <p className="flex items-center justify-center gap-1.5 text-[15px] font-semibold text-foreground"><Lock className="size-4" /> Finish one thing today</p>
              <p className="mt-1 text-[13px] leading-snug text-foreground-muted">Any assignment or task opens it. Keep your streak to upgrade: a gift box at 3 days, a treasure bag at 7.</p>
            </>
          )}
          {state === "ready" && (
            <>
              <p className="text-[15px] font-semibold text-foreground">Ready to open</p>
              <p className="mt-1 text-[13px] leading-snug text-foreground-muted">{t.min} to {t.max} gems, or a {Math.round(t.itemChance * 100)}% chance at an avatar piece.</p>
              <button type="button" onClick={(e) => void open(e)} disabled={opening} className="rw-btn mt-3 h-11 w-full text-[15px]">Open it</button>
            </>
          )}
          {state === "opened" && prize && (
            <>
              <p className="text-[15px] font-semibold text-foreground">{prizeItem ? `${prizeItem.name}!` : `+${prize.gems} gems`}</p>
              <p className="mt-1 text-[13px] leading-snug text-foreground-muted">{prizeItem ? "A new avatar piece. Try it on in Avatar." : "Come back tomorrow for another one."}{p.streak < 7 ? ` ${p.streak < 3 ? 3 - p.streak : 7 - p.streak} more streak days for a ${p.streak < 3 ? "gift box" : "treasure bag"}.` : ""}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------- Daily shop */

function DailyShop({ r, userId, today, now, onOpen, initials }: { r: R; userId: string | null; today: string; now: number; onOpen: (i: ShopItem) => void; initials: string }) {
  if (!userId) return null;
  const picks = offersFor(userId, today).map((o) => ({ ...o, item: itemById(o.id)! })).filter((o) => o.item);
  return (
    <section className="reward-glass overflow-hidden rounded-[26px] p-3 sm:p-4">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">Daily shop</h2>
          <p className="mt-0.5 text-[13px] text-foreground-muted">Six picks just for you, on sale today only.</p>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold tabular-nums text-foreground"><Clock className="size-3.5" /> {untilMidnight(now)}</span>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 @min-[50rem]/rw:grid-cols-6">
        {picks.map(({ item, price, off }, n) => {
          const owned = r.owns(item.id);
          return (
            <motion.li key={item.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.04, duration: 0.3 }}>
              <button type="button" onClick={() => onOpen(item)} className={cn("shop-card flex h-full w-full flex-col text-left", rarityClass(item))}>
                <span className={cn("shop-card-stage relative grid aspect-[5/4] place-items-center overflow-hidden", (fillsStage(item) || item.kind === "avatar") && "p-0")}>
                  {item.kind === "avatar" ? <AvatarArt config={{ ...(r.avatar ?? {}), [item.part ?? "hat"]: item.id }} bust={bustFor(item.part ?? "hat", item.id)} className="size-full" /> : <ItemArt still item={item} size="md" initials={initials} icon={r.equipped.icon} />}
                  {!owned && <span className="absolute right-1.5 top-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold text-white shadow-sm">-{Math.round(off * 100)}%</span>}
                </span>
                <span className="flex flex-1 flex-col gap-0.5 px-2.5 pb-2.5 pt-2">
                  <span className="truncate text-[13px] font-semibold text-foreground">{item.name}</span>
                  <span className="flex items-center justify-between gap-1 text-[12px] font-semibold">
                    {owned ? <span className="flex items-center gap-1 text-accent"><Check className="size-3" weight="bold" /> Owned</span> : (
                      <span className="flex items-center gap-1"><Gem className="size-3" /><span className="tabular-nums text-foreground">{price.toLocaleString()}</span><span className="tabular-nums text-foreground-muted line-through">{item.price.toLocaleString()}</span></span>
                    )}
                    <span className="size-2 shrink-0 rounded-full bg-[var(--rar)]" title={rarityName(item)} aria-label={rarityName(item)} />
                  </span>
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}

/* ----------------------------------------------------------- Power-ups */

const STRIP = ["boost-hour", "boost-rush", "freeze"];
function PowerStrip({ r, now, go, onOpen }: { r: R; now: number; go: Go; onOpen: (i: ShopItem) => void }) {
  const active = (r.prefs.boosts ?? []).find((b) => Date.parse(b.end) > now);
  return (
    <section className="reward-glass rounded-[26px] p-3 sm:p-4">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="flex items-center gap-1.5 text-[18px] font-semibold tracking-[-0.02em] text-foreground"><Zap className="size-4" /> Study power-ups</h2>
          <p className="mt-0.5 text-[13px] text-foreground-muted">{active ? `Double gems is on for ${Math.max(1, Math.round((Date.parse(active.end) - now) / 60_000))} more minutes. Go finish something.` : "Start one before a study session to earn double."}</p>
        </div>
        <button type="button" onClick={() => go("useful")} className="hover-surface -mr-1 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">All <ArrowRight className="size-3.5" /></button>
      </div>
      <ul className="grid gap-2.5 sm:grid-cols-3">
        {STRIP.map((id) => {
          const i = itemById(id);
          if (!i) return null;
          return (
            <li key={id}>
              <button type="button" onClick={() => onOpen(i)} className="flex w-full items-center gap-3 rounded-[18px] bg-overlay-hover p-3 text-left transition-colors hover:bg-overlay-hover-strong">
                <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-surface/70"><ItemArt item={i} size="sm" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{i.name}</span>
                  <span className="block truncate text-[12px] text-foreground-muted">{i.kind === "boost" ? `${i.hours ?? 2}h of double gems` : `You have ${r.state!.freezes} of ${r.maxFreezes}`}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold tabular-nums text-foreground"><Gem className="size-3.5" />{i.price}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* --------------------------------------------------- Class collections */

export const SUBJECT_ORDER: Subject[] = ["math", "science", "english", "art", "sports"];
/** The pieces of one class collection, in order. */
export const collectionPieces = (s: Subject) => AVATAR_ITEMS.filter((i) => i.subject === s).sort((a, b) => (a.count ?? 0) - (b.count ?? 0));

export function CollectionsStrip({ r, go }: { r: R; go: Go }) {
  return (
    <section className="reward-glass rounded-[26px] p-3 sm:p-4">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="flex items-center gap-1.5 text-[18px] font-semibold tracking-[-0.02em] text-foreground"><Sparkles className="size-4" /> Class collections</h2>
          <p className="mt-0.5 text-[13px] text-foreground-muted">Avatar pieces you can&apos;t buy. Finish work in each kind of class to earn them.</p>
        </div>
        <button type="button" onClick={() => go("sets")} className="hover-surface -mr-1 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">See all <ArrowRight className="size-3.5" /></button>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {SUBJECT_ORDER.map((s) => {
          const pieces = collectionPieces(s);
          const have = r.earn.subjects[s];
          const next = pieces.find((i) => have < (i.count ?? 0));
          const got = pieces.filter((i) => have >= (i.count ?? 0)).length;
          const goal = next?.count ?? pieces.at(-1)?.count ?? 1;
          const prev = [...pieces].reverse().find((i) => have >= (i.count ?? 0))?.count ?? 0;
          const pct = next ? (have - prev) / Math.max(1, goal - prev) : 1;
          return (
            <li key={s}>
              <button type="button" onClick={() => go("sets")} className="flex w-full flex-col gap-2 rounded-[18px] bg-overlay-hover p-3 text-left transition-colors hover:bg-overlay-hover-strong">
                <span className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-foreground">{SUBJECTS[s].name}</span>
                  <span className="text-[12px] font-semibold tabular-nums text-foreground-muted">{got}/{pieces.length}</span>
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong">
                  <motion.span className="block h-full origin-left rounded-full" style={{ background: SUBJECTS[s].color }} initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, pct) }} transition={{ duration: 0.6 }} />
                </span>
                <span className="truncate text-[12px] text-foreground-muted">{next ? `${next.name}: ${have}/${next.count}` : "All earned"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------ Sets */

/** Item sets, one small card each: finish one and its title is yours. */
function SetsStrip({ r, go }: { r: R; go: Go }) {
  return (
    <section className="glass rw-card p-3 sm:p-4">
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-foreground">Collections</h2>
          <p className="mt-0.5 text-[13px] text-foreground-muted">Pieces that go together. Finish one and its title is yours, free.</p>
        </div>
        <button type="button" onClick={() => go("sets")} className="hover-surface -mr-1 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">See all <ArrowRight className="size-3.5" /></button>
      </div>
      <ul className="-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:px-4">
        {SETS.map((set) => {
          const pieces = setPieces(set.id);
          const have = pieces.filter((i) => r.owns(i.id)).length;
          return (
            <li key={set.id} className="w-[200px] shrink-0 snap-start">
              <button type="button" onClick={() => go("sets")} className="rw-set flex w-full flex-col gap-2 rounded-[20px] p-3.5 text-left" style={{ ["--set" as string]: set.color }}>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[15px] font-semibold text-foreground">{set.name}</span>
                  <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">{have}/{pieces.length}</span>
                </span>
                <span className="line-clamp-2 min-h-[2.5em] text-[12px] leading-snug text-foreground-muted">{set.tagline}</span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full" style={{ width: `${Math.max(have ? 6 : 0, (have / pieces.length) * 100)}%`, background: set.color }} /></span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The Shop's front page: you, the chest, today's picks, power-ups and
 * collections, then the drop and the week's rotation (`rest`). */
export function ShopHome({ r, initials, userId, go, onOpen, rest }: { r: R; name?: string; initials: string; userId: string | null; go: Go; onOpen: (i: ShopItem) => void; rest: React.ReactNode }) {
  const now = useNow();
  const today = DateTime.now().toISODate()!;
  return (
    <div className="flex flex-col gap-4">
      <DailyShop r={r} userId={userId} today={today} now={now} onOpen={onOpen} initials={initials} />
      {rest}
      <SetsStrip r={r} go={go} />
      <PowerStrip r={r} now={now} go={go} onOpen={onOpen} />
    </div>
  );
}
