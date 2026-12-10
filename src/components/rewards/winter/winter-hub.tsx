"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import useSWR from "swr";
import { Check, ChevronRight, Clock } from "@/components/icons";
import { CaneIcon } from "@/components/rewards/winter/cane";
import { WinterShop, useWinterClock } from "@/components/rewards/winter/winter-shop";
import { Fluent } from "@/components/rewards/fluent";
import { WINTER } from "@/lib/rewards/winter";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { R } from "@/components/rewards/item-card";
import "./winter.css";

const GiftRush = dynamic(() => import("@/components/rewards/winter/gift-rush").then((m) => m.GiftRush), { ssr: false });

type Board = { week: string; board: { id: string; name: string; score: number; me: boolean }[] };

/**
 * The Winter Break page: your canes and today's caps, the event quests,
 * Gift Rush, the advent calendar and the event shop, all in one place.
 */
export function WinterHub({ r, go }: { r: R; go: (tab: string, s?: string) => void }) {
  const w = r.winter;
  const clock = useWinterClock();
  const [playing, setPlaying] = useState(false);
  const { data: board, mutate: refreshBoard } = useSWR<Board>(w ? "/api/rewards/winter" : null, fetcher, { revalidateOnFocus: false });
  if (!w) return null;
  const doorsReady = r.holiday?.doors.filter((d) => d.state === "ready").length ?? 0;
  const t = w.today;
  const eqDone = w.quests.filter((q) => q.done).length;

  return (
    <div className="flex flex-col gap-4">
      {/* Wallet and today's caps */}
      <section className="wb-snowglass px-5 pb-7 pt-5 sm:px-6">
        <span aria-hidden className="wb-hill" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-[220px] flex-1">
            <span className="wb-chip"><Clock className="size-3.5" />{clock}</span>
            <h2 className="mt-3 text-[32px] font-bold leading-none tracking-[-0.04em] sm:text-[38px]">Winter Break</h2>
            <p className="mt-2 max-w-[46ch] text-[14px] leading-snug text-white/80">
              Finish real work to earn candy canes, then spend them in the event shop. Canes you don&apos;t spend turn into gems ({WINTER.rate} each) after January 4, so nothing is lost.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-[22px] bg-white/12 px-4 py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.16)] backdrop-blur-md">
            <CaneIcon className="size-10" />
            <div>
              <p className="text-[30px] font-bold leading-none tabular-nums tracking-[-0.03em]">{w.balance.toLocaleString()}</p>
              <p className="mt-1 text-[12px] font-semibold text-white/75">{t.total ? `+${t.total} today` : "candy canes"}</p>
            </div>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Meter label="From work today" value={t.work} cap={WINTER.workCap} />
          <Meter label="From Gift Rush today" value={t.game} cap={WINTER.gameCap} game />
        </div>
        <ul className="mt-4 flex flex-wrap gap-1.5 text-[12px] font-semibold">
          <Earn label={`Assignment +${WINTER.perAssignment}`} got={t.assignments} />
          <Earn label={`Task +${WINTER.perTask}`} got={t.tasks} />
          <Earn label={`Daily quest +${WINTER.perQuest}`} got={t.quests} />
          <Earn label={`Event quest +${WINTER.perEventQuest}`} got={t.eventQuests} />
          <Earn label={`Focus +1 per ${WINTER.focusMinutes} min`} got={t.focus} />
          {w.advent > 0 && <Earn label="Advent doors" got={w.advent} />}
        </ul>
      </section>

      {/* The three ways in */}
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={() => setPlaying(true)} className="reward-glass group flex flex-col gap-2 rounded-[24px] p-4 text-left transition-transform active:scale-[0.98]">
          <span className="flex items-center justify-between">
            <Fluent name="wrapped-gift" className="size-11" />
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent">{w.plays.left ? `${w.plays.left} ${w.plays.left === 1 ? "play" : "plays"} left` : "Out of plays"}</span>
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-foreground">Gift Rush</span>
          <span className="text-[13px] leading-snug text-foreground-muted">
            {w.plays.left ? `30 seconds of catching gifts. Best ${w.game.best.toLocaleString()}.` : w.plays.next ? `Finish ${w.plays.next} more ${w.plays.next === 1 ? "thing" : "things"} for another play.` : "Four plays done. Back tomorrow."}
          </span>
        </button>
        <button type="button" onClick={() => go("advent")} className="reward-glass flex flex-col gap-2 rounded-[24px] p-4 text-left transition-transform active:scale-[0.98]">
          <span className="flex items-center justify-between">
            <Fluent name="calendar" className="size-11" />
            {doorsReady > 0 && <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-semibold text-accent">{doorsReady} ready</span>}
          </span>
          <span className="flex items-center gap-1 text-[17px] font-semibold tracking-[-0.02em] text-foreground">Advent calendar <ChevronRight className="size-4 text-foreground-muted" /></span>
          <span className="text-[13px] leading-snug text-foreground-muted">A door a day until the 24th. Doors with canes add to your wallet.</span>
        </button>
        <button type="button" onClick={() => document.getElementById("winter-shop")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="reward-glass flex flex-col gap-2 rounded-[24px] p-4 text-left transition-transform active:scale-[0.98]">
          <span className="flex items-center justify-between">
            <Fluent name="snowman" className="size-11" />
          </span>
          <span className="flex items-center gap-1 text-[17px] font-semibold tracking-[-0.02em] text-foreground">Event shop <ChevronRight className="size-4 rotate-90 text-foreground-muted" /></span>
          <span className="text-[13px] leading-snug text-foreground-muted">Pieces you can only get this break, priced in canes.</span>
        </button>
      </div>

      {/* Event quests and the friends board */}
      <div className="grid gap-3 @min-[52rem]/rw:grid-cols-[1.3fr_1fr]">
        <section className="reward-glass rounded-[24px] p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-bold tracking-[-0.03em] text-foreground">Event quests</h3>
            <span className="text-[12px] font-semibold text-foreground-muted">{eqDone} of {w.quests.length} · new ones tomorrow</span>
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {w.quests.map((q) => (
              <li key={q.id} className="flex items-center gap-3 rounded-[16px] bg-overlay-hover px-3 py-2.5">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", q.done ? "bg-emerald-500 text-white" : "bg-[var(--lg-fill-platter)]")}>
                  {q.done ? <Check className="size-4" weight="bold" /> : <CaneIcon className="size-[18px]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-foreground">{q.title}</span>
                  <span className="block text-[12px] text-foreground-muted">{q.hint}</span>
                  {!q.done && q.goal > 1 && <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--lg-fill-platter)]"><span className="block h-full rounded-full bg-rose-500" style={{ width: `${(q.value / q.goal) * 100}%` }} /></span>}
                </span>
                <span className="wb-price text-[13px]">+{WINTER.perEventQuest}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-foreground-muted">All three: +{WINTER.allEventQuests} more. They always fit your day, even with nothing due.</p>
        </section>
        <section className="reward-glass rounded-[24px] p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-bold tracking-[-0.03em] text-foreground">Gift Rush this week</h3>
            <span className="text-[12px] font-semibold text-foreground-muted">Friends</span>
          </div>
          <ol className="mt-3 flex flex-col gap-1">
            {(board?.board ?? []).slice(0, 8).map((row, i) => (
              <li key={row.id} className={cn("flex items-center gap-3 rounded-[14px] px-3 py-2", row.me && "bg-accent-soft")}>
                <span className="w-5 text-[13px] font-bold tabular-nums text-foreground-muted">{i + 1}</span>
                <span className={cn("min-w-0 flex-1 truncate text-[14px] font-semibold", row.me ? "text-accent" : "text-foreground")}>{row.name}</span>
                <span className="text-[14px] font-bold tabular-nums text-foreground">{row.score ? row.score.toLocaleString() : "–"}</span>
              </li>
            ))}
          </ol>
          {board && board.board.length <= 1 && <p className="mt-2 text-[12px] text-foreground-muted">Add friends in Rewards to race their best score each week.</p>}
        </section>
      </div>

      <div id="winter-shop" className="scroll-mt-4">
        <WinterShop r={r} compact />
      </div>

      {playing && (
        <GiftRush
          playsLeft={w.plays.left}
          nextPlayIn={w.plays.next}
          best={w.game.best}
          onStart={r.winterStart}
          onFinish={async (id, report) => {
            const res = await r.winterFinish(id, report);
            void refreshBoard();
            return res;
          }}
          onClose={() => setPlaying(false)}
        />
      )}
    </div>
  );
}

function Meter({ label, value, cap, game = false }: { label: string; value: number; cap: number; game?: boolean }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-[12px] font-semibold">
        <span className="text-white/80">{label}</span>
        <span className="tabular-nums">{value} / {cap}</span>
      </div>
      <div className={cn("wb-meter", game && "is-game")} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={cap} aria-valuenow={value}>
        <span style={{ width: `${Math.min(100, (value / cap) * 100)}%` }} />
      </div>
    </div>
  );
}

function Earn({ label, got }: { label: string; got: number }) {
  return <li className={cn("wb-chip h-7 text-[12px]", got > 0 && "bg-white/25")}>{label}{got > 0 && <span className="text-emerald-200">· {got}</span>}</li>;
}
