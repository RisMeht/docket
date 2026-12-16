"use client";
import { CALM_TRANSITION } from "@/lib/motion";
import { initialsOf } from "@/components/app-shell/monogram";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUp, Check, ChevronRight, Lock, Megaphone, Star, Users } from "@/components/icons";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PersonSheet } from "@/components/rewards/person-sheet";
import type { GlobalView, LeaguePeek, Standing } from "@/lib/rewards/league";
import { GuideMark } from "@/components/rewards/guide-mark";
import useSWR from "swr";
import { fetcher } from "@/lib/types";
import { LoadError } from "@/components/load-error";
import { LeagueBadge } from "@/components/rewards/art";
import { RewardAvatar } from "@/components/rewards/parts";
import { Fluent } from "@/components/rewards/fluent";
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
  const [person, setPerson] = useState<string | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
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
  // v2: tying the last student in the promotion zone is enough (ties move up together).
  const lastUp = [...league.standings].reverse().find((x) => x.zone === "up");
  const zoneGap = me && league.up > 0 && me.zone !== "up" && me.rank > promoteLine ? (lastUp && me.zone ? Math.max(1, lastUp.xp - me.xp) : Math.max(1, (league.standings.find((x) => x.rank === promoteLine)?.xp ?? 0) - me.xp + 1)) : null;
  const podium = league.standings.slice(0, 3);
  // Zones come from the server (ties share a place, zero XP never promotes).
  const inPromo = me?.zone ? me.zone === "up" : league.up > 0 && league.rank <= promoteLine && league.xp > 0;
  const inDemo = me?.zone ? me.zone === "down" : league.down > 0 && league.rank > demoteFrom;
  return (
    <>
      {league.last && <WeekResults week={league.week} last={league.last} tier={league.tier} />}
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
            <h2 className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{t.name} league</h2>
            <p className="mt-1.5 text-[13px] text-foreground-muted">Resets Monday · {left}</p>
            <p className="mt-2 text-[15px] text-foreground-muted">
              {inPromo ? "You're in the promotion zone. Hold it until Monday." : inDemo ? "You're in the drop zone. A couple of turn-ins gets you out." : zoneGap ? `${zoneGap} XP more and you're in the promotion zone.` : above ? `${Math.max(1, above.xp - league.xp + 1)} XP to pass ${above.name}.` : league.rank === 1 ? "You're first. Stay ahead." : "Finish confirmed work to climb."}
            </p>
          </div>
          <dl className="flex gap-6">
            <div><dd className="text-[28px] font-semibold leading-none tabular-nums">#{league.rank}</dd><dt className="mt-1 text-[12px] text-foreground-muted">of {league.size}</dt></div>
            <div><dd className="text-[28px] font-semibold leading-none tabular-nums">{league.xp}</dd><dt className="mt-1 text-[12px] text-foreground-muted">League XP</dt></div>
          </dl>
        </div>
        {league.prizes.length > 0 && (
          <div className="relative mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
            <span className="text-foreground-muted">{league.tier === DIAMOND ? "Win the week to be Diamond champion" : "Top three win"}</span>
            {league.prizes.map((p, i) => (
              <span key={i} className={cn("flex items-center gap-1.5 font-semibold tabular-nums", league.rank === i + 1 ? "text-accent" : "text-foreground")} title={prizeText(p)}>
                <Fluent name={["1st-place-medal", "2nd-place-medal", "3rd-place-medal"][i]} className="size-6" />
                <Gem className="size-4" />{p.gems}{p.items.length + (p.freezes ? 1 : 0) > 0 ? " +" : ""}
              </span>
            ))}
            <span className="text-[12px] text-foreground-muted">Paid when the week ends</span>
          </div>
        )}
        {league.ladder.length > 1 && (
          <ol className="relative mt-6 flex items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
            {league.ladder.map((l, i) => {
              const here = l.id === league.tier;
              const past = league.ladder.findIndex((x) => x.id === league.tier) > i;
              return (
                <li key={l.id} className="flex shrink-0 items-center gap-1">
                  {i > 0 && <span className={cn("h-0.5 w-5 rounded-full", past || here ? "bg-foreground/50" : "bg-border-strong")} />}
                  <button type="button" onClick={() => setPeek(l.id)} aria-label={here ? `${l.name}, your league` : `See the ${l.name} league`} className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold transition-[background-color,scale] active:scale-[0.96]", here ? "bg-foreground text-background" : past ? "bg-overlay-hover-strong text-foreground hover:bg-overlay-hover" : "bg-overlay-hover text-foreground-muted hover:bg-overlay-hover-strong hover:text-foreground")}>
                    <span className="size-2.5 rounded-full" style={{ background: `linear-gradient(135deg, ${LEAGUES[l.id].from}, ${LEAGUES[l.id].to})` }} />
                    {l.name}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {league.ladder.length > 1 && <p className="relative mt-2 text-[12px] text-foreground-muted">Tap a league to see who&apos;s on top this week.</p>}
      </section>


      <GlobalBoard onPerson={setPerson} />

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
                  <button type="button" disabled={s.you} onClick={() => setPerson(s.userId)} aria-label={s.you ? undefined : `Open ${s.name}'s profile`} className="relative rounded-full">
                    <RewardAvatar initials={initialsOf(s.name)} icon={s.look?.icon ?? null} frame={s.look?.frame ?? null} avatar={s.look?.avatar} className={place === 1 ? "size-16 text-[20px]" : "size-12 text-[15px]"} />
                    {s.look?.guide && <GuideMark tier={s.look.tier ?? "guide"} />}
                  </button>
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
          const promo = s.zone ? s.zone === "up" : league.up > 0 && s.rank <= promoteLine && s.xp > 0;
          const demo = s.zone ? s.zone === "down" : league.down > 0 && s.rank > demoteFrom;
          // Lines follow the zones, so ties that share a place sit on the right side.
          const zoneOf = (x: Standing | undefined) => (x ? (x.zone ?? (league.up > 0 && x.rank <= promoteLine && x.xp > 0 ? "up" : league.down > 0 && x.rank > demoteFrom ? "down" : "stay")) : null);
          const dropStart = demo && zoneOf(league.standings[i - 1]) !== "down";
          const promoEnd = promo && i < league.standings.length - 1 && zoneOf(league.standings[i + 1]) !== "up";
          return (
            <motion.li
              key={s.rank + s.name}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ ...SPRING, delay: Math.min(i, 12) * 0.025 }}
              className={cn("relative", s.you && "bg-accent-soft")}
            >
              {i === 0 && league.up > 0 && <p className="flex items-center gap-1.5 bg-emerald-500/10 px-4 py-1.5 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300"><ArrowUp className="size-3" weight="bold" /> Top {league.up} move up</p>}
              {dropStart && <p className="bg-danger/10 px-4 py-1.5 text-[12px] font-semibold text-danger">Bottom {league.down} move down</p>}
              <div role={s.you ? undefined : "button"} tabIndex={s.you ? undefined : 0} onClick={s.you ? undefined : () => setPerson(s.userId)} onKeyDown={s.you ? undefined : (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setPerson(s.userId))} aria-label={s.you ? undefined : `Open ${s.name}'s profile`} className={cn("relative flex items-center gap-3.5 px-4 py-3 text-[14px]", !s.you && "cursor-pointer hover:bg-overlay-hover", i > 0 && !dropStart && "border-t border-border")} style={s.look?.banner && BANNERS[s.look.banner] ? { background: `linear-gradient(90deg, var(--surface) 0%, color-mix(in srgb, var(--surface) 70%, transparent) 38%, transparent 70%), ${BANNERS[s.look.banner]}` } : undefined}>
                <span className={cn("absolute inset-y-0 left-0 w-1", promo ? "bg-emerald-500" : demo ? "bg-danger/70" : "bg-transparent")} />
                <span className={cn("w-6 text-center text-[13px] font-bold tabular-nums", s.rank <= 3 ? "text-amber-700 dark:text-amber-300" : "text-foreground-muted")}>{s.rank}</span>
                <span className="relative shrink-0">
                  <RewardAvatar initials={initialsOf(s.name)} icon={s.look?.icon ?? null} frame={s.look?.frame ?? null} avatar={s.look?.avatar} className="size-9 text-[13px]" />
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
              {promoEnd && <span aria-hidden className="block h-0.5 bg-emerald-500/50" />}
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
        <LeaveLeague onLeave={leave} />
      </div>
      <PeekSheet tier={peek} mine={league.tier} ladder={league.ladder} onTier={setPeek} onClose={() => setPeek(null)} onPerson={setPerson} />
      <PersonSheet userId={person} onClose={() => setPerson(null)} />
    </>
  );
}

/** Another league's top ten this week, with the ladder to step through. */
function PeekSheet({ tier, mine, ladder, onTier, onClose, onPerson }: { tier: number | null; mine: number; ladder: { id: number; name: string }[]; onTier: (t: number) => void; onClose: () => void; onPerson: (id: string) => void }) {
  const [shown, setShown] = useState<number>(mine);
  if (tier !== null && tier !== shown) setShown(tier);
  const { data, error } = useSWR<{ peek: LeaguePeek }>(tier !== null ? `/api/rewards/league?peek=${shown}` : null, fetcher, { revalidateOnFocus: false, dedupingInterval: 120_000, keepPreviousData: true });
  const v = data?.peek;
  const t = LEAGUES[shown];
  const at = ladder.findIndex((l) => l.id === shown);
  const rel = shown === mine ? "Your league" : at > ladder.findIndex((l) => l.id === mine) ? "Above you" : "Below you";
  return (
    <Dialog open={tier !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="sheet" className="max-w-[440px] overflow-hidden p-0">
        <div className="reward-hero relative flex items-center gap-4 px-5 pb-4 pt-6" style={{ ["--hero" as string]: t.to }}>
          <LeagueBadge from={t.from} to={t.to} size={64} />
          <div className="min-w-0 flex-1">
            <DialogTitle>{t.name} league</DialogTitle>
            <DialogDescription>{rel} · {v && v.tier === shown ? `${v.size} ${v.size === 1 ? "student" : "students"} this week` : "This week"}</DialogDescription>
          </div>
        </div>
        <div className="flex gap-1 overflow-x-auto px-5 pb-3 [scrollbar-width:none]">
          {ladder.map((l) => (
            <button key={l.id} type="button" onClick={() => onTier(l.id)} aria-pressed={l.id === shown} className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold transition-[background-color,scale] active:scale-[0.96]", l.id === shown ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
              <span className="size-2.5 rounded-full" style={{ background: `linear-gradient(135deg, ${LEAGUES[l.id].from}, ${LEAGUES[l.id].to})` }} />
              {l.name}
            </button>
          ))}
        </div>
        <div className="max-h-[min(60vh,480px)] overflow-y-auto px-3 pb-4">
          {error && !v ? (
            <p className="px-2 py-8 text-center text-[14px] text-foreground-muted">We couldn&apos;t load this league.</p>
          ) : !v || v.tier !== shown ? (
            <div className="flex flex-col gap-2 px-2">{[0, 1, 2, 3].map((i) => <span key={i} className="lg-skeleton h-12 rounded-[var(--r-md)]" />)}</div>
          ) : v.standings.length === 0 ? (
            <p className="px-2 py-8 text-center text-[14px] text-foreground-muted">No one is in {t.name} this week yet.</p>
          ) : (
            <ol className="flex flex-col">
              {v.standings.map((s) => <PeekRow key={s.userId} s={s} onOpen={() => onPerson(s.userId)} />)}
            </ol>
          )}
          {v && v.tier === shown && v.size > v.standings.length && <p className="px-2 pt-2 text-center text-[12px] text-foreground-muted">Showing the top {v.standings.length} across every {t.name} group.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** This week's top three across every league, and how last week ended. */
function GlobalBoard({ onPerson }: { onPerson: (id: string) => void }) {
  const { data } = useSWR<{ global: GlobalView }>("/api/rewards/league?global=1", fetcher, { revalidateOnFocus: false, dedupingInterval: 120_000 });
  const g = data?.global;
  if (!g) return null;
  const wonLast = g.last?.find((w) => w.you);
  const champ = g.last?.find((w) => w.rank === 1);
  const footer = [
    g.you && !g.top.some((s) => s.you) ? `You're #${g.you.rank} of ${g.size} this week.` : null,
    wonLast ? `Last week you were #${wonLast.rank}. ${wonLast.title} is yours in Style.` : champ ? `Last week's Weekly Champion: ${champ.name}.` : null,
  ].filter(Boolean);
  return (
    <section className="reward-glass flex flex-col gap-3 rounded-[26px] p-4 sm:p-5">
      <div className="px-1">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-foreground">Top of Docket</h2>
        <p className="mt-0.5 text-[13px] text-foreground-muted">This week across every league. First wins the Weekly Champion title and a frame, second and third get titles.</p>
      </div>
      {g.top.length ? (
        <ol className="-mx-1 flex flex-col">
          {g.top.map((s) => <PeekRow key={s.userId} s={s} onOpen={() => onPerson(s.userId)} />)}
        </ol>
      ) : (
        <p className="px-1 text-[14px] text-foreground-muted">No one has XP yet this week. Turn something in to be first.</p>
      )}
      {footer.length > 0 && <p className="t-num px-1 text-[13px] text-foreground-muted">{footer.join(" ")}</p>}
    </section>
  );
}

function PeekRow({ s, onOpen }: { s: Standing; onOpen: () => void }) {
  return (
    <li>
      <button type="button" disabled={s.you} onClick={onOpen} className={cn("flex w-full items-center gap-3 rounded-[var(--r-md)] px-2 py-2 text-left text-[14px]", s.you ? "bg-accent-soft" : "hover:bg-overlay-hover")}>
        <span className={cn("w-6 text-center text-[13px] font-bold tabular-nums", s.rank <= 3 ? "text-amber-700 dark:text-amber-300" : "text-foreground-muted")}>{s.rank}</span>
        <span className="relative shrink-0">
          <RewardAvatar initials={initialsOf(s.name)} icon={s.look?.icon ?? null} frame={s.look?.frame ?? null} avatar={s.look?.avatar} className="size-9 text-[13px]" />
          {s.look?.guide && <GuideMark tier={s.look.tier ?? "guide"} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate font-semibold", s.you ? "text-accent" : "text-foreground")} style={nameStyle(s.look?.namestyle)}>{s.you ? "You" : s.name}</span>
          {s.look?.title && <span className="block truncate text-[12px] font-semibold text-foreground-muted">{s.look.title}</span>}
        </span>
        <span className="t-num font-bold text-foreground">{s.xp}</span>
        {!s.you && <ChevronRight className="size-4 shrink-0 text-foreground-subtle" />}
      </button>
    </li>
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

/** The end-of-week results screen: once per week, the first time they open
 * the League after Monday's reset. */
function WeekResults({ week, last, tier }: { week: string; last: NonNullable<LeaguePeekLast>; tier: number }) {
  const key = `docket:league-results:${week}`;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }
    const id = setTimeout(() => setOpen(true), 400);
    return () => clearTimeout(id);
  }, [key]);
  const from = LEAGUES[last.tier];
  const title = last.result === "promoted" ? `Up to ${LEAGUES[tier]?.name ?? "a new league"}` : last.result === "demoted" ? `Back to ${LEAGUES[tier]?.name ?? "a new league"}` : "You held your league";
  const line = last.result === "promoted" ? `A top finish in ${from?.name ?? "your league"}. On to the next one.` : last.result === "demoted" ? "New week, fresh board. A few turn-ins and you're back." : `Safe in ${from?.name ?? "your league"}. The top finishers move up next Monday.`;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm text-center">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="mx-auto mt-2 grid size-20 place-items-center">
          <LeagueBadge from={LEAGUES[tier].from} to={LEAGUES[tier].to} size={80} />
        </motion.div>
        <DialogTitle className="mt-2 text-[22px] font-semibold tracking-[-0.02em]">{title}</DialogTitle>
        <DialogDescription className="text-[14px] text-foreground-muted">{line}</DialogDescription>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[["Place", `${last.rank} of ${last.size}`], ["League XP", last.xp.toLocaleString()], ["Prize", last.prize ? prizeText(last.prize) : "None"]].map(([k, v]) => (
            <div key={k} className="rounded-[14px] bg-overlay-hover px-2 py-2.5">
              <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-foreground-muted">{k}</dt>
              <dd className="mt-0.5 truncate text-[14px] font-semibold tabular-nums text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
        <button type="button" onClick={() => setOpen(false)} className="rw-btn mt-4 h-11 w-full text-[15px]">See this week</button>
      </DialogContent>
    </Dialog>
  );
}
type LeaguePeekLast = import("@/lib/rewards/league-rules").LastWeek;

/** Leaving clears this week's place on the board, so it asks once, right
 * where you tapped (no extra window). */
function LeaveLeague({ onLeave }: { onLeave: () => Promise<unknown> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();
  const swap = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 } };
  return (
    <AnimatePresence mode="wait" initial={false}>
      {asking ? (
        <motion.span key="ask" {...swap} transition={{ duration: 0.16 }} className="flex flex-wrap items-center gap-x-3 gap-y-1.5" role="group" aria-label="Leave the league?">
          <span className="text-foreground">Leave? Your place this week is removed. You can join again any time.</span>
          <span className="flex items-center gap-1.5">
            <button type="button" autoFocus onClick={() => setAsking(false)} className="glass-control h-8 rounded-full px-3 font-semibold text-foreground">
              Stay
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try { await onLeave(); } finally { setBusy(false); setAsking(false); }
              }}
              className="h-8 rounded-full bg-danger/12 px-3 font-semibold text-danger transition-[scale] active:scale-[0.97] disabled:opacity-60"
            >
              {busy ? "Leaving…" : "Leave"}
            </button>
          </span>
        </motion.span>
      ) : (
        <motion.button key="leave" {...swap} transition={{ duration: 0.16 }} type="button" onClick={() => setAsking(true)} className="font-semibold text-foreground-muted underline-offset-2 hover:text-danger hover:underline">
          Leave the league
        </motion.button>
      )}
    </AnimatePresence>
  );
}
