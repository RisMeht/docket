"use client";

import { DateTime } from "luxon";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronRight, Zap } from "@/components/icons";
import { Flame, Gem, LeagueBadge, Medal, tierFor } from "@/components/rewards/art";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { Fluent } from "@/components/rewards/fluent";
import { Pet } from "@/components/rewards/pet";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLeague } from "@/lib/use-league";
import { LEAGUES, RULES } from "@/lib/rewards/engine";
import { BANNERS, itemById } from "@/lib/rewards/catalog";
import { GlowLight } from "@/components/rewards/glow-light";
import { nameStyle } from "@/components/rewards/item-art";
import { moodFor, stageFor } from "@/lib/rewards/pets";
import type { useRewards } from "@/lib/use-rewards";
import { CALM_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Loadout } from "@/components/rewards/collection";

/*
 * Shared Rewards pieces (bars, quest rings, the footer, How XP works) and
 * the You page. Progress lives in progress.tsx.
 */

type R = ReturnType<typeof useRewards>;
export type Go = (tab: string) => void;

// ------------------------------------------------------------ primitives

/** A treasure chest (our own drawing). Opens when the quest is done. */
/** A quest's reward: a wrapped gift, opened (a party popper) once it's done. */
export function Chest({ open = false, className }: { open?: boolean; className?: string }) {
  return <Fluent name={open ? "party-popper" : "wrapped-gift"} className={cn("shrink-0", !open && "opacity-90", className)} />;
}

/** A rounded progress bar in the accent, with an optional label beside it. */
export function Bar({ value, label, color, className, tall = true }: { value: number; label?: string; color?: string; className?: string; tall?: boolean }) {
  const reduce = useReducedMotion();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className={cn("rw-bar min-w-0 flex-1", tall ? "h-2.5" : "h-1.5")} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
        <motion.span className="rw-bar-fill" style={color ? { background: color } : undefined} initial={reduce ? false : { width: 0 }} animate={{ width: `${pct > 0 ? Math.max(4, pct * 100) : 0}%` }} transition={{ duration: 0.7, ease: CALM_EASE }} />
      </div>
      {label && <span className="shrink-0 text-[12px] font-semibold tabular-nums text-foreground-muted">{label}</span>}
    </div>
  );
}

