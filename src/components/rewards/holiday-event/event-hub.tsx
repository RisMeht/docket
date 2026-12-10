"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import useSWR from "swr";
import { Check, ChevronRight, Clock } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { Fluent } from "@/components/rewards/fluent";
import { EventShop, dropScene, timeLeft, useEventClock, useNow } from "@/components/rewards/holiday-event/event-shop";
import { liveHolidayDrop } from "@/lib/rewards/catalog";
import { HOLIDAY_EVENT } from "@/lib/rewards/holiday-event";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { R } from "@/components/rewards/item-card";
import "./holiday.css";

const GiftRush = dynamic(() => import("@/components/rewards/holiday-event/gift-rush").then((m) => m.GiftRush), { ssr: false });

type Board = { week: string; board: { id: string; name: string; score: number; me: boolean }[] };

/**
 * The Holiday event page: gems earned from it and today's caps, Gift Rush, the
 * advent calendar, this week's limited drop, event quests, the friends
 * board and the event shop. One currency: gems.
 */
export function EventHub({ r, go }: { r: R; go: (tab: string, s?: string) => void }) {
  const e = r.event;
  const clock = useEventClock();
  const now = useNow();
  const [playing, setPlaying] = useState(false);
  const { data: board, mutate: refreshBoard } = useSWR<Board>(e ? "/api/rewards/holiday" : null, fetcher, { revalidateOnFocus: false });
  if (!e) return null;
  const doorsReady = r.holiday?.doors.filter((d) => d.state === "ready").length ?? 0;
  const t = e.today;
  const eqDone = e.quests.filter((q) => q.done).length;
  const drop = liveHolidayDrop(now);
  const scene = dropScene(drop);
  const dayMax = e.caps.bonus + e.caps.quests + e.caps.game;

  return (
    <div className="flex flex-col gap-4">
      {/* Hero */}
      <section className="wb-scene" style={{ backgroundImage: `url(${scene})` }}>
        <span aria-hidden className="wb-scene-shade" />
        <span aria-hidden className="wb-scene-snow" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[230px] flex-1">
            <div className="flex flex-wrap gap-1.5">
              <span className="wb-chip"><Clock className="size-3.5" />{clock}</span>
              <span className="wb-chip">Dec 9 – Jan 4</span>
            </div>
            <h2 className="wb-title mt-3">Holiday event</h2>
            <p className="mt-2 max-w-[44ch] text-[14px] leading-snug text-white/85 [text-wrap:pretty]">
              Finish real work, play Gift Rush and catch a new limited drop every Monday. Everything pays gems, straight into your balance.
            </p>
          </div>
          <div className="wb-wallet">
            <Gem className="size-10" />
            <div>
              <p className="text-[12px] font-semibold text-white/80">Earned from the event</p>
              <p className="mt-0.5 text-[32px] font-bold leading-none tabular-nums tracking-[-0.035em]">+{e.earned.toLocaleString()}</p>
              <p className="mt-1 text-[12px] font-semibold text-white/70">{t.total ? `+${t.total} today · ` : ""}already in your balance</p>
            </div>
          </div>
        </div>
        <div className="relative mt-5 rounded-[20px] bg-black/20 p-3.5 backdrop-blur-md">
          <div className="mb-2.5 flex items-baseline justify-between text-[12px] font-semibold">
            <span className="text-white/85">Today</span>
            <span className="tabular-nums text-white/85">{t.total} of {dayMax} gems</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Meter label="Finishing work" value={t.bonus} cap={e.caps.bonus} tone="work" />
            <Meter label="Event quests" value={t.quests} cap={e.caps.quests} tone="quest" />
            <Meter label="Gift Rush" value={t.game} cap={e.caps.game} tone="game" />
          </div>
        </div>
      </section>

      {/* Ways in */}
      <div className="grid gap-3 @min-[40rem]/rw:grid-cols-3">
        <button type="button" onClick={() => setPlaying(true)} className="wb-way is-rush">
          <span className="flex items-center justify-between">
            <Fluent name="wrapped-gift" className="size-11" />
            <span className="wb-pill">{e.plays.left ? `${e.plays.left} ${e.plays.left === 1 ? "play" : "plays"}` : "Out of plays"}</span>
          </span>
          <span className="text-[18px] font-bold tracking-[-0.025em]">Gift Rush</span>
          <span className="text-[13px] leading-snug text-white/80">
            {e.plays.left ? `30 seconds. Catch gifts, dodge coal. Up to ${HOLIDAY_EVENT.gameCap} gems a day.` : e.plays.next ? `Finish ${e.plays.next} more ${e.plays.next === 1 ? "thing" : "things"} for another play.` : "All four plays done. Back tomorrow."}
          </span>
          <span className="mt-auto inline-flex items-center gap-1 text-[13px] font-semibold">{e.plays.left ? "Play now" : `Best ${e.game.best.toLocaleString()}`}<ChevronRight className="size-4" /></span>
        </button>
        <button type="button" onClick={() => go("advent")} className="wb-way is-advent">
          <span className="flex items-center justify-between">
            <Fluent name="calendar" className="size-11" />
            {doorsReady > 0 && <span className="wb-pill">{doorsReady} ready</span>}
          </span>
          <span className="text-[18px] font-bold tracking-[-0.025em]">Advent calendar</span>
          <span className="text-[13px] leading-snug text-white/80">A door for every day until the 24th: gems and a few pieces you can&apos;t buy.</span>
          <span className="mt-auto inline-flex items-center gap-1 text-[13px] font-semibold">{doorsReady ? "Open a door" : "See the calendar"}<ChevronRight className="size-4" /></span>
        </button>
        <button type="button" onClick={() => document.getElementById("event-shop")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="wb-way is-drop" style={{ backgroundImage: `linear-gradient(180deg, rgb(0 0 0 / .05), rgb(0 0 0 / .55)), url(${scene})` }}>
          <span className="flex items-center justify-between">
            <span className="wb-pill"><span className="wb-live" />Limited</span>
            {drop && <span className="wb-pill">{timeLeft(new Date(`${drop.ends}T08:00:00Z`).getTime() - now)}</span>}
          </span>
          <span className="mt-auto text-[18px] font-bold tracking-[-0.025em]">{drop ? `${drop.name} drop` : "Event shop"}</span>
          <span className="text-[13px] leading-snug text-white/85">{drop ? "4 new pieces this week, gone next Monday." : "The holiday collection."}</span>
        </button>
      </div>

      {/* Event quests and the friends board */}
      <div className="grid gap-3 @min-[52rem]/rw:grid-cols-[1.3fr_1fr]">
        <section className="reward-glass rounded-[24px] p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-bold tracking-[-0.03em] text-foreground">Event quests</h3>
            <span className="text-[12px] font-semibold text-foreground-muted">{eqDone} of {e.quests.length} · new ones tomorrow</span>
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {e.quests.map((q) => (
              <li key={q.id} className={cn("wb-quest", q.done && "is-done")}>
                <span className="wb-quest-mark">{q.done ? <Check className="size-4" weight="bold" /> : <Fluent name="wrapped-gift" className="size-5" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-foreground">{q.title}</span>
                  <span className="block text-[12px] text-foreground-muted">{q.hint}</span>
                  {!q.done && q.goal > 1 && <span className="wb-progress mt-1.5 h-1.5"><span style={{ width: `${(q.value / q.goal) * 100}%` }} /></span>}
                </span>
                <span className="wb-price text-[13px]"><Gem className="size-3.5" />{HOLIDAY_EVENT.perEventQuest}</span>
              </li>
            ))}
          </ul>
          <p className={cn("mt-2.5 flex items-center gap-1.5 rounded-[14px] px-3 py-2 text-[12.5px] font-semibold", eqDone === e.quests.length && e.quests.length ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : "bg-overlay-hover text-foreground-muted")}>
            <Gem className="size-3.5" />{eqDone === e.quests.length && e.quests.length ? `All three done: +${HOLIDAY_EVENT.allEventQuests} bonus gems` : `Finish all three for +${HOLIDAY_EVENT.allEventQuests} more. They always fit your day, even with nothing due.`}
          </p>
        </section>
        <section className="reward-glass rounded-[24px] p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-bold tracking-[-0.03em] text-foreground">Gift Rush this week</h3>
            <span className="text-[12px] font-semibold text-foreground-muted">Friends · best {e.game.weekBest.toLocaleString()}</span>
          </div>
          <ol className="mt-3 flex flex-col gap-1">
            {(board?.board ?? []).slice(0, 8).map((row, i) => (
              <li key={row.id} className={cn("flex items-center gap-3 rounded-[14px] px-3 py-2", row.me && "bg-accent-soft")}>
                <span className={cn("grid size-6 place-items-center rounded-full text-[12px] font-bold tabular-nums", i === 0 && row.score ? "bg-amber-400 text-amber-950" : i === 1 && row.score ? "bg-slate-300 text-slate-800" : i === 2 && row.score ? "bg-orange-300 text-orange-950" : "text-foreground-muted")}>{i + 1}</span>
                <span className={cn("min-w-0 flex-1 truncate text-[14px] font-semibold", row.me ? "text-accent" : "text-foreground")}>{row.name}</span>
                <span className="text-[14px] font-bold tabular-nums text-foreground">{row.score ? row.score.toLocaleString() : "–"}</span>
              </li>
            ))}
          </ol>
          {board && board.board.length <= 1 && <p className="mt-2 text-[12px] text-foreground-muted">Add friends in Rewards to race their best score each week.</p>}
        </section>
      </div>

      <div id="event-shop" className="scroll-mt-4">
        <EventShop r={r} compact />
      </div>

      {playing && (
        <GiftRush
          playsLeft={e.plays.left}
          nextPlayIn={e.plays.next}
          best={e.game.best}
          onStart={r.eventStart}
          onFinish={async (id, report) => {
            const res = await r.eventFinish(id, report);
            void refreshBoard();
            return res;
          }}
          onClose={() => setPlaying(false)}
        />
      )}
    </div>
  );
}

function Meter({ label, value, cap, tone }: { label: string; value: number; cap: number; tone: "work" | "quest" | "game" }) {
  const full = value >= cap;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-[12px] font-semibold">
        <span className="text-white/85">{label}</span>
        <span className="tabular-nums">{full ? <span className="text-emerald-200">Maxed</span> : `${value} / ${cap}`}</span>
      </div>
      <div className={cn("wb-meter", `is-${tone}`)} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={cap} aria-valuenow={value}>
        <span style={{ width: `${Math.min(100, (value / cap) * 100)}%` }} />
      </div>
    </div>
  );
}
