"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Crown, Flag, Gift, Heart, Lightbulb, Lock, Megaphone, Play, Search, Send, Sparkles, Star, Users, Zap } from "@/components/icons";
import { Crystal, Flame, Gem, Medal } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { GuideCrest, GuidePass } from "@/components/rewards/guide-crest";
import { TIER_LOOK } from "@/components/rewards/guide-mark";
import { LoadError } from "@/components/load-error";
import { PageHeading } from "@/components/page-heading";
import { Collapse } from "@/components/motion/presence";
import { useMe } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { cn } from "@/lib/utils";
import { fetcher } from "@/lib/types";
import { GUIDE_TIERS, OG_SEATS, TIERS, lootLabel, perksFor, tierRank, yearlyGems, type GuideTier, type Milestone, type Mission, type Path, type Standing } from "@/lib/guide-tiers";
import { FLAME_SKINS, GLOWS, SHOP, SLOT_KIND, currentDrop, dropEnd, dropStart, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { ItemArt, fillsStage, rarityClass } from "@/components/rewards/item-art";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";

type Data = {
  tier: GuideTier;
  since: string;
  tierSince: string;
  memberNo: number;
  canShout: boolean;
  canVote: boolean;
  week: string;
  stipend: { claimed: boolean; amount: number };
  chest: { claimed: boolean; amount: number; base: number; ready: boolean };
  loot: { chance: number; odds: Record<string, number> };
  early: number;
  streak: { current: number; next: number; boost: number; best: number; steps: { weeks: number; boost: number }[] };
  standing: { level: Standing; weeks: number };
  season: { name: string; item: string; ends: string; chests: number; need: number } | null;
  gifts: { per: number; left: number; given: string[]; total: number };
  missions: Mission[];
  path: Path;
  ogOpen: number;
  kudos: { left: number; per: number; gems: number; given: string[]; total: number; messages: string[]; group: { userId: string; name: string }[] };
  nominate: { per: number; left: number; reasons: string[]; given: { id: string; name: string; reason: string }[]; group: { userId: string; name: string }[] };
  shout: string | null;
  ideas: number;
  ideaList: { id: string; text: string; at: string; fixed: boolean }[];
  stats: { days: number; kudosGiven: number; ideas: number; fixed: number; weeksAsGuide: number; chests: number; nominated: number };
  milestones: Milestone[];
  poll: { id: string; question: string; options: string[]; open: boolean; myVote: number | null; tally: number[] | null; voters: number } | null;
};

type Wall = { founder: string; og: string[]; counts: Record<GuideTier, number>; students?: number; path: Path };
type Person = { userId: string; name: string; guide?: boolean };

async function act(body: unknown) {
  const res = await fetch("/api/guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error ?? "That didn't work");
  return out;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

function Card({ title, icon, hint, children, className, tier }: { title: string; icon: React.ReactNode; hint?: string; children: React.ReactNode; className?: string; tier?: GuideTier }) {
  return (
    <section className={cn("glass relative overflow-hidden rounded-[var(--radius-xl)] p-5", className)}>
      <div className="mb-4 flex items-center gap-2.5">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-overlay-hover", TIER_LOOK[tier ?? "guide"].text)}>{icon}</span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">{title}</h2>
          {hint && <p className="text-[13px] leading-snug text-foreground-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Locked({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-[14px] bg-overlay-hover px-3.5 py-3 text-[14px] text-foreground-muted">
      <Lock className="mt-0.5 size-4 shrink-0 text-foreground-subtle" />
      {children}
    </p>
  );
}

function Bar({ have, need, tier, className }: { have: number; need: number; tier: GuideTier; className?: string }) {
  const p = Math.min(1, need ? have / need : 0);
  return (
    <span className={cn("block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong", className)}>
      <motion.span className={cn("block h-full rounded-full", p >= 1 ? "bg-success" : TIER_LOOK[tier].dot)} initial={{ width: 0 }} animate={{ width: `${p * 100}%` }} transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }} />
    </span>
  );
}

/* -------------------------------------------------------- People picker
   Anyone on Docket, by name. Your league shows first so there's always
   someone to pick without typing. */

function PeoplePicker({ suggestions, action, filter, empty }: { suggestions: Person[]; action: (p: Person) => React.ReactNode; filter?: (p: Person) => boolean; empty: string }) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);
  const searching = term.length >= 2;
  const { data, isLoading } = useSWR<{ people: Person[] }>(searching ? `/api/guide/people?q=${encodeURIComponent(term)}` : null, fetcher, { keepPreviousData: true, revalidateOnFocus: false });
  const list = (searching ? (data?.people ?? []) : suggestions).filter((p) => !filter || filter(p));
  return (
    <div>
      <label className="glass-field mb-2 flex h-10 items-center gap-2 rounded-full px-3.5">
        <Search className="size-4 shrink-0 text-foreground-subtle" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search anyone on Docket" aria-label="Search anyone on Docket" autoComplete="off" spellCheck={false} className="min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-foreground-subtle sm:text-[14px]" />
      </label>
      <p className="mb-2 px-1 text-[12px] font-semibold text-foreground-subtle">{searching ? (isLoading && !data ? "Searching" : `${list.length ? "Results" : "Nobody by that name"}`) : "From your league"}</p>
      {list.length === 0 && !searching ? (
        <p className="px-1 text-[14px] text-foreground-muted">{empty}</p>
      ) : (
        <ul className="grid max-h-64 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {list.slice(0, 30).map((m) => (
            <li key={m.userId} className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-[12px] font-semibold text-foreground-muted">{m.name.slice(0, 1)}</span>
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{m.name}</span>
              {action(m)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------- Streak and standing */

function StreakRow({ data, tier }: { data: Data; tier: GuideTier }) {
  const { streak, standing } = data;
  const nextStep = streak.steps.find((x) => x.weeks > streak.next);
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex items-center gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-3">
        <span className="shrink-0" style={{ ["--fl-c" as string]: "#fbbf24", ["--fl-b" as string]: "#f97316", ["--fl-a" as string]: "#fde68a", ["--fl-end" as string]: "#ef4444" }}>
          <Flame state={streak.current > 0 ? "lit" : "out"} className="h-8 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-foreground">
            {streak.current > 0 ? `${plural(streak.current, "week")} in a row` : "Start a chest streak"}
            {streak.boost > 1 && <span className={cn("ml-2 rounded-full px-2 py-0.5 text-[12px] text-white", TIER_LOOK[tier].dot)}>×{streak.boost} chest</span>}
          </span>
          <span className="block text-[12px] leading-snug text-foreground-muted">
            {nextStep ? `Reach ${nextStep.weeks} weeks in a row and every chest is worth ×${nextStep.boost}.` : "Your chest is at double. Keep the streak to keep it there."} Miss a week and it starts over.
          </span>
        </span>
      </div>
      {standing.level !== "good" && (
        <p className={cn("flex items-start gap-2 rounded-[14px] px-3.5 py-2.5 text-[13px] leading-snug", standing.level === "at-risk" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning")}>
          <AlertTriangle className="mt-0.5 size-4 shrink-0" weight="bold" />
          {standing.level === "at-risk"
            ? `No chest in ${plural(standing.weeks, "week")}. Guides who slip are reviewed by Rishaan and can lose their crest. Finish this week's missions to stay.`
            : "You missed last week's chest. Open this one to stay in good standing."}
        </p>
      )}
    </div>
  );
}

function SeasonCard({ season, tier }: { season: NonNullable<Data["season"]>; tier: GuideTier }) {
  const done = season.chests >= season.need;
  const ends = DateTime.fromISO(season.ends).minus({ days: 1 }).toFormat("LLL d");
  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5">
      <span aria-hidden className="guide-pass-holo pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative flex flex-wrap items-center gap-4">
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-[16px] text-white", TIER_LOOK[tier].dot)}>
          <Sparkles className="size-6" weight="bold" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Limited, this season only</p>
          <h2 className="text-[17px] font-semibold tracking-tight text-foreground">The {season.name} Guide title</h2>
          <p className="text-[13px] leading-snug text-foreground-muted">
            {done ? `It's yours. Nobody can earn it after ${ends}.` : `Open ${plural(season.need, "weekly chest")} before ${ends}. After that it's gone for good, for everyone.`}
          </p>
        </div>
        <span className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold tabular-nums", done ? "bg-success-soft text-success" : "bg-overlay-hover text-foreground")}>
          {done ? "Earned" : `${season.chests}/${season.need} chests`}
        </span>
      </div>
      {!done && <Bar have={season.chests} need={season.need} tier={tier} className="relative mt-4" />}
    </section>
  );
}

/* ---------------------------------------------------------------- Path */

function PathCard({ path, tier, ogOpen }: { path: Path; tier: GuideTier | null; ogOpen?: number }) {
  if (!path) {
    return (
      <section className="glass flex items-center gap-4 rounded-[var(--radius-xl)] p-5">
        <GuideCrest tier="og" size={52} />
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">You&apos;re at the top</h2>
          <p className="text-[14px] text-foreground-muted">One of {OG_SEATS} OG Guides. Keep showing up and keep the seat.</p>
        </div>
      </section>
    );
  }
  const to = path.to;
  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5">
      <div className="flex flex-wrap items-center gap-4">
        <GuideCrest tier={to} size={52} still={!path.ready} className={cn(!path.ready && "opacity-80 saturate-[0.6]")} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">Your path to {TIERS[to].name}</h2>
          <p className="text-[13px] leading-snug text-foreground-muted">
            {path.ready
              ? to === "og" && ogOpen === 0
                ? "You've hit every mark. All 3 OG seats are full right now, so you're first in line when one opens."
                : "You've hit every mark, so you're on Docket's shortlist. Rishaan picks from it."
              : `${tier ? "" : "Guides are picked, never applied for. "}Hit these and you land on Docket's shortlist.`}
          </p>
        </div>
        {path.ready && <span className="flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-[13px] font-semibold text-success"><Check className="size-4" weight="bold" /> On the shortlist</span>}
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {path.steps.map((s) => (
          <li key={s.label} className="rounded-[14px] bg-overlay-hover px-3.5 py-3">
            <p className="flex items-baseline justify-between gap-2 text-[13px] text-foreground-muted">
              <span>{s.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-foreground">
                {Math.min(s.have, s.need)}/{s.need}
              </span>
            </p>
            <Bar have={s.have} need={s.need} tier={to} className="mt-2" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------- Tiers and wall */

function TierLadder({ current }: { current: GuideTier | null }) {
  return (
    <ol className="grid gap-3 md:grid-cols-3">
      {GUIDE_TIERS.map((t) => {
        const mine = current === t;
        return (
          <li key={t} className={cn("glass relative flex flex-col rounded-[var(--radius-xl)] p-5", mine && "ring-2 ring-accent/50")}>
            <div className="flex items-center gap-3">
              <GuideCrest tier={t} size={44} still />
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
                  {TIERS[t].name}
                  {mine && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">You</span>}
                </p>
                <p className="text-[13px] leading-snug text-foreground-muted">{TIERS[t].who}</p>
              </div>
            </div>
            <ul className="mt-4 flex flex-col gap-1.5">
              {perksFor(t).map((p) => (
                <li key={p} className="flex gap-2 text-[13px] leading-snug text-foreground">
                  {tierRank(current) >= tierRank(t) ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" weight="bold" /> : <Lock className="mt-0.5 size-3.5 shrink-0 text-foreground-subtle" />}
                  {p}
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

function OgWall({ wall }: { wall: Wall | undefined }) {
  const seats = Array.from({ length: OG_SEATS }, (_, i) => wall?.og[i] ?? null);
  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5">
      <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle, #a855f7, transparent 65%)" }} />
      <div className="relative mb-4 flex items-center gap-2.5">
        <span className={cn("flex size-9 items-center justify-center rounded-[12px] bg-overlay-hover", TIER_LOOK.og.text)}>
          <Crown className="size-4" weight="bold" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">The OG wall</h2>
          <p className="text-[13px] text-foreground-muted">{OG_SEATS} seats, next to the person who made Docket</p>
        </div>
      </div>
      <ul className="relative grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <li className="flex items-center gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-foreground text-[15px] font-semibold text-background">{(wall?.founder ?? "R").slice(0, 1)}</span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold text-foreground">{wall?.founder ?? "Rishaan"}</span>
            <span className="block text-[12px] text-foreground-muted">Made Docket</span>
          </span>
        </li>
        {seats.map((name, i) => (
          <li key={i} className={cn("flex items-center gap-3 rounded-[16px] px-3.5 py-3", name ? "bg-overlay-hover" : "border border-dashed border-border")}>
            {name ? <GuideCrest tier="og" size={40} still /> : <span className="grid size-10 shrink-0 place-items-center rounded-full text-foreground-subtle"><Crown className="size-5" /></span>}
            <span className="min-w-0">
              <span className={cn("block truncate text-[15px] font-semibold", name ? "text-foreground" : "text-foreground-subtle")}>{name ?? "Open seat"}</span>
              <span className="block text-[12px] text-foreground-muted">{name ? `OG seat ${i + 1}` : "Picked by Docket"}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LockedShelf() {
  const items = SHOP.filter((i) => i.guideOnly && (i.kind === "icon" || i.kind === "frame" || i.kind === "flame"));
  return (
    <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-[12px] bg-overlay-hover text-foreground-muted"><Lock className="size-4" weight="bold" /></span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold tracking-tight text-foreground">Not for sale</h2>
          <p className="text-[13px] text-foreground-muted">{plural(SHOP.filter((i) => i.guideOnly).length, "item")} no amount of gems can buy. Only Guides wear them.</p>
        </div>
      </div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
        {items.map((item) => {
          let art: React.ReactNode;
          if (item.kind === "icon") art = <span className="block size-12"><IconTile id={item.id} /></span>;
          else if (item.kind === "frame") art = <RewardAvatar initials="?" icon={null} frame={item.id} className="size-12" />;
          else {
            const k = FLAME_SKINS[item.id];
            art = <span style={{ ["--fl-c" as string]: k.c, ["--fl-b" as string]: k.b, ["--fl-a" as string]: k.a, ["--fl-end" as string]: k.end }}><Flame className="h-12 w-9" /></span>;
          }
          return (
            <li key={item.id} className="relative grid h-20 place-items-center rounded-[14px] bg-overlay-hover" title={`${item.name}: ${TIERS[item.guideTier ?? "guide"].name}s only`}>
              <span className="opacity-90">{art}</span>
              <span className="absolute bottom-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-surface text-foreground-subtle shadow-sm"><Lock className="size-3" weight="bold" /></span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function NotAGuide({ embedded }: { embedded: boolean }) {
  const { data: wall } = useSWR<Wall>("/api/guide/wall", fetcher, { revalidateOnFocus: false });
  const guides = wall ? wall.counts.rising + wall.counts.guide + wall.counts.og : 0;
  const oneIn = wall?.students && guides ? Math.max(2, Math.round(wall.students / guides)) : null;
  const fmt = (n: number) => n.toLocaleString("en-US");
  return (
    <div className={embedded ? "w-full" : "mx-auto w-full max-w-[1080px] px-4 pb-12 pt-6 md:px-8 md:pt-8"}>
      <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] px-6 py-8 text-center sm:py-12">
        <span aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle, #f5c451, transparent 65%)" }} />
        <span aria-hidden className="pointer-events-none absolute -bottom-28 -right-20 size-80 rounded-full opacity-40 blur-3xl" style={{ background: "radial-gradient(circle, #a855f7, transparent 65%)" }} />
        <div className="relative mx-auto flex w-fit items-end gap-3">
          <GuideCrest tier="rising" size={56} />
          <GuideCrest tier="og" size={84} />
          <GuideCrest tier="guide" size={56} />
        </div>
        <p className="relative mt-5 text-[12px] font-semibold uppercase tracking-[0.12em] text-foreground-muted">Invite only</p>
        <h1 className="relative mt-1 text-[30px] font-semibold tracking-tight text-foreground sm:text-[40px]">Docket Guides</h1>
        <p className="relative mx-auto mt-2 max-w-[48ch] text-[15px] leading-snug text-foreground-muted">
          Hand-picked by Rishaan. You can&apos;t apply and you can&apos;t buy it. You earn it by showing up, and you keep it by showing up.
        </p>
        {wall && (
          <div className="relative mx-auto mt-6 grid max-w-[520px] grid-cols-3 divide-x divide-border rounded-[18px] bg-overlay-hover py-3">
            <div className="px-2">
              <p className="text-[22px] font-semibold tabular-nums text-foreground">{guides}</p>
              <p className="text-[12px] text-foreground-muted">{guides === 1 ? "Guide" : "Guides"} right now</p>
            </div>
            <div className="px-2">
              <p className="text-[22px] font-semibold tabular-nums text-foreground">{oneIn ? `1 in ${oneIn}` : "Rare"}</p>
              <p className="text-[12px] text-foreground-muted">students</p>
            </div>
            <div className="px-2">
              <p className="text-[22px] font-semibold tabular-nums text-foreground">{wall.counts.og}/{OG_SEATS}</p>
              <p className="text-[12px] text-foreground-muted">OG seats taken</p>
            </div>
          </div>
        )}
      </section>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {GUIDE_TIERS.map((t) => (
          <div key={t} className="glass rounded-[var(--radius-xl)] p-5">
            <div className="flex items-center gap-2.5">
              <GuideCrest tier={t} size={32} still />
              <p className="text-[14px] font-semibold text-foreground">{TIERS[t].name}</p>
            </div>
            <p className="mt-3 text-[28px] font-semibold tabular-nums tracking-tight text-foreground">{TIERS[t].early}h early</p>
            <p className="text-[13px] leading-snug text-foreground-muted">to every limited drop, before it sells out</p>
            <ul className="mt-3 flex flex-col gap-1 border-t border-border pt-3 text-[13px] text-foreground">
              <li>{Math.round(TIERS[t].loot.chance * 100)}% weekly chance of {lootLabel(t)}</li>
              <li className="flex items-center gap-1.5"><Gem className="size-3.5" /> {fmt(yearlyGems(t))} gems a year in stipends and chests</li>
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {wall?.path && <PathCard path={wall.path} tier={null} />}
        <LockedShelf />
        <TierLadder current={null} />
        <OgWall wall={wall} />
      </div>
    </div>
  );
}

/* --------------------------------------------------------- Drop access
   The perk Guides feel most: in early, and one piece nobody else can buy. */

function DropAccess({ early, tier }: { early: number; tier: GuideTier }) {
  const r = useRewards();
  const { data: me } = useMe();
  const [now] = useState(() => Date.now());
  const d = currentDrop(now, early);
  if (!d) return null;
  const opensForYou = dropStart(d.drop) - early * 3_600_000;
  const piece = SHOP.find((i) => i.drop === d.drop.id && i.guideBuy);
  const initials = (me?.user?.name ?? "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <section className="drop-stage relative overflow-hidden rounded-[var(--radius-xl)] p-5 text-white lg:col-span-2">
      <span aria-hidden className="drop-stage-glow pointer-events-none absolute inset-0" />
      <div className="relative flex flex-wrap items-center gap-5">
        {piece && (
          <span className={cn("shop-card-stage relative grid size-28 shrink-0 place-items-center overflow-hidden !m-0", rarityClass(piece), fillsStage(piece) && "p-0")}>
            <ItemArt item={piece} size="md" initials={initials} icon={r.equipped.icon} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-white/70">{d.open ? (d.early ? "You're in early" : "Drop is live") : "Next drop"} · {TIERS[tier].name}</p>
          <h2 className="text-[24px] font-black tracking-[-0.03em]">{d.drop.name}</h2>
          <p className="text-[14px] leading-snug text-white/80">
            {d.open
              ? d.early
                ? `Everyone else gets in ${DateTime.fromMillis(dropStart(d.drop)).toRelative()}. Grab the numbered pieces first.`
                : `Open to everyone now. It ends ${DateTime.fromMillis(dropEnd(d.drop)).toFormat("LLL d")}.`
              : `Opens for you ${DateTime.fromMillis(opensForYou).toFormat("ccc LLL d, h a")}, ${early} hours before everyone else.`}
          </p>
          {piece && <p className="mt-2 text-[13px] font-semibold text-white">Guides only: {piece.name}, {piece.supply} ever made, {piece.price.toLocaleString()} gems.</p>}
        </div>
        <a href="/rewards?tab=shop" className="rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-black">Open the shop</a>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- Shelf */

function ShelfItem({ item, owned, equipped, onClaim, onEquip, busy }: { item: ShopItem; owned: boolean; equipped: boolean; onClaim: () => void; onEquip: () => void; busy: boolean }) {
  const { data: me } = useMe();
  const initials = (me?.user?.name ?? "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  let art: React.ReactNode;
  if (item.kind === "icon") art = <span className="block size-14"><IconTile id={item.id} /></span>;
  else if (item.kind === "frame") art = <RewardAvatar initials={initials} icon={null} frame={item.id} className="size-14" />;
  else if (item.kind === "flame") {
    const k = FLAME_SKINS[item.id];
    art = <span style={{ ["--fl-c" as string]: k.c, ["--fl-b" as string]: k.b, ["--fl-a" as string]: k.a, ["--fl-end" as string]: k.end }}><Flame className="h-14 w-11" /></span>;
  } else if (item.kind === "glow") art = <span className="block size-full rounded-[14px]" style={{ background: GLOWS[item.id], backgroundColor: "var(--surface)" }} />;
  else if (item.kind === "effect")
    art = (
      <button type="button" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); playFx(item.id, r.left + r.width / 2, r.top + r.height / 2); }} className="grid size-12 place-items-center rounded-full bg-overlay-hover-strong text-foreground transition-transform active:scale-90" aria-label={`Try ${item.name}`}>
        <Zap className="size-5" weight="bold" />
      </button>
    );
  else if (item.kind === "sound")
    art = (
      <button type="button" onClick={() => playRewardSound(item.id)} className="grid size-12 place-items-center rounded-full bg-overlay-hover-strong text-foreground transition-transform active:scale-90" aria-label={`Play ${item.name}`}>
        <Play className="size-5" weight="bold" />
      </button>
    );
  else art = <span className="rounded-full bg-overlay-hover-strong px-3 py-1 text-[13px] font-semibold text-foreground">{item.name}</span>;
  return (
    <li className="flex flex-col gap-2 rounded-[18px] bg-overlay-hover p-2.5">
      <div className={cn("grid h-20 place-items-center overflow-hidden rounded-[14px] bg-surface/60", item.kind === "glow" && "p-0")}>{art}</div>
      <div className="min-w-0 px-0.5">
        <p className="truncate text-[13px] font-semibold text-foreground">{item.name}</p>
        <p className="truncate text-[12px] text-foreground-muted">{item.desc}</p>
      </div>
      {!owned ? (
        <button disabled={busy} onClick={onClaim} className="glass-tint h-8 rounded-full text-[12px] font-semibold text-accent-foreground disabled:opacity-60">Claim</button>
      ) : equipped ? (
        <span className="flex h-8 items-center justify-center gap-1 rounded-full bg-success-soft text-[12px] font-semibold text-success"><Check className="size-3.5" weight="bold" /> Wearing</span>
      ) : (
        <button disabled={busy} onClick={onEquip} className="h-8 rounded-full bg-surface text-[12px] font-semibold text-foreground transition-colors hover:bg-overlay-hover-strong disabled:opacity-60">Use</button>
      )}
    </li>
  );
}

function Shelf({ tier }: { tier: GuideTier }) {
  const r = useRewards();
  const [busy, setBusy] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const mine = SHOP.filter((i) => i.guideOnly && tierRank(i.guideTier ?? "guide") <= tierRank(tier));
  // Your own tier's set first, then the rest you can claim.
  const ordered = [...mine.filter((i) => (i.guideTier ?? "guide") === tier), ...mine.filter((i) => (i.guideTier ?? "guide") !== tier)];
  const nextTier = GUIDE_TIERS[tierRank(tier)] as GuideTier | undefined;
  const nextSet = nextTier ? SHOP.filter((i) => i.guideOnly && (i.guideTier ?? "guide") === nextTier) : [];
  const slotOf = (k: ShopItem["kind"]) => (Object.keys(SLOT_KIND) as Slot[]).find((s) => SLOT_KIND[s] === k) ?? null;
  const first = ordered.slice(0, 6);
  const rest = ordered.slice(6);
  const unclaimed = ordered.filter((i) => !r.owns(i.id));

  async function claim(item: ShopItem) {
    setBusy(item.id);
    try {
      await r.purchase(item.id, item.name);
    } finally {
      setBusy(null);
    }
  }
  async function claimAll() {
    setBusy("all");
    try {
      for (const i of unclaimed) await r.purchase(i.id, i.name);
    } finally {
      setBusy(null);
    }
  }
  const tile = (i: ShopItem) => {
    const slot = slotOf(i.kind);
    return <ShelfItem key={i.id} item={i} owned={r.owns(i.id)} equipped={!!slot && r.equipped[slot] === i.id} busy={busy !== null} onClaim={() => void claim(i)} onEquip={() => slot && void r.equip(slot, i.id)} />;
  };

  return (
    <Card title="Your shelf" icon={<Sparkles className="size-4" weight="bold" />} hint={`${plural(ordered.length, "item")} only Guides can get, free for you`} tier={tier} className="lg:col-span-2">
      {r.ready && unclaimed.length > 1 && (
        <button disabled={busy !== null} onClick={() => void claimAll()} className="glass-tint absolute right-5 top-5 h-9 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-60">
          Claim all {unclaimed.length}
        </button>
      )}
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{first.map(tile)}</ul>
      <AnimatePresence initial={false}>
        {showAll && rest.length > 0 && (
          <Collapse key="shelf-rest">
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{rest.map(tile)}</ul>
          </Collapse>
        )}
      </AnimatePresence>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {rest.length > 0 && (
          <button onClick={() => setShowAll((v) => !v)} className="rounded-full bg-overlay-hover px-4 py-2 text-[13px] font-semibold text-foreground hover:bg-overlay-hover-strong">
            {showAll ? "Show less" : `Show all ${ordered.length}`}
          </button>
        )}
        {nextTier && nextSet.length > 0 && (
          <p className="flex items-center gap-2 text-[13px] text-foreground-muted">
            <Lock className="size-3.5 text-foreground-subtle" /> {plural(nextSet.length, "more item")} at {TIERS[nextTier].name}
          </p>
        )}
      </div>
    </Card>
  );
}

/* ----------------------------------------------------------- Dashboard */

/** The Guide dashboard: the Guide Pass, this week's missions and chest, the
 * path to the next tier, kudos, nominations, the Council, the shout, a direct
 * line, milestones, the shelf and the OG wall. */
export function GuideHub({ embedded = false }: { embedded?: boolean }) {
  const { data: me } = useMe();
  const isGuide = !!me?.user?.isGuide;
  const { data, error, mutate } = useSWR<Data>(isGuide ? "/api/guide" : null, fetcher, { revalidateOnFocus: false });
  const { data: wall } = useSWR<Wall>(isGuide ? "/api/guide/wall" : null, fetcher, { revalidateOnFocus: false });
  const [msg, setMsg] = useState(0);
  const [reason, setReason] = useState(0);
  const [shout, setShout] = useState<string | null>(null);
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [sec, setSec] = useState<"week" | "give" | "voice" | "status" | "perks">("week");
  const [giveMode, setGiveMode] = useState<"kudos" | "gift" | "nominate">("kudos");

  if (me && !isGuide) return <NotAGuide embedded={embedded} />;
  if (error && !data) return <div className={embedded ? "" : "px-4 py-6"}><LoadError title="Docket Guides" retry={mutate} embedded={embedded} /></div>;
  if (!data) return <div className="mx-auto mt-8 h-72 w-full max-w-5xl animate-pulse rounded-[var(--radius-xl)] bg-overlay-hover" />;

  const t = data.tier;
  const look = TIER_LOOK[t];
  const shoutText = shout ?? data.shout ?? "";
  const missionsDone = data.missions.filter((m) => m.have >= m.need).length;

  async function run(key: string, body: unknown, ok: string, fx?: { el: Element | null; id: string }) {
    setBusy(key);
    try {
      await act(body);
      toast.success(ok);
      if (fx?.el) {
        const r = fx.el.getBoundingClientRect();
        playFx(fx.id, r.left + r.width / 2, r.top + r.height / 2);
      }
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  }
  async function sendIdea() {
    if (!idea.trim()) return;
    setBusy("idea");
    try {
      const res = await fetch("/api/bug-reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: idea.trim(), pageUrl: "/guide", kind: "idea" }) });
      if (!res.ok) throw new Error();
      toast.success("Sent straight to the top");
      setIdea("");
      await mutate();
    } catch {
      toast.error("Couldn't send that");
    } finally {
      setBusy(null);
    }
  }
  const tierFx = t === "og" ? "fx-og" : t === "rising" ? "fx-rising" : "fx-guide";
  async function openChest(el: Element) {
    setBusy("chest");
    try {
      const out = (await act({ action: "chest" })) as { gems: number; seasonItem: string | null; loot: { name: string; rarity: string } | null };
      const r = el.getBoundingClientRect();
      playFx(tierFx, r.left + r.width / 2, r.top + r.height / 2);
      toast.success(`Chest opened: +${out.gems} gems`, { description: [out.loot ? `It dropped ${out.loot.name}, ${out.loot.rarity === "Epic" || out.loot.rarity === "Legendary" ? "an" : "a"} ${out.loot.rarity} item. It's in your collection.` : "No item this week.", out.seasonItem ? `The ${out.seasonItem} title is yours.` : ""].filter(Boolean).join(" "), duration: 8000 });
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={embedded ? "w-full" : "mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-8 md:pt-8"}>
      <PageHeading
        level={embedded ? 2 : 1}
        eyebrow={TIERS[t].name}
        title={`Thanks for being here, ${me?.user?.name?.split(" ")[0] ?? "friend"}.`}
        subtitle={`${TIERS[t].name} since ${DateTime.fromISO(data.tierSince).toFormat("LLLL d, yyyy")}`}
      />

      <nav aria-label="Guide sections" className="glass mt-5 flex gap-1 overflow-x-auto rounded-[18px] p-1 [scrollbar-width:none]">
        {([
          ["week", "This week", Flag],
          ["give", "Give", Heart],
          ["voice", "Your voice", Megaphone],
          ["status", "Status", Crown],
          ["perks", "Perks", Sparkles],
        ] as const).map(([k, label, Icon]) => (
          <button key={k} type="button" onClick={() => setSec(k)} aria-current={sec === k ? "page" : undefined} className={cn("flex min-h-10 flex-1 shrink-0 items-center justify-center gap-2 rounded-[14px] px-3 text-[14px] font-semibold transition-colors", sec === k ? cn("text-white", look.dot) : "text-foreground-muted hover:bg-overlay-hover hover:text-foreground")}>
            <Icon className="size-4" weight={sec === k ? "bold" : "linear"} />
            {label}
            {k === "give" && data.kudos.left + data.gifts.left + data.nominate.left > 0 && sec !== "give" && <span className={cn("grid min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold text-white", look.dot)}>{data.kudos.left + data.gifts.left + data.nominate.left}</span>}
          </button>
        ))}
      </nav>

      {sec === "week" && (<>
      {/* Pass and this week */}
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <GuidePass tier={t} name={me?.user?.name ?? "Guide"} memberNo={data.memberNo} since={data.since} days={data.stats.days} />
          <div className="glass grid grid-cols-4 divide-x divide-border rounded-[var(--radius-xl)] py-3 text-center">
            {[
              { n: data.stats.kudosGiven, l: "Kudos given" },
              { n: data.stats.ideas, l: "Ideas sent" },
              { n: data.stats.fixed, l: "Fixed" },
              { n: data.stats.chests, l: "Chests" },
            ].map((s) => (
              <div key={s.l} className="px-1">
                <p className="text-[20px] font-semibold tabular-nums text-foreground">{s.n}</p>
                <p className="text-[12px] text-foreground-muted">{s.l}</p>
              </div>
            ))}
          </div>
        </div>

        <Card title="This week" icon={<Flag className="size-4" weight="bold" />} hint={`${missionsDone} of 3 missions done. Resets every Monday.`} tier={t}>
          <ul className="flex flex-col gap-2">
            {data.missions.map((m) => {
              const done = m.have >= m.need;
              return (
                <li key={m.id} className="flex items-center gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-3">
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full transition-colors", done ? "bg-success text-white" : "bg-surface text-foreground-subtle")}>
                    {done ? <Check className="size-4" weight="bold" /> : <span className="text-[12px] font-semibold tabular-nums">{m.have}/{m.need}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[14px] font-semibold", done ? "text-foreground-muted line-through decoration-foreground-subtle/60" : "text-foreground")}>{m.title}</span>
                    <span className="block text-[12px] leading-snug text-foreground-muted">{m.hint}</span>
                    {!done && <Bar have={m.have} need={m.need} tier={t} className="mt-1.5" />}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              disabled={data.stipend.claimed || busy === "stipend"}
              onClick={(e) => void run("stipend", { action: "stipend" }, `+${data.stipend.amount} gems`, { el: e.currentTarget, id: "fx-gold" })}
              className={cn("flex h-14 flex-col items-center justify-center rounded-[16px] text-[13px] font-semibold", data.stipend.claimed ? "bg-overlay-hover text-foreground-muted" : "glass-tint text-accent-foreground")}
            >
              <span className="flex items-center gap-1.5 text-[16px] tabular-nums"><Gem className="size-4" /> {data.stipend.amount}</span>
              {data.stipend.claimed ? "Stipend claimed" : "Claim stipend"}
            </button>
            <button
              disabled={!data.chest.ready || data.chest.claimed || busy === "chest"}
              onClick={(e) => void openChest(e.currentTarget)}
              className={cn(
                "relative flex h-14 flex-col items-center justify-center overflow-hidden rounded-[16px] text-[13px] font-semibold",
                data.chest.claimed ? "bg-overlay-hover text-foreground-muted" : data.chest.ready ? cn("text-white", look.dot) : "bg-overlay-hover text-foreground-muted",
              )}
            >
              {data.chest.ready && !data.chest.claimed && <span aria-hidden className="guide-pass-holo absolute inset-0 animate-[shop-shimmer_3s_ease-in-out_infinite]" />}
              <span className="relative flex items-center gap-1.5 text-[16px] tabular-nums">{data.chest.ready || data.chest.claimed ? <Gem className="size-4" /> : <Lock className="size-4" />} {data.chest.amount}</span>
              <span className="relative">{data.chest.claimed ? "Chest opened" : data.chest.ready ? "Open your chest" : "Weekly chest"}</span>
            </button>
          </div>
          <p className="mt-2 px-1 text-[12px] leading-snug text-foreground-muted">
            The chest also has a {Math.round(data.loot.chance * 100)}% chance of {lootLabel(t)}: {Object.entries(data.loot.odds).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)} ${v}%`).join(", ")}. And every shop drop opens for you {data.early} hours early.
          </p>
          <StreakRow data={data} tier={t} />
        </Card>
      </div>

      {data.season && (
        <div className="mt-4">
          <SeasonCard season={data.season} tier={t} />
        </div>
      )}

      <div className="mt-4">
        <PathCard path={data.path} tier={t} ogOpen={data.ogOpen} />
      </div>
      </>)}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {sec === "give" && (
          <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] p-5 lg:col-span-2">
            <div className="grid gap-2 sm:grid-cols-3">
              {([
                ["kudos", "Kudos", `${data.kudos.left} of ${data.kudos.per} left this week`, `+${data.kudos.gems} gems for them`, Heart, data.kudos.per],
                ["gift", "Streak freeze", data.gifts.per ? `${data.gifts.left} of ${data.gifts.per} left this month` : "At Docket Guide", "Saves one missed day", Gift, data.gifts.per],
                ["nominate", "Rising nomination", data.nominate.per ? `${data.nominate.left} of ${data.nominate.per} left this month` : "At Docket Guide", "Rishaan sees every one", Star, data.nominate.per],
              ] as const).map(([k, title, count, sub, Icon, per]) => (
                <button key={k} type="button" disabled={!per} onClick={() => setGiveMode(k)} aria-pressed={giveMode === k} className={cn("flex items-center gap-3 rounded-[18px] p-3.5 text-left transition-colors disabled:opacity-50", giveMode === k ? "bg-accent-soft ring-1 ring-accent/40" : "bg-overlay-hover hover:bg-overlay-hover-strong")}>
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-[14px] text-white", look.dot)}><Icon className="size-5" weight="bold" /></span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold text-foreground">{title}</span>
                    <span className="block text-[12px] font-semibold text-foreground-muted">{count}</span>
                    <span className="block text-[12px] text-foreground-subtle">{sub}</span>
                  </span>
                </button>
              ))}
            </div>

            {giveMode === "kudos" && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {data.kudos.messages.map((m, i) => (
                  <button key={i} onClick={() => setMsg(i)} className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", msg === i ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>{m}</button>
                ))}
              </div>
            )}
            {giveMode === "nominate" && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {data.nominate.reasons.map((m, i) => (
                  <button key={i} onClick={() => setReason(i)} className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", reason === i ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>{m}</button>
                ))}
              </div>
            )}
            {giveMode === "gift" && data.gifts.given.length > 0 && <p className="mt-4 flex items-center gap-2 text-[13px] text-foreground-muted"><Crystal className="size-4 shrink-0" /> This month you saved {data.gifts.given.join(", ")}</p>}
            {giveMode === "nominate" && data.nominate.given.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {data.nominate.given.map((n) => <li key={n.id} className="flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-[12px] font-semibold text-success"><Check className="size-3.5" weight="bold" />{n.name}</li>)}
              </ul>
            )}

            <div className="mt-4">
              {(giveMode === "kudos" ? data.kudos.left : giveMode === "gift" ? data.gifts.left : data.nominate.left) === 0 ? (
                <p className="rounded-[14px] bg-overlay-hover px-4 py-3 text-[14px] text-foreground-muted">{giveMode === "kudos" ? "You've given every kudos this week. More on Monday." : giveMode === "gift" ? "You've given every gift this month. More on the 1st." : "You've used this month's nominations. More next month."}</p>
              ) : (
                <PeoplePicker
                  suggestions={giveMode === "nominate" ? data.nominate.group : data.kudos.group}
                  filter={giveMode === "nominate" ? (p) => !p.guide && !data.nominate.given.some((n) => n.id === p.userId) : undefined}
                  empty="Search for anyone on Docket by name."
                  action={(m) => {
                    const sent = giveMode === "kudos" && data.kudos.given.includes(m.userId);
                    return (
                      <button
                        disabled={sent || busy === `${giveMode}-${m.userId}`}
                        onClick={(e) =>
                          void run(
                            `${giveMode}-${m.userId}`,
                            giveMode === "kudos" ? { action: "kudos", to: m.userId, message: msg } : giveMode === "gift" ? { action: "gift", to: m.userId } : { action: "nominate", to: m.userId, reason },
                            giveMode === "kudos" ? `Kudos sent to ${m.name}` : giveMode === "gift" ? `${m.name} got a streak freeze from you` : `${m.name} is nominated`,
                            { el: e.currentTarget, id: "fx-petals" },
                          )
                        }
                        className={cn("h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold", sent ? "bg-success-soft text-success" : "bg-foreground text-background transition-[opacity,scale] hover:opacity-90 active:scale-[0.97] disabled:opacity-50")}
                      >
                        {sent ? "Sent" : giveMode === "kudos" ? "Give" : giveMode === "gift" ? "Gift" : "Nominate"}
                      </button>
                    );
                  }}
                />
              )}
            </div>
          </section>
        )}

        {sec === "voice" && (<>
        <Card title="Guide Council" icon={<Users className="size-4" weight="bold" />} hint={data.canVote && data.poll ? `${plural(data.poll.voters, "Guide")} voted` : "Vote on what Docket builds next"} tier={t}>
          {!data.canVote ? (
            <Locked>Council votes unlock when you become a Docket Guide.</Locked>
          ) : !data.poll ? (
            <p className="text-[14px] text-foreground-muted">No vote right now. You&apos;ll get one when there&apos;s a decision to make.</p>
          ) : (
            <div>
              <p className="text-[15px] font-semibold text-foreground">{data.poll.question}</p>
              <ul className="mt-3 flex flex-col gap-2">
                {data.poll.options.map((o, i) => {
                  const total = data.poll!.tally?.reduce((a, b) => a + b, 0) ?? 0;
                  const n = data.poll!.tally?.[i] ?? 0;
                  const mine = data.poll!.myVote === i;
                  return (
                    <li key={i}>
                      <button
                        disabled={!data.poll!.open || busy === "vote"}
                        onClick={() => void run("vote", { action: "vote", option: i }, "Vote saved")}
                        className={cn("relative w-full overflow-hidden rounded-[14px] px-3.5 py-2.5 text-left text-[14px] font-medium transition-colors", mine ? "bg-accent-soft text-accent ring-1 ring-accent/40" : "bg-overlay-hover text-foreground hover:bg-overlay-hover-strong")}
                      >
                        {data.poll!.tally && <motion.span className="absolute inset-y-0 left-0 bg-accent/10" initial={{ width: 0 }} animate={{ width: `${total ? (n / total) * 100 : 0}%` }} transition={{ duration: 0.6, ease: [0.32, 0.72, 0, 1] }} />}
                        <span className="relative flex items-center gap-2">
                          {mine && <Check className="size-4" weight="bold" />}
                          <span className="flex-1">{o}</span>
                          {data.poll!.tally && <span className="tabular-nums text-foreground-muted">{n}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {!data.poll.open && <p className="mt-2 text-[12px] text-foreground-subtle">Voting is closed.</p>}
            </div>
          )}
        </Card>

        <Card title="League shout" icon={<Megaphone className="size-4" weight="bold" />} hint="One line on your league's board this week" tier={t}>
          {!data.canShout ? (
            <Locked>League shouts unlock when you become a Docket Guide.</Locked>
          ) : (
            <>
              <textarea
                value={shoutText}
                onChange={(e) => setShout(e.target.value.slice(0, 90))}
                rows={2}
                placeholder="Midterms this week. You've got this!"
                className="glass-field w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[14px] outline-none placeholder:text-foreground-subtle"
              />
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[12px] tabular-nums text-foreground-subtle">{shoutText.length}/90</span>
                {data.shout && (
                  <button onClick={() => { setShout(""); void run("shout", { action: "shout", text: "" }, "Shout removed"); }} className="ml-auto rounded-full px-3 py-1.5 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover">
                    Remove
                  </button>
                )}
                <button
                  disabled={!shoutText.trim() || busy === "shout"}
                  onClick={() => void run("shout", { action: "shout", text: shoutText }, "Your shout is up")}
                  className={cn("glass-tint h-9 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50", !data.shout && "ml-auto")}
                >
                  Post
                </button>
              </div>
              <p className="mt-2 text-[12px] text-foreground-subtle">Friendly only. No links, handles or numbers. Docket can take a shout down.</p>
            </>
          )}
        </Card>

        <Card title="Direct line" icon={<Send className="size-4" weight="bold" />} hint={t === "og" ? "OG ideas go straight to Rishaan, first" : "Ideas and bugs from Guides are read first"} tier={t}>
          <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={3} maxLength={2000} placeholder="What would make Docket better?" className="glass-field w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[14px] outline-none placeholder:text-foreground-subtle" />
          <div className="mt-2 flex justify-end">
            <button disabled={!idea.trim() || busy === "idea"} onClick={() => void sendIdea()} className="glass-tint h-9 rounded-full px-4 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">
              Send idea
            </button>
          </div>
          {data.ideaList.length > 0 && (
            <ul className="mt-3 flex flex-col divide-y divide-border">
              {data.ideaList.map((i) => (
                <li key={i.id} className="flex items-start gap-2.5 py-2">
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-foreground-subtle" />
                  <span className="min-w-0 flex-1 text-[13px] leading-snug text-foreground">
                    <span className="line-clamp-2">{i.text}</span>
                    <span className="text-[12px] text-foreground-muted">{DateTime.fromISO(i.at).toRelative()}</span>
                  </span>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", i.fixed ? "bg-success-soft text-success" : "bg-overlay-hover text-foreground-muted")}>{i.fixed ? "Fixed" : "Read soon"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        </>)}

        {sec === "status" && (
        <Card title="Milestones" icon={<Crown className="size-4" weight="bold" />} hint={`${data.milestones.filter((m) => m.have >= m.need).length} of ${data.milestones.length} earned`} tier={t} className="lg:col-span-2">
          <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-5 lg:grid-cols-9">
            {data.milestones.map((m) => {
              const earned = m.have >= m.need;
              return (
                <li key={m.id} className="flex flex-col items-center gap-1.5 text-center" title={m.desc}>
                  <Medal id={m.id} tier={m.tier} earned={earned} progress={m.have / m.need} size={52}>
                    {m.id.startsWith("kudos") ? <Heart className="size-5" weight="bold" /> : m.id.startsWith("idea") ? <Lightbulb className="size-5" weight="bold" /> : m.id.startsWith("fixed") ? <Check className="size-5" weight="bold" /> : m.id.startsWith("chest") ? <Gem className="size-5" /> : m.id.startsWith("nominate") ? <Star className="size-5" weight="bold" /> : m.id.startsWith("gift") ? <Gift className="size-5" weight="bold" /> : m.id.startsWith("streak") ? <Zap className="size-5" weight="bold" /> : <Crown className="size-5" weight="bold" />}
                  </Medal>
                  <span className={cn("text-[12px] font-semibold leading-tight", earned ? "text-foreground" : "text-foreground-muted")}>{m.name}</span>
                  {!earned && <span className="text-[11px] tabular-nums text-foreground-subtle">{Math.min(m.have, m.need)}/{m.need}</span>}
                </li>
              );
            })}
          </ul>
        </Card>

        )}

        {sec === "perks" && <DropAccess early={data.early} tier={t} />}
        {sec === "perks" && <Shelf tier={t} />}
      </div>

      {sec === "status" && (
        <>
          <h2 className="mb-3 mt-8 text-[18px] font-semibold tracking-tight text-foreground">Guide tiers</h2>
          <div className="flex flex-col gap-4">
            <TierLadder current={t} />
            <OgWall wall={wall} />
          </div>
        </>
      )}
    </div>
  );
}