/** A bordered card with a bold title and an uppercase link on the right. */
export function Card({ title, action, onAction, children, className, extra }: { title?: React.ReactNode; action?: string; onAction?: () => void; children: React.ReactNode; className?: string; extra?: React.ReactNode }) {
  return (
    <section className={cn("glass rw-card p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
          {extra}
          {action && onAction && (
            <button type="button" onClick={onAction} className="hover-surface -mr-2 flex h-8 shrink-0 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">
              {action}
              <ChevronRight className="size-3.5" />
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

export function hoursLeft() {
  const now = DateTime.now();
  const h = Math.ceil(now.endOf("day").diff(now, "hours").hours);
  return h <= 1 ? "Under an hour" : `${h} hours`;
}

/** A quest's progress as a ring that fills; a check when it's done. */
export function QuestRing({ value, done, size = 40 }: { value: number; done: boolean; size?: number }) {
  const sw = size / 9, r = (size - sw) / 2, c = 2 * Math.PI * r;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill={done ? "var(--success)" : "none"} stroke="var(--overlay-hover-strong)" strokeWidth={done ? 0 : sw} />
        {!done && <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={sw} strokeLinecap="round" strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - Math.max(0.02, value)) }} transition={{ duration: 0.7, ease: CALM_EASE }} />}
      </svg>
      {done ? <Check className="absolute size-[45%] text-white" weight="bold" /> : <span className="absolute text-[11px] font-semibold tabular-nums text-foreground-muted" style={{ fontSize: size * 0.27 }}>{Math.round(value * 100)}</span>}
    </span>
  );
}

/** The small print at the bottom of the rail. */
export function RailFooter({ openHow, openPrefs, turnOff, go }: { openHow: () => void; openPrefs: () => void; turnOff: () => void; go: Go }) {
  const link = "hover-surface rounded-full px-2.5 py-1.5 text-[13px] font-semibold text-foreground-muted hover:text-foreground";
  return (
    <nav aria-label="Rewards help" className="glass rw-card flex flex-wrap justify-center gap-0.5 p-1.5">
      <button type="button" onClick={openHow} className={link}>How XP works</button>
      <button type="button" onClick={openPrefs} className={link}>Settings</button>
      <button type="button" onClick={() => go("guide")} className={link}>Docket Guides</button>
      <button type="button" onClick={turnOff} className={link}>Turn off Rewards</button>
    </nav>
  );
}

export function RushBanner({ r }: { r: R }) {
  const now = Date.now();
  const active = (r.prefs.boosts ?? []).find((b) => Date.parse(b.end) > now);
  if (!active) return null;
  const mins = Math.max(1, Math.round((Date.parse(active.end) - now) / 60_000));
  return (
    <div className="glass rw-card flex items-center gap-3 px-4 py-3">
      <Gem className="size-7 shrink-0" />
      <p className="min-w-0 flex-1 text-[14px] text-foreground"><b>Gem Rush is on.</b> Everything you finish pays double gems for {mins >= 60 ? `about ${Math.round(mins / 60)} more hour${mins >= 90 ? "s" : ""}` : `${mins} more minutes`}.</p>
    </div>
  );
}

// ------------------------------------------------------------ You

export function YouPage({ r, go, name, initials }: { r: R; go: Go; name: string; initials: string }) {
  const p = r.progress!;
  const eq = r.equipped;
  const { league } = useLeague(true);
  const tier = league?.joined ? LEAGUES[league.tier] ?? null : null;
  const earned = p.badges.filter((b) => b.earned).length;
  const pins = (r.prefs.showcase ?? []).map((id) => p.badges.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => !!b);
  const owned = r.state!.unlocked.length;
  const titleName = eq.title ? itemById(eq.title)?.name : p.levelTitle;

  const stats: { icon: React.ReactNode; value: React.ReactNode; label: string; onClick: () => void }[] = [
    { icon: <Flame state={p.streak ? "lit" : "out"} className="h-6 w-[18px]" />, value: p.streak, label: "Day streak", onClick: () => go("overview") },
    { icon: <Zap className="size-5 text-accent" weight="bold" />, value: p.earned.toLocaleString(), label: "Total XP", onClick: () => go("history") },
    { icon: <LeagueBadge from={(tier ?? LEAGUES[0]).from} to={(tier ?? LEAGUES[0]).to} size={26} />, value: tier ? tier.name : "None", label: "League", onClick: () => go("league") },
    { icon: <Medal id="profile-stat" tier="gold" earned size={26} />, value: earned, label: "Awards", onClick: () => go("badges") },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* You, the way a friend sees you. */}
      <section className="glass rw-card relative isolate overflow-hidden">
        {eq.glow && <GlowLight id={eq.glow} />}
        <span aria-hidden className="absolute inset-x-0 top-0 h-[96px] opacity-90" style={{ background: eq.banner ? BANNERS[eq.banner] : "linear-gradient(135deg, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%)" }} />
        <div className="relative grid gap-5 p-5 pt-10 sm:p-6 sm:pt-12 @min-[44rem]/rw:grid-cols-[200px_minmax(0,1fr)] @min-[44rem]/rw:items-end">
          <div className="relative mx-auto w-full max-w-[200px]">
            <button type="button" onClick={() => go("avatar")} className="rw-portrait group block w-full overflow-hidden rounded-[30px]" aria-label="Dress your avatar">
              <AvatarArt config={r.avatar} className={cn("aspect-square w-full transition-transform duration-500 group-hover:scale-[1.04]", !r.avatar && "opacity-60 grayscale")} />
            </button>
            {eq.pet && <Pet id={eq.pet} stage={stageFor(Math.max(0, p.earned - (r.prefs.pets?.[eq.pet] ?? p.earned))).stage} mood={moodFor(p.streak, p.streakAtRisk)} className="absolute -bottom-3 -right-3 size-16" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-[30px] font-semibold leading-tight tracking-[-0.035em] text-foreground" style={nameStyle(eq.namestyle)}>{name || "You"}</h2>
                <p className="text-[15px] text-foreground-muted">{titleName} · Level {p.level}</p>
                <p className="mt-0.5 text-[13px] text-foreground-subtle">Since {DateTime.fromISO(r.state!.startedAt).toFormat("LLLL yyyy")} · {owned} {owned === 1 ? "piece" : "pieces"}</p>
              </div>
              <button type="button" onClick={() => go("avatar")} className="rw-btn h-10 px-4 text-[14px]">{r.avatar ? "Edit avatar" : "Make avatar"}</button>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-2 @min-[52rem]/rw:grid-cols-4">
              {stats.map((st) => (
                <button key={st.label} type="button" onClick={st.onClick} className="rw-stat flex items-center gap-3 rounded-[18px] px-3.5 py-3 text-left">
                  <span className="grid size-7 shrink-0 place-items-center">{st.icon}</span>
                  <span className="min-w-0">
                    <dd className="truncate text-[18px] font-semibold leading-tight tabular-nums text-foreground">{st.value}</dd>
                    <dt className="truncate text-[12px] text-foreground-muted">{st.label}</dt>
                  </span>
                </button>
              ))}
            </dl>
            <div className="mt-4 flex items-center gap-2">
              <span className="shrink-0 text-[13px] font-semibold text-foreground-muted">Pinned</span>
              {[0, 1, 2].map((n) =>
                pins[n] ? (
                  <span key={n} title={pins[n].name}><Medal id={pins[n].id} tier={tierFor(pins[n].bonus)} earned size={36} /></span>
                ) : (
                  <button key={n} type="button" onClick={() => go("badges")} aria-label="Pin an award" className="grid size-9 place-items-center rounded-full border border-dashed border-[var(--hairline-strong,var(--border))] text-[16px] text-foreground-subtle hover:text-foreground">+</button>
                ),
              )}
            </div>
          </div>
        </div>
      </section>

      <Loadout r={r} initials={initials} goShop={() => go("shop")} />

      <nav aria-label="More about you" className="glass rw-card overflow-hidden p-1.5">
        {[
          { tab: "locker", title: "Collection", detail: `${owned} owned · sets and every piece there is`, art: <Fluent name="card-file-box" className="size-7" /> },
          { tab: "badges", title: "Awards", detail: `${earned} of ${p.badges.length} earned`, art: <Medal id="nav-awards" tier="gold" earned size={30} /> },
          { tab: "history", title: "XP history", detail: `${p.earned.toLocaleString()} XP earned`, art: <Zap className="size-6 text-accent" weight="bold" /> },
          { tab: "guide", title: "Docket Guides", detail: "Help others plan and earn perks", art: <Fluent name="glowing-star" className="size-7" /> },
        ].map((row, i) => (
          <button key={row.tab} type="button" onClick={() => go(row.tab)} className={cn("hover-surface group flex w-full items-center gap-3.5 rounded-[18px] px-3 py-3 text-left", i > 0 && "rw-sep")}>
            <span className="grid size-9 shrink-0 place-items-center">{row.art}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-foreground">{row.title}</span>
              <span className="block truncate text-[13px] text-foreground-muted">{row.detail}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </nav>
    </div>
  );
}

// ------------------------------------------------------------ How XP works

export function HowXp({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogTitle>How XP works</DialogTitle>
        <DialogDescription>XP counts what you actually finish. Undoing something takes its XP back.</DialogDescription>
        <ul className="mt-3 flex flex-col">
          {[
            ["Finish an assignment", "Each class is worth about the same each week, shared out by size"],
            ["On time or early", `+${Math.round(RULES.fair.onTime * 100)}% on time, up to +${Math.round(RULES.fair.earlyThreeDays * 100)}% three days early`],
            ["Late work", `Still pays ${Math.round(RULES.fair.late * 100)}%`],
            ["Finish a task", `${RULES.taskBase} XP, more for steps and focus`],
            ["Keep a streak", `Up to +${RULES.fair.streakPer * RULES.fair.streakMaxDays} a day. A day you're caught up on never breaks it`],
            ["Clear a day", `+${RULES.fair.clearTheDay} when everything due is done`],
            ["Clean week", `+${RULES.fair.cleanWeek} for a week with nothing missed`],
            ["Quests", `+${RULES.questXp} each, +${RULES.allQuestsXp} for all three`],
          ].map(([a, b], i) => (
            <li key={a} className={cn("flex items-baseline justify-between gap-4 py-2.5 text-[14px]", i > 0 && "border-t border-border")}>
              <span className="shrink-0 font-semibold text-foreground">{a}</span>
              <span className="text-right text-foreground-muted">{b}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-foreground-muted">A class that gives lots of small assignments isn&apos;t worth more than one that gives a few big ones. Paper and Canvas work count the same. Gems are earned alongside XP and spent in the Shop. Nothing in Rewards changes your grades.</p>
      </DialogContent>
    </Dialog>
  );
}

