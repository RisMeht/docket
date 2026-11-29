"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Check, ChevronRight, Gift, UserPlus } from "@/components/icons";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { Crystal, Flame, Gem, LeagueBadge, Medal, tierFor } from "@/components/rewards/art";
import { AvatarArt, bustFor } from "@/components/rewards/avatar-art";
import { Fluent } from "@/components/rewards/fluent";
import { Cane } from "@/components/rewards/holiday-tab";
import { RewardAvatar } from "@/components/rewards/parts";
import { ArtFit } from "@/components/rewards/item-art";
import { Bar, QuestRing, hoursLeft, type Go } from "@/components/rewards/home";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLeague } from "@/lib/use-league";
import { useInviteGems } from "@/lib/use-invite-gems";
import { useLastDefined } from "@/lib/use-last-defined";
import { useMe } from "@/lib/hooks";
import { fetcher } from "@/lib/types";
import { LEAGUES, RULES } from "@/lib/rewards/engine";
import { itemById, type ShopItem } from "@/lib/rewards/catalog";
import { giftGems, giftPieces } from "@/lib/rewards/gifts";
import { HOLIDAY } from "@/lib/rewards/holiday";
import type { FriendsOverview } from "@/lib/friends";
import type { useRewards } from "@/lib/use-rewards";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * Progress: how you're doing, as one calm scroll, the way Apple Fitness
 * shows a day. Today's quests first, then your streak and the season, then
 * the people you're doing it with, then what you're close to earning. Each
 * card says what it is in a line and opens its own page with "See all".
 */

type R = ReturnType<typeof useRewards>;

