"use client";
import { CALM_TRANSITION } from "@/lib/motion";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUp, Check, Lock, Megaphone, Star, Users } from "@/components/icons";
import { GuideMark } from "@/components/rewards/guide-mark";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { LoadError } from "@/components/load-error";
import { LeagueBadge } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { useLeague } from "@/lib/use-league";
import { LEAGUES } from "@/lib/rewards/engine";
import { DIAMOND, type Prize } from "@/lib/rewards/league-rules";
import { BANNERS, itemById } from "@/lib/rewards/catalog";
import { nameStyle } from "@/components/rewards/item-art";
import { Gem } from "@/components/rewards/art";
import { cn } from "@/lib/utils";

const SPRING = { ...CALM_TRANSITION } as const;

function useCountdown(endsAt: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!endsAt) return "";
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  return d > 0 ? `${d}d ${h}h left` : `${h}h left`;
}

export function LeagueTab() {
  const { league, error, retry, isLoading, join, leave } = useLeague(true);
  const left = useCountdown(league?.endsAt);
  if (error && !league) return <div className="reward-glass rounded-[26px] p-5"><LoadError title="League" retry={retry} embedded /></div>;
  if (isLoading && !league) return <div className="h-64 animate-pulse rounded-[26px] bg-overlay-hover" />;

  // ------------------------------------------------ not in a league yet
  if (!league?.joined) {
    return (
      <div className="reward-glass relative overflow-hidden rounded-[28px] p-6 sm:p-9">
        <div className="relative flex flex-col items-center gap-5 text-center">
          <div className="flex -space-x-4">
            {[3, 2, 4].map((i, n) => (
              <motion.span key={i} initial={{ opacity: 0, y: 12, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: n === 1 ? 1.15 : 1 }} transition={{ ...SPRING, delay: n * 0.08 }} className={n === 1 ? "z-10" : ""}>
                <LeagueBadge from={LEAGUES[i].from} to={LEAGUES[i].to} size={n === 1 ? 84 : 66} />
              </motion.span>
            ))}
          </div>
          <div>
            <h2 className="text-[24px] font-semibold tracking-[-0.035em] text-foreground">You opted out of leagues</h2>
            <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-foreground-muted">
              Compete with other students each week. Finish confirmed work to climb, move up a league, and keep going. It resets every Monday.
            </p>
          </div>
          <ul className="grid w-full max-w-md gap-2 text-left text-[14px] text-foreground-muted">
            {[
              "Only confirmed work counts: turned in on Canvas, or on paper. Ticking things off half done earns nothing here.",
              "You show up as your first name and last initial. You can leave any time and it's all removed.",
              "Top finishers move up a league; the bottom move down.",
            ].map((t) => (
              <li key={t} className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-success" weight="bold" />
                {t}
              </li>
            ))}
          </ul>
          <button onClick={() => void join()} className="glass-tint h-12 rounded-full px-8 text-[15px] font-semibold text-accent-foreground">
            Rejoin the league
          </button>
        </div>
      </div>
    );
  }

  // ------------------------------------------------ standings
  const t = LEAGUES[league.tier];
  const promoteLine = league.up;
  const demoteFrom = league.size - league.down;
  const me = league.standings.find((x) => x.you);
  const above = me ? league.standings.find((x) => x.rank === me.rank - 1) : null;
  const zoneGap = me && league.up > 0 && me.rank > promoteLine ? Math.max(1, (league.standings.find((x) => x.rank === promoteLine)?.xp ?? 0) - me.xp + 1) : null;
  const podium = league.standings.slice(0, 3);
  const inPromo = league.up > 0 && league.rank <= promoteLine && league.xp > 0;
  const inDemo = league.down > 0 && league.rank > demoteFrom;
  return (
    <>
      {league.last && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("flex items-center gap-3 rounded-[20px] px-4 py-3 text-[14px] font-semibold", league.last.result === "promoted" ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : league.last.result === "demoted" ? "bg-danger/10 text-danger" : "bg-overlay-hover text-foreground-muted")}>
          <span>{league.last.result === "promoted" ? "You moved up a league" : league.last.result === "demoted" ? "You moved down a league" : "You stayed in your league"} last week. You finished {league.last.rank} of {league.last.size} with {league.last.xp} XP{league.last.prize ? <> and won <b>{prizeText(league.last.prize)}</b></> : null}.</span>
        </motion.div>
      )}

      {/* Hero: your league, your place, and what it takes to move */}
      <section className="reward-glass reward-hero relative overflow-hidden rounded-[30px] p-5 sm:p-7" style={{ ["--hero" as string]: t.to }}>
        <div className="relative flex flex-wrap items-center gap-5">
          <LeagueBadge from={t.from} to={t.to} size={96} />
          <div className="min-w-[180px] flex-1">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-overlay-hover px-2.5 py-1 text-[12px] font-semibold">{left} · resets Monday</p>
            <h2 className="mt-2 text-[36px] font-bold leading-none tracking-[-0.04em]">{t.name} league</h2>
            <p className="mt-2 text-[15px] text-foreground-muted">
              {inPromo ? "You're in the promotion zone. Hold it until Monday." : inDemo ? "You're in the drop zone. A couple of turn-ins gets you out." : zoneGap ? `${zoneGap} XP more and you're in the promotion zone.` : above ? `${Math.max(1, above.xp - league.xp + 1)} XP to pass ${above.name}.` : league.rank === 1 ? "You're first. Stay ahead." : "Finish confirmed work to climb."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[18px] bg-overlay-hover px-4 py-3 text-center">
              <p className="text-[30px] font-bold leading-none tabular-nums">#{league.rank}</p>
              <p className="mt-1 text-[12px] font-semibold text-foreground-muted">of {league.size}</p>
            </div>
            <div className="rounded-[18px] bg-overlay-hover px-4 py-3 text-center">
              <p className="text-[30px] font-bold leading-none tabular-nums">{league.xp}</p>
              <p className="mt-1 text-[12px] font-semibold text-foreground-muted">League XP</p>
            </div>
          </div>
        </div>
        {league.ladder.length > 1 && (
          <ol className="relative mt-6 flex items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
            {league.ladder.map((l, i) => {
              const here = l.id === league.tier;
              const past = league.ladder.findIndex((x) => x.id === league.tier) > i;
              return (
                <li key={l.id} className="flex shrink-0 items-center gap-1">
                  {i > 0 && <span className={cn("h-0.5 w-5 rounded-full", past || here ? "bg-foreground/50" : "bg-border-strong")} />}
                  <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold", here ? "bg-foreground text-background" : past ? "bg-overlay-hover-strong text-foreground" : "bg-overlay-hover text-foreground-muted")}>
                    <span className="size-2.5 rounded-full" style={{ background: `linear-gradient(135deg, ${LEAGUES[l.id].from}, ${LEAGUES[l.id].to})` }} />
                    {l.name}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {league.prizes.length > 0 && <Prizes prizes={league.prizes} diamond={league.tier === DIAMOND} rank={league.rank} />}

      <GuideShouts />

      {/* Podium */}
      {podium.length >= 3 && podium[0].xp > 0 && (
        <section className="reward-glass rounded-[26px] px-4 pb-4 pt-5">
          <ol className="grid grid-cols-3 items-end gap-2">
            {[podium[1], podium[0], podium[2]].map((s) => {
              const place = s.rank;
              const h = place === 1 ? "h-24" : place === 2 ? "h-16" : "h-12";
              const c = place === 1 ? "#F5B700" : place === 2 ? "#A8B3C2" : "#C9793C";
              return (
                <li key={s.rank + s.name} className="flex flex-col items-center gap-2 text-center">
                  <span className="relative">
                    <RewardAvatar initials={s.name.slice(0, 1)} icon={s.look?.icon ?? null} frame={s.look?.frame ?? null} avatar={s.look?.avatar} className={place === 1 ? "size-16 text-[20px]" : "size-12 text-[15px]"} />
                    {s.look?.guide && <GuideMark tier={s.look.tier ?? "guide"} />}
                  </span>
                  <span className="min-w-0 max-w-full">
                    <span className={cn("block truncate text-[14px] font-semibold", s.you ? "text-accent" : "text-foreground")}>{s.you ? "You" : s.name}</span>
                    <span className="block text-[12px] tabular-nums text-foreground-muted">{s.xp} XP</span>
                  </span>
                  <span className={cn("grid w-full place-items-center rounded-t-[14px] text-[22px] font-bold text-white", h)} style={{ background: `linear-gradient(180deg, ${c}, color-mix(in srgb, ${c} 60%, #000))` }}>{place}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <ol className="reward-glass overflow-hidden rounded-[26px]">
        {league.standings.map((s, i) => {
          const promo = league.up > 0 && s.rank <= promoteLine && s.xp > 0;
          const demo = league.down > 0 && s.rank > demoteFrom;
          return (
            <motion.li
              key={s.rank + s.name}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ ...SPRING, delay: Math.min(i, 12) * 0.025 }}
              className={cn("relative", s.you && "bg-accent-soft")}
            >
              {i === 0 && league.up > 0 && <p className="flex items-center gap-1.5 bg-emerald-500/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300"><ArrowUp className="size-3" weight="bold" /> Promotion zone · top {league.up}</p>}
              {league.down > 0 && s.rank === demoteFrom + 1 && <p className="bg-danger/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-danger">Drop zone · bottom {league.down}</p>}
              <div className={cn("relative flex items-center gap-3.5 px-4 py-3 text-[14px]", i > 0 && !(league.down > 0 && s.rank === demoteFrom + 1) && "border-t border-border")} style={s.look?.banner && BANNERS[s.look.banner] ? { background: `linear-gradient(90deg, var(--surface) 0%, color-mix(in srgb, var(--surface) 70%, transparent) 38%, transparent 70%), ${BANNERS[s.look.banner]}` } : undefined}>
                <span className={cn("absolute inset-y-0 left-0 w-1", promo ? "bg-emerald-500" : demo ? "bg-danger/70" : "bg-transparent")} />
                <span className={cn("w-6 text-center text-[13px] font-bold tabular-nums", s.rank <= 3 ? "text-amber-700 dark:text-amber-300" : "text-foreground-muted")}>{s.rank}</span>
                <span className="relative shrink-0">
                  <RewardAvatar initials={s.name.slice(0, 1)} icon={s.look?.icon ?? null} frame={s.look?.frame ?? null} avatar={s.look?.avatar} className="size-9 text-[13px]" />
                  {s.look?.guide && <GuideMark tier={s.look.tier ?? "guide"} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("flex items-center gap-2 truncate font-semibold", s.you ? "text-accent" : "text-foreground")}>
                    <span className="truncate" style={nameStyle(s.look?.namestyle)}>{s.name}</span>
                    {s.you && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">You</span>}
                  </span>
                  {s.look?.title && <span className="block truncate text-[12px] font-semibold text-foreground-muted">{s.look.title}</span>}
                </span>
                <span className={cn("w-16 rounded-full text-right font-bold tabular-nums text-foreground", s.look?.banner && "bg-surface/85 px-2 py-0.5")}>{s.xp}</span>
              </div>
              {league.up > 0 && s.rank === promoteLine && i < league.standings.length - 1 && <span aria-hidden className="block h-0.5 bg-emerald-500/50" />}
            </motion.li>
          );
        })}
      </ol>
      {league.size < 6 && (
        <p className="glass-note flex items-center gap-2 text-[13px] text-foreground-muted">
          <Users className="size-4" /> It&apos;s quiet in here. Students show up as soon as they connect Canvas and use Docket.
        </p>
      )}
      <div className="glass-note flex flex-wrap items-center justify-between gap-3 text-[13px] text-foreground-muted">
        <span className="flex items-center gap-1.5">
          <Lock className="size-3.5" /> Shown as your first name and last initial. Only confirmed work counts.
        </span>
        <button onClick={() => void leave()} className="font-semibold text-foreground-muted underline-offset-2 hover:text-danger hover:underline">
          Leave the league
        </button>
      </div>
    </>
  );
}

/** One-line shouts that Docket Guides in this league posted this week. */
function GuideShouts() {
  const { data } = useSWR<{ shouts: { name: string; text: string; at: string; you: boolean }[] }>("/api/rewards/shouts", fetcher, { revalidateOnFocus: false });
  const shouts = data?.shouts ?? [];
  if (!shouts.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {shouts.map((s) => (
        <motion.div key={s.name + s.at} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="reward-glass flex items-start gap-3 rounded-[20px] px-4 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-amber-600 text-white">
            <Megaphone className="size-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-amber-700 dark:text-amber-300">
              <Star className="size-3" weight="bold" /> {s.you ? "Your shout" : `${s.name}, Docket Guide`}
            </span>
            <span className="block break-words text-[15px] font-medium text-foreground">{s.text}</span>
          </span>
        </motion.div>
      ))}
    </div>
  );
}

const prizeText = (p: Prize) =>
  [p.gems ? `${p.gems} gems` : "", ...p.items.map((id) => itemById(id)?.name ?? ""), p.freezes ? `${p.freezes} streak freeze${p.freezes === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ");

/** This week's prizes for the top three. In Diamond, first place is the big one. */
function Prizes({ prizes, diamond, rank }: { prizes: Prize[]; diamond: boolean; rank: number }) {
  const medal = ["#F5B700", "#A8B3C2", "#C9793C"];
  return (
    <div className={cn("reward-glass relative overflow-hidden rounded-[26px] p-5", diamond && "ring-2 ring-[#7DD3FC]/60")}>
      {diamond && <div aria-hidden className="pointer-events-none absolute -left-10 -top-16 size-56 rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle, #a5f3fc, transparent 70%)" }} />}
      <div className="relative flex items-baseline justify-between gap-3">
        <h3 className="text-[17px] font-bold tracking-[-0.02em] text-foreground">{diamond ? "Diamond: fight for first" : "This week's prizes"}</h3>
        <span className="text-[12px] text-foreground-muted">Paid when the week ends</span>
      </div>
      {diamond && <p className="relative mt-1 text-[13px] text-foreground-muted">You&apos;re in the top league. Win the week to become the Diamond champion.</p>}
      <ol className="relative mt-3 grid grid-cols-3 gap-2">
        {prizes.map((p, i) => (
          <li key={i} className={cn("flex flex-col items-center gap-1.5 rounded-[18px] px-2 py-3 text-center", rank === i + 1 ? "bg-accent-soft" : "bg-overlay-hover", diamond && i === 0 && "col-span-3 flex-row justify-center gap-4 py-4 text-left sm:col-span-1 sm:flex-col sm:text-center")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-bold text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.15)]" style={{ background: medal[i] }}>{i + 1}</span>
            <span className="min-w-0">
              <span className="flex items-center justify-center gap-1 text-[16px] font-bold tabular-nums text-foreground"><Gem className="size-4" />{p.gems}</span>
              {(p.items.length > 0 || p.freezes > 0) && <span className="mt-0.5 block text-[11px] font-semibold leading-snug text-foreground-muted">{[...p.items.map((id) => itemById(id)?.name ?? ""), p.freezes ? `${p.freezes} streak freeze${p.freezes === 1 ? "" : "s"}` : ""].filter(Boolean).join(" + ")}</span>}
              {rank === i + 1 && <span className="mt-0.5 block text-[11px] font-bold text-accent">That&apos;s you right now</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
