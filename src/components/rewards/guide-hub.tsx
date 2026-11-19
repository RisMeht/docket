"use client";

import { useState } from "react";
import useSWR from "swr";
import { DateTime } from "luxon";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Crown, Flag, Heart, Lightbulb, Lock, Megaphone, Play, Send, Sparkles, Star, Users, Zap } from "@/components/icons";
import { Flame, Gem, Medal } from "@/components/rewards/art";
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
import { GUIDE_TIERS, OG_SEATS, TIERS, perksFor, tierRank, type GuideTier, type Milestone, type Mission, type Path } from "@/lib/guide-tiers";
import { FLAME_SKINS, GLOWS, SHOP, SLOT_KIND, type ShopItem, type Slot } from "@/lib/rewards/catalog";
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
  chest: { claimed: boolean; amount: number; ready: boolean };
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

type Wall = { founder: string; og: string[]; counts: Record<GuideTier, number>; path: Path };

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

function NotAGuide({ embedded }: { embedded: boolean }) {
  const { data: wall } = useSWR<Wall>("/api/guide/wall", fetcher, { revalidateOnFocus: false });
  return (
    <div className={embedded ? "w-full" : "mx-auto w-full max-w-[1080px] px-4 pb-12 pt-6 md:px-8 md:pt-8"}>
      <section className="glass relative overflow-hidden rounded-[var(--radius-xl)] px-6 py-8 text-center sm:py-10">
        <div className="mx-auto flex w-fit items-end gap-3">
          <GuideCrest tier="rising" size={56} />
          <GuideCrest tier="og" size={80} />
          <GuideCrest tier="guide" size={56} />
        </div>
        <h1 className="mt-5 text-[28px] font-semibold tracking-tight text-foreground sm:text-[34px]">Docket Guides</h1>
        <p className="mx-auto mt-2 max-w-[46ch] text-[15px] leading-snug text-foreground-muted">
          The people who make Docket what it is. There&apos;s no application: use Docket, keep showing up, and Docket notices.
        </p>
        {wall && (
          <p className="mt-3 text-[13px] text-foreground-subtle">
            {plural(wall.counts.rising, "Rising Guide")} · {plural(wall.counts.guide, "Docket Guide")} · {wall.counts.og} of {OG_SEATS} OGs
          </p>
        )}
      </section>
      <div className="mt-4 flex flex-col gap-4">
        {wall?.path && <PathCard path={wall.path} tier={null} />}
        <TierLadder current={null} />
        <OgWall wall={wall} />
      </div>
    </div>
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

  return (
    <div className={embedded ? "w-full" : "mx-auto w-full max-w-5xl px-4 pb-12 pt-6 md:px-8 md:pt-8"}>
      <PageHeading
        level={embedded ? 2 : 1}
        eyebrow={TIERS[t].name}
        title={`Thanks for being here, ${me?.user?.name?.split(" ")[0] ?? "friend"}.`}
        subtitle={`${TIERS[t].name} since ${DateTime.fromISO(data.tierSince).toFormat("LLLL d, yyyy")}`}
      />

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
              onClick={(e) => void run("chest", { action: "chest" }, `Chest opened: +${data.chest.amount} gems`, { el: e.currentTarget, id: tierFx })}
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
        </Card>
      </div>

      <div className="mt-4">
        <PathCard path={data.path} tier={t} ogOpen={data.ogOpen} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Kudos" icon={<Heart className="size-4" weight="bold" />} hint={`${data.kudos.per} kudos a week, +${data.kudos.gems} gems each, for people in your league`} tier={t} className="lg:col-span-2">
          <div className="mb-3 flex items-center gap-1.5">
            {Array.from({ length: data.kudos.per }, (_, i) => (
              <span key={i} className={cn("size-3 rounded-full transition-colors", i < data.kudos.left ? cn(look.dot, "shadow-[0_0_8px_currentColor]") : "bg-overlay-hover-strong")} />
            ))}
            <span className="ml-1 text-[13px] font-semibold text-foreground-muted">{data.kudos.left} left this week</span>
          </div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {data.kudos.messages.map((m, i) => (
              <button key={i} onClick={() => setMsg(i)} className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", msg === i ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
                {m}
              </button>
            ))}
          </div>
          {data.kudos.group.length === 0 ? (
            <p className="text-[14px] text-foreground-muted">You&apos;re not in a league group yet. Open Rewards, then League.</p>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {data.kudos.group.slice(0, 40).map((m) => {
                const sent = data.kudos.given.includes(m.userId);
                return (
                  <li key={m.userId} className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2">
                    <span className="flex size-8 items-center justify-center rounded-full bg-surface text-[12px] font-semibold text-foreground-muted">{m.name.slice(0, 1)}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{m.name}</span>
                    <button
                      disabled={sent || data.kudos.left === 0 || busy === m.userId}
                      onClick={(e) => void run(m.userId, { action: "kudos", to: m.userId, message: msg }, `Kudos sent to ${m.name}`, { el: e.currentTarget, id: "fx-petals" })}
                      className={cn("h-8 rounded-full px-3 text-[13px] font-semibold", sent ? "bg-success-soft text-success" : "bg-foreground text-background transition-[opacity,scale] hover:opacity-90 active:scale-[0.97] disabled:bg-overlay-hover-strong disabled:text-foreground-muted")}
                    >
                      {sent ? "Sent" : "Give"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Nominate for Rising" icon={<Star className="size-4" weight="bold" />} hint={data.nominate.per ? `${plural(data.nominate.per, "nomination")} a month. Rishaan sees every one.` : "Spot someone off to a strong start"} tier={t}>
          {!data.nominate.per ? (
            <Locked>Nominations unlock when you become a Docket Guide.</Locked>
          ) : (
            <>
              {data.nominate.given.length > 0 && (
                <ul className="mb-3 flex flex-col gap-1.5">
                  {data.nominate.given.map((n) => (
                    <li key={n.id} className="flex items-center gap-2 rounded-[14px] bg-success-soft px-3 py-2 text-[13px] text-success">
                      <Check className="size-4 shrink-0" weight="bold" />
                      <span className="min-w-0 truncate"><b>{n.name}</b>: {n.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
              {data.nominate.left === 0 ? (
                <p className="text-[14px] text-foreground-muted">You&apos;ve used this month&apos;s {data.nominate.per === 1 ? "nomination" : "nominations"}. More next month.</p>
              ) : data.nominate.group.length === 0 ? (
                <p className="text-[14px] text-foreground-muted">Nobody in your league to nominate yet.</p>
              ) : (
                <>
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {data.nominate.reasons.map((m, i) => (
                      <button key={i} onClick={() => setReason(i)} className={cn("rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", reason === i ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground")}>
                        {m}
                      </button>
                    ))}
                  </div>
                  <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto">
                    {data.nominate.group.slice(0, 30).map((m) => (
                      <li key={m.userId} className="flex items-center gap-3 rounded-[14px] bg-overlay-hover px-3 py-2">
                        <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">{m.name}</span>
                        <button
                          disabled={busy === `n-${m.userId}`}
                          onClick={() => void run(`n-${m.userId}`, { action: "nominate", to: m.userId, reason }, `${m.name} is nominated`)}
                          className="h-8 rounded-full bg-foreground px-3 text-[13px] font-semibold text-background transition-[opacity,scale] hover:opacity-90 active:scale-[0.97] disabled:opacity-50"
                        >
                          Nominate
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </Card>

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

        <Card title="Milestones" icon={<Crown className="size-4" weight="bold" />} hint={`${data.milestones.filter((m) => m.have >= m.need).length} of ${data.milestones.length} earned`} tier={t} className="lg:col-span-2">
          <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4 lg:grid-cols-7">
            {data.milestones.map((m) => {
              const earned = m.have >= m.need;
              return (
                <li key={m.id} className="flex flex-col items-center gap-1.5 text-center" title={m.desc}>
                  <Medal id={m.id} tier={m.tier} earned={earned} progress={m.have / m.need} size={52}>
                    {m.id.startsWith("kudos") ? <Heart className="size-5" weight="bold" /> : m.id.startsWith("idea") ? <Lightbulb className="size-5" weight="bold" /> : m.id.startsWith("fixed") ? <Check className="size-5" weight="bold" /> : m.id.startsWith("chest") ? <Gem className="size-5" /> : m.id.startsWith("nominate") ? <Star className="size-5" weight="bold" /> : <Crown className="size-5" weight="bold" />}
                  </Medal>
                  <span className={cn("text-[12px] font-semibold leading-tight", earned ? "text-foreground" : "text-foreground-muted")}>{m.name}</span>
                  {!earned && <span className="text-[11px] tabular-nums text-foreground-subtle">{Math.min(m.have, m.need)}/{m.need}</span>}
                </li>
              );
            })}
          </ul>
        </Card>

        <Shelf tier={t} />
      </div>

      <h2 className="mb-3 mt-10 text-[18px] font-semibold tracking-tight text-foreground">Guide tiers</h2>
      <div className="flex flex-col gap-4">
        <TierLadder current={t} />
        <OgWall wall={wall} />
      </div>
    </div>
  );
}