/** A card with a title, a line on what it is, and the page it opens. */
function Section({ title, detail, onMore, more = "See all", className, children }: { title: string; detail?: React.ReactNode; onMore?: () => void; more?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("glass rw-card flex flex-col p-4 sm:p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
          {detail && <p className="mt-0.5 text-[13px] leading-snug text-foreground-muted">{detail}</p>}
        </div>
        {onMore && (
          <button type="button" onClick={onMore} className="hover-surface group -mr-2 -mt-1 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">
            {more}
            <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export function ProgressPage({ r, go, name }: { r: R; go: Go; name: string }) {
  const p = r.progress!;
  const done = p.quests.filter((q) => q.done).length;
  const left = p.quests.length - done;
  const first = name.split(" ")[0];

  return (
    <div className="flex flex-col gap-4">
      <Level r={r} go={go} />

      {/* Today: the only thing that resets every day. */}
      <Section title={left === 0 ? `All done today${first ? `, ${first}` : ""}` : `${left} ${left === 1 ? "quest" : "quests"} left today`} detail={<>{left === 0 ? `You got the +${RULES.allQuestsXp} bonus.` : `Finish all three for +${RULES.allQuestsXp} more.`} <span className="whitespace-nowrap">New ones in {hoursLeft().toLowerCase()}.</span></>}>
        <ul className="grid gap-1.5 @min-[50rem]/rw:grid-cols-3">
          {p.quests.map((q, i) => (
            <motion.li key={q.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: CALM_EASE, delay: 0.05 * i }} className="rw-quest flex items-center gap-3.5 px-3 py-2.5">
              <QuestRing value={q.progress} done={q.done} size={40} />
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-[15px] font-semibold", q.done ? "text-foreground-muted" : "text-foreground")}>{q.title}</p>
                <p className="truncate text-[13px] text-foreground-muted">{q.done ? "Done" : q.hint}</p>
              </div>
              <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums", q.done ? "bg-[var(--success)]/15 text-[var(--success)]" : "bg-overlay-hover text-foreground-muted")}><Gem className="size-3" />{q.xp || RULES.questXp}</span>
            </motion.li>
          ))}
        </ul>
      </Section>

      <div className="grid gap-4 @min-[44rem]/rw:grid-cols-2">
        <Streak r={r} />
        <People go={go} />
      </div>

      <Awards r={r} go={go} />

      {r.holiday && <Holidays r={r} go={go} />}
    </div>
  );
}

// ------------------------------------------------------------ level

/** You: your level, the bar to the next one, and its gift. A gift that's
 * waiting is the one loud thing on the page. */
function Level({ r, go }: { r: R; go: Go }) {
  const p = r.progress!;
  const { data: me } = useMe();
  const userId = me?.user?.id ?? "";
  const waiting = r.giftsWaiting;
  const [open, setOpen] = useState<number | null>(null);
  const shown = useLastDefined(open ?? undefined);
  const nextPiece = userId ? giftPieces(userId, p.level + 1, r.state!.unlocked)[0] : null;
  return (
    <section className="glass rw-card relative overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" onClick={() => go("style")} aria-label="Open Style" className="group relative size-16 shrink-0 overflow-hidden rounded-full bg-[var(--lg-fill-well)] shadow-[inset_0_0_0_.5px_var(--lg-hairline)]">
          <AvatarArt config={r.avatar} bust className={cn("size-full transition-transform duration-500 group-hover:scale-[1.05]", !r.avatar && "opacity-60 grayscale")} />
        </button>
        <div className="min-w-[200px] flex-1">
          <p className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[20px] font-semibold tracking-[-0.025em] text-foreground">Level {p.level} <span className="text-[15px] font-medium text-foreground-muted">· {p.levelTitle}</span></span>
            <span className="shrink-0 text-[13px] tabular-nums text-foreground-muted">{(p.earned - p.levelFrom).toLocaleString()} / {(p.levelTo - p.levelFrom).toLocaleString()} XP</span>
          </p>
          <Bar value={p.levelProgress} className="mt-2" tall={false} />
          <p className="mt-1.5 truncate text-[13px] text-foreground-muted">
            Level {p.level + 1} gift: {nextPiece ? `${nextPiece.name} or ${giftGems(p.level + 1)} gems` : `${giftGems(p.level + 1)} gems`}
          </p>
        </div>
        {waiting.length > 0 ? (
          <button type="button" onClick={() => setOpen(waiting[0])} className="rw-btn h-11 shrink-0 px-5 text-[15px] max-[520px]:w-full">
            <Gift className="size-[18px]" /> Open your level {waiting[0]} gift{waiting.length > 1 ? ` (${waiting.length})` : ""}
          </button>
        ) : (
          <button type="button" onClick={() => go("style")} className="rw-btn rw-btn-ghost h-11 shrink-0 px-5 text-[15px] max-[520px]:w-full">Style</button>
        )}
      </div>
      <GiftDialog r={r} userId={userId} level={open} shownLevel={shown ?? null} onClose={() => setOpen(null)} go={go} />
    </section>
  );
}

function GiftDialog({ r, userId, level, shownLevel, onClose, go }: { r: R; userId: string; level: number | null; shownLevel: number | null; onClose: () => void; go: Go }) {
  const [busy, setBusy] = useState(false);
  const lv = shownLevel ?? 0;
  // Pick the piece once per level. Recomputing after the claim would swap in
  // a different piece while the window is still closing.
  const unlocked = r.state!.unlocked;
  const [frozen, setFrozen] = useState<{ lv: number; piece: ShopItem | null } | null>(null);
  if (lv && userId && frozen?.lv !== lv) setFrozen({ lv, piece: giftPieces(userId, lv, unlocked)[0] ?? null });
  const piece = frozen?.lv === lv ? frozen.piece : null;
  const gems = giftGems(lv);
  async function pick(item: string | null) {
    if (busy || !lv) return;
    setBusy(true);
    try {
      if (await r.openGift(lv, item, item ? `${piece?.name} is yours` : `+${gems} gems`)) {
        onClose();
        if (item) go("style");
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={level != null} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Your level {lv} gift</DialogTitle>
        <DialogDescription>Pick one. The other one goes away.</DialogDescription>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {piece && (
            <button type="button" disabled={busy} onClick={() => void pick(piece.id)} className="rw-piece flex flex-col items-center gap-2 rounded-[20px] p-2 pb-3 text-center">
              <span className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-[14px] bg-[var(--lg-fill-well)]">
                {piece.kind === "avatar" ? <AvatarArt config={{ ...(r.avatar ?? {}), [piece.part ?? "hat"]: piece.id }} bust={bustFor(piece.part ?? "hat", piece.id)} className="size-full" /> : <ArtFit still scale="0.9" item={piece} size="md" />}
              </span>
              <span className="text-[15px] font-semibold text-foreground">{piece.name}</span>
              <span className="text-[12px] text-foreground-muted">Worth {piece.price.toLocaleString()} gems</span>
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => void pick(null)} className={cn("rw-piece flex flex-col items-center gap-2 rounded-[20px] p-2 pb-3 text-center", !piece && "col-span-2")}>
            <span className="grid aspect-square w-full place-items-center rounded-[14px] bg-[var(--lg-fill-well)]"><Gem className="size-16" /></span>
            <span className="text-[15px] font-semibold tabular-nums text-foreground">{gems} gems</span>
            <span className="text-[12px] text-foreground-muted">Spend them in Style</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------ streak

function Streak({ r }: { r: R }) {
  const p = r.progress!;
  const freeze = itemById("freeze");
  const [busy, setBusy] = useState(false);
  async function getFreeze() {
    if (busy || !freeze) return;
    setBusy(true);
    try {
      await r.purchase(freeze.id, "A streak freeze");
    } finally {
      setBusy(false);
    }
  }
  const today = DateTime.fromISO(p.today);
  const weekStart = today.startOf("week");
  const active = new Set(p.activeDays);
  const frozen = new Set(r.state!.frozenDays);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = weekStart.plus({ days: i });
    const key = d.toISODate()!;
    return { key, label: d.toFormat("ccc"), on: active.has(key), ice: frozen.has(key), today: key === p.today };
  });
  return (
    <Section title="Streak" detail={p.streak === 0 ? "Finish anything today to start one." : p.streakAtRisk ? "Finish one thing today to keep it." : `Your best is ${p.longestStreak}. Weekends never break it, and a freeze covers a missed day for you.`}>
      <div className="flex items-center gap-3">
        <Flame state={p.streak === 0 ? "out" : p.streakAtRisk ? "risk" : "lit"} className="h-11 w-8 shrink-0" />
        <p className="min-w-0 flex-1 text-[28px] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
          <AnimatedNumber value={p.streak} /> <span className="text-[15px] font-semibold text-foreground-muted">{p.streak === 1 ? "day" : "days"}</span>
        </p>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold tabular-nums text-foreground-muted" title="A freeze covers a school day you miss">
          <Crystal className="size-4" />
          {r.state!.freezes} {r.state!.freezes === 1 ? "freeze" : "freezes"}
        </span>
      </div>
      <ol className="mt-auto grid grid-cols-7 gap-1 pt-4">
        {week.map((d) => (
          <li key={d.key} className="flex flex-col items-center gap-1.5">
            <span className={cn("text-[11px] font-semibold", d.today ? "text-foreground" : "text-foreground-subtle")}>{d.label.slice(0, 1)}</span>
            <span className={cn("grid size-8 place-items-center rounded-full", d.on ? "rw-day-on" : d.ice ? "bg-sky-400/25" : d.today ? "rw-day-today" : "bg-overlay-hover")}>
              {d.on ? <Check className="size-4" weight="bold" /> : d.ice ? <Crystal className="size-4" /> : null}
            </span>
          </li>
        ))}
      </ol>
      {r.state!.freezes < r.maxFreezes && (
        <button type="button" disabled={busy || r.balance < (freeze?.price ?? 0)} onClick={() => void getFreeze()} className="rw-btn rw-btn-ghost mt-3 h-10 w-full text-[14px]">
          <Crystal className="size-4" /> Get a freeze <span className="flex items-center gap-0.5 tabular-nums text-foreground-muted"><Gem className="size-3.5" />{freeze?.price}</span>
        </button>
      )}
    </Section>
  );
}

// ------------------------------------------------------------ people

/** Friends and the weekly league, in one list: who's ahead this week, with
 * your buddy streak beside each friend. */
function People({ go }: { go: Go }) {
  const { league, join, isLoading } = useLeague(true);
  const { data } = useSWR<FriendsOverview>("/api/friends", fetcher, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  const gems = useInviteGems().gems;
  const buddy = useMemo(() => new Map((data?.friends ?? []).map((f) => [f.name, f.buddy.streak])), [data]);
  const rows = useMemo(() => {
    if (!league?.joined) return [];
    const top = league.standings.slice(0, 3);
    const you = league.standings.find((s) => s.you);
    return you && !top.includes(you) ? [...top, you] : top;
  }, [league]);
  const days = league?.endsAt ? Math.max(0, Math.ceil(DateTime.fromISO(league.endsAt).diff(DateTime.now(), "days").days)) : null;
  const friends = data?.friends.length ?? 0;
  const asks = data?.incoming.length ?? 0;
  return (
    <Section
      title="Friends"
      detail={league?.joined ? `This week's ${league.tierName} League${days != null ? `, ends in ${days} ${days === 1 ? "day" : "days"}` : ""}. Top ${league.up || 3} move up.` : `Planning is easier together. You both get ${gems} gems when a friend joins.`}
    >
      {isLoading && !league ? (
        <div className="h-32 animate-pulse rounded-[14px] bg-overlay-hover" />
      ) : league?.joined ? (
        <ol className="flex flex-col">
          {rows.map((s, i) => (
            <li key={s.rank + s.name} className={cn("flex items-center gap-3 rounded-[12px] px-2 py-2", s.you && "bg-accent-soft", i > 0 && !s.you && "rw-sep")}>
              <span className={cn("w-5 text-center text-[13px] font-bold tabular-nums", s.rank <= 3 ? "text-amber-700 dark:text-amber-300" : "text-foreground-muted")}>{s.rank}</span>
              <RewardAvatar initials={s.name.slice(0, 1)} icon={s.look?.icon ?? null} frame={s.look?.frame ?? null} avatar={s.look?.avatar} className="size-8 text-[12px]" />
              <span className={cn("min-w-0 flex-1 truncate text-[14px] font-semibold", s.you ? "text-accent" : "text-foreground")}>{s.you ? "You" : s.name}</span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-muted">{s.xp.toLocaleString()} XP</span>
              {!s.you && (buddy.get(s.name) ?? 0) > 0 && <span className="flex w-9 shrink-0 items-center justify-end gap-0.5 text-[13px] font-semibold tabular-nums text-[#ea580c]" title="Buddy streak"><Flame state="lit" className="h-3.5 w-2.5" />{buddy.get(s.name)}</span>}
            </li>
          ))}
          {rows.length === 0 && <li className="px-2 py-3 text-[14px] text-foreground-muted">Finish something this week to climb.</li>}
        </ol>
      ) : (
        <div className="flex flex-1 flex-col items-center gap-3 py-2 text-center">
          <LeagueBadge from={LEAGUES[2].from} to={LEAGUES[2].to} size={52} />
          <button type="button" onClick={() => void join()} className="rw-btn rw-btn-ghost h-10 w-full text-[14px]">Join this week&apos;s league</button>
        </div>
      )}
      <div className="mt-auto flex gap-2 pt-3">
        <button type="button" onClick={() => go("invite")} className="rw-btn rw-btn-ghost relative h-10 flex-1 text-[14px]">
          <UserPlus className="size-4" weight="bold" /> {friends ? "Friends" : "Add a friend"}
          {asks > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-semibold text-accent-foreground">{asks}</span>}
        </button>
        {league?.joined && <button type="button" onClick={() => go("league")} className="rw-btn rw-btn-ghost h-10 flex-1 text-[14px]">See everyone</button>}
      </div>
    </Section>
  );
}

// ------------------------------------------------------------ awards

function Awards({ r, go }: { r: R; go: Go }) {
  const p = r.progress!;
  const earned = p.badges.filter((b) => b.earned).length;
  const close = useMemo(() => p.badges.filter((b) => !b.earned).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 4), [p.badges]);
  return (
    <Section title="Awards" detail={`${earned} of ${p.badges.length} earned. Each one pays gems. These are the closest.`} onMore={() => go("badges")}>
      {close.length ? (
        <ul className="grid grid-cols-2 gap-2 @min-[44rem]/rw:grid-cols-4">
          {close.map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => go("badges")} className="rw-quest flex h-full w-full items-center gap-3 px-3 py-3 text-left max-[400px]:flex-col max-[400px]:items-start">
                <Medal id={b.id} tier={tierFor(b.bonus)} earned={false} progress={b.value / b.goal} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{b.name}</span>
                  <span className="flex items-center gap-1 text-[12px] tabular-nums text-foreground-muted">{Math.max(0, b.goal - b.value)} to go · <Gem className="size-3" />{b.bonus}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-foreground-muted">You&apos;ve earned every award there is.</p>
      )}
    </Section>
  );
}

// ------------------------------------------------------------ holidays

function Holidays({ r, go }: { r: R; go: Go }) {
  const h = r.holiday!;
  const doors = h.doors.filter((d) => d.state === "ready").length;
  return (
    <Section title="Holidays" detail={`Here until January 4. Holiday pieces are in Style, and every candy cane you earn counts as ${HOLIDAY.rate} gems.`}>
      <div className="grid gap-2 @min-[44rem]/rw:grid-cols-2">
        <button type="button" onClick={() => go("advent")} className="rw-quest group flex items-center gap-3 px-3 py-3 text-left">
          <span className="grid size-10 shrink-0 place-items-center"><Fluent name="wrapped-gift" className="size-8" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-foreground">Advent calendar</span>
            <span className="block truncate text-[13px] text-foreground-muted">{doors ? `${doors} ${doors === 1 ? "door" : "doors"} ready to open` : "A new door every day you finish something"}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
        </button>
        <button type="button" onClick={() => go("style")} className="rw-quest group flex items-center gap-3 px-3 py-3 text-left">
          <span className="grid size-10 shrink-0 place-items-center"><Cane className="size-8" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-foreground">{h.balance.toLocaleString()} candy canes</span>
            <span className="block truncate text-[13px] text-foreground-muted">Worth {(h.balance * HOLIDAY.rate).toLocaleString()} gems, already in your balance</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </Section>
  );
}
