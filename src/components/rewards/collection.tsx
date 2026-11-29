"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { motion } from "framer-motion";
import { ArrowRight, Check, Layers, Lock } from "@/components/icons";
import { Flame, Medal, tierFor } from "@/components/rewards/art";
import { Pet } from "@/components/rewards/pet";
import { moodFor, stageFor } from "@/lib/rewards/pets";
import { RewardAvatar } from "@/components/rewards/parts";
import { ArtFit, fillsStage, flameVars, nameStyle, rarityClass, rarityName } from "@/components/rewards/item-art";
import type { Market } from "@/components/rewards/shop";
import { useTheme } from "@/components/theme-provider";
import { fetcher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CALM_EASE } from "@/lib/motion";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";
import { RETIRED_SCENES } from "@/lib/theme-scenes";
import { BANNERS, GLOWS, RARITIES, RARITY, RETIRED_SHOP_ITEMS, SETS, SHOP, SLOT_KIND, itemById, setPieces, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;

const SLOTS: { slot: Slot; title: string; hint: string }[] = [
  { slot: "icon", title: "Icon", hint: "Your avatar everywhere" },
  { slot: "frame", title: "Frame", hint: "The ring around it" },
  { slot: "title", title: "Title", hint: "Under your name" },
  { slot: "flame", title: "Flame", hint: "Your streak flame" },
  { slot: "glow", title: "Glow", hint: "On your Today card" },
  { slot: "effect", title: "Effect", hint: "When you finish work" },
  { slot: "sound", title: "Sound", hint: "When you finish work" },
  { slot: "banner", title: "Banner", hint: "Behind your league row" },
  { slot: "namestyle", title: "Name style", hint: "Your name's color" },
  { slot: "pet", title: "Companion", hint: "Pays its perk while it is out" },
];
/** Slots grouped by where they show up. */
const LOADOUT_GROUPS: { title: string; slots: Slot[] }[] = [
  { title: "On your profile", slots: ["icon", "frame", "banner", "namestyle", "title", "flame"] },
  { title: "When you finish work", slots: ["effect", "sound"] },
  { title: "Around Docket", slots: ["glow", "pet"] },
];
const BOOK: { kind: ShopItem["kind"]; title: string }[] = [
  { kind: "icon", title: "Icons" },
  { kind: "frame", title: "Frames" },
  { kind: "flame", title: "Flames" },
  { kind: "effect", title: "Effects" },
  { kind: "glow", title: "Glows" },
  { kind: "sound", title: "Sounds" },
  { kind: "title", title: "Titles" },
  { kind: "theme", title: "Themes" },
  { kind: "banner", title: "Banners" },
  { kind: "namestyle", title: "Name styles" },
  { kind: "pet", title: "Companions" },
];

/**
 * Everything you own and everything you don't yet, like an album: your
 * look up top, a loadout to change it, set progress, and a page for every
 * kind of piece with the empty spots still showing.
 */
export function Collection({ r, initials, name, goShop }: { r: R; initials: string; name: string; goShop: () => void }) {
  const { theme, scene, setScene } = useTheme();
  const { data: market } = useSWR<Market>("/api/rewards/market", fetcher, { revalidateOnFocus: false });
  const earned = useMemo(() => new Set(r.progress!.badges.filter((b) => b.earned).map((b) => b.id)), [r.progress]);
  const owns = (i: ShopItem) => (i.kind === "title" && i.badge ? earned.has(i.badge) : r.owns(i.id));
  const [slot, setSlot] = useState<Slot | null>(null);
  const [page, setPage] = useState<ShopItem["kind"]>("icon");
  const eq = r.equipped;

  // The album: anything that's still collectable, or that you have.
  const collectable = (i: ShopItem) =>
    (["icon", "frame", "flame", "effect", "glow", "sound", "title", "theme", "banner", "namestyle", "pet"] as ShopItem["kind"][]).includes(i.kind) &&
    (!i.pass || owns(i)) &&
    (!RETIRED_SHOP_ITEMS.has(i.id) || owns(i)) &&
    (!RETIRED_SCENES.has(i.id.replace("scene-", "")) || owns(i)) &&
    (!i.giftOnly || owns(i) || !!i.referral) &&
    (!i.guideOnly || owns(i));
  const all = SHOP.filter(collectable);
  const mine = all.filter(owns);
  const byRarity = RARITIES.map((k) => ({ k, have: mine.filter((i) => i.rarity === k).length, of: all.filter((i) => i.rarity === k).length }));

  function wear(item: ShopItem, el?: Element | null) {
    if (item.kind === "theme") return setScene(item.id.replace("scene-", "") as Parameters<typeof setScene>[0]);
    const s = (Object.keys(SLOT_KIND) as Slot[]).find((k) => SLOT_KIND[k] === item.kind);
    if (!s) return;
    if (item.kind === "effect" && el) {
      const b = el.getBoundingClientRect();
      playFx(item.id, b.left + b.width / 2, b.top + b.height / 2);
    }
    if (item.kind === "sound") playRewardSound(item.id);
    void r.equip(s, eq[s] === item.id ? null : item.id);
  }
  const isWorn = (i: ShopItem) => (i.kind === "theme" ? scene === i.id.replace("scene-", "") : (Object.keys(SLOT_KIND) as Slot[]).some((k) => SLOT_KIND[k] === i.kind && eq[k] === i.id));

  return (
    <div className="flex flex-col gap-4">
      {/* Your look and your numbers */}
      <section className="reward-glass relative grid gap-5 overflow-hidden rounded-[28px] p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {eq.glow && <span aria-hidden className="pointer-events-none absolute inset-0 opacity-70" style={{ background: GLOWS[eq.glow] }} />}
        <div className="relative flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-[22px] p-4" style={{ background: eq.banner ? BANNERS[eq.banner] : "var(--overlay-hover)" }}>
            <div className="flex items-center gap-4">
              <RewardAvatar initials={initials} icon={eq.icon} frame={eq.frame} avatar={r.avatarPic ? r.avatar : null} className="size-20 text-[26px]" />
              <div className="min-w-0 flex-1 rounded-[14px] bg-surface/85 px-3 py-2">
                <p className="truncate text-[26px] font-bold tracking-[-0.03em] text-foreground" style={nameStyle(eq.namestyle)}>{name.split(" ")[0] || "You"}</p>
                <p className="truncate text-[13px] font-semibold text-foreground-muted">{eq.title ? itemById(eq.title)?.name : "No title yet"}</p>
              </div>
              <span style={eq.flame ? flameVars(eq.flame) : undefined}><Flame className="h-14 w-10" /></span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {eq.pet ? (
              <Pet id={eq.pet} stage={stageFor(Math.max(0, r.progress!.earned - (r.prefs.pets?.[eq.pet] ?? r.progress!.earned))).stage} mood={moodFor(r.progress!.streak, r.progress!.streakAtRisk)} className="size-16 shrink-0" />
            ) : (
              <span className="grid size-16 shrink-0 place-items-center rounded-[18px] border border-dashed border-border text-[11px] font-semibold text-foreground-muted">No pet</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-foreground-muted">Showcase</p>
              <div className="mt-1 flex gap-2">
                {[0, 1, 2].map((n) => {
                  const b = r.progress!.badges.find((x) => x.id === r.prefs.showcase?.[n]);
                  return b ? (
                    <span key={n} title={b.name}><Medal id={b.id} tier={tierFor(b.bonus)} earned size={40} /></span>
                  ) : (
                    <span key={n} className="grid size-10 place-items-center rounded-full border border-dashed border-border text-[10px] font-semibold text-foreground-muted">Pin</span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="relative grid grid-cols-3 gap-2">
          <Stat n={market?.me.score ?? 0} label="Collection score" />
          <Stat n={market?.me.rank ? `#${market.me.rank}` : "–"} label={market ? `of ${market.me.of} collectors` : "Rank"} />
          <Stat n={`${Math.round((mine.length / Math.max(1, all.length)) * 100)}%`} label={`${mine.length} of ${all.length} pieces`} />
          <div className="col-span-3 mt-1 flex flex-col gap-1.5">
            {byRarity.map(({ k, have, of }) => (
              <div key={k} className="flex items-center gap-2 text-[12px] font-semibold">
                <span className="w-20 shrink-0" style={{ color: RARITY[k].color }}>{RARITY[k].label}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-overlay-hover-strong">
                  <motion.span className="block h-full origin-left rounded-full" style={{ background: RARITY[k].color }} initial={{ scaleX: 0 }} animate={{ scaleX: of ? have / of : 0 }} transition={{ duration: 0.6, ease: CALM_EASE }} />
                </span>
                <span className="w-12 shrink-0 text-right tabular-nums text-foreground-muted">{have}/{of}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Loadout */}
      <section className="reward-glass rounded-[26px] p-3 sm:p-4">
        <h2 className="mb-3 px-1 text-[18px] font-semibold tracking-[-0.02em] text-foreground">What you wear</h2>
        <div className="flex flex-col gap-4">
          {LOADOUT_GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="mb-1 px-2 text-[13px] font-semibold text-foreground-muted">{g.title}</h3>
              <ul className="flex flex-col">
                {g.slots.map((s) => {
                  const info = SLOTS.find((x) => x.slot === s)!;
                  const worn = eq[s] ? itemById(eq[s]!) : null;
                  const count = SHOP.filter((i) => i.kind === SLOT_KIND[s] && owns(i)).length;
                  const open = slot === s;
                  return (
                    <li key={s}>
                      <button type="button" onClick={() => setSlot(open ? null : s)} aria-expanded={open} className={cn("flex w-full items-center gap-3 rounded-[16px] px-2 py-2 text-left transition-colors", open ? "bg-accent-soft" : "hover:bg-overlay-hover")}>
                        <span className={cn("relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-[13px] bg-overlay-hover", worn && rarityClass(worn))}>
                          {worn ? (worn.kind === "title" ? <span className="px-0.5 text-center text-[9px] font-bold leading-tight text-foreground">{worn.name}</span> : <ArtFit still scale="0.62" item={worn} size="md" initials={initials} icon={eq.icon} theme={theme} />) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold text-foreground">{info.title}</span>
                          <span className="block truncate text-[13px] text-foreground-muted">{worn ? worn.name : count ? `None on · ${count} owned` : info.hint}</span>
                        </span>
                        <span className={cn("shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold", open ? "text-accent" : "text-foreground-muted")}>{open ? "Done" : count ? "Change" : "Get one"}</span>
                      </button>
                      {open && (
                        <div className="mx-1 mb-2 mt-1 rounded-[18px] bg-overlay-hover p-3">
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <p className="text-[13px] font-semibold text-foreground">Choose your {SLOTS.find((x) => x.slot === slot)!.title.toLowerCase()}</p>
              {eq[slot] && <button onClick={() => void r.equip(slot, null)} className="rounded-full px-3 py-1 text-[12px] font-semibold text-foreground-muted hover-surface">Take off</button>}
            </div>
            {SHOP.filter((i) => i.kind === SLOT_KIND[slot] && owns(i)).length === 0 ? (
              <p className="px-1 pb-1 text-[13px] text-foreground-muted">Nothing here yet. <button onClick={goShop} className="font-semibold text-accent">Find one in the shop</button></p>
            ) : (
              <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {SHOP.filter((i) => i.kind === SLOT_KIND[slot] && owns(i)).map((i) => (
                  <li key={i.id} className="shrink-0">
                    <button type="button" onClick={(e) => wear(i, e.currentTarget)} className={cn("shop-card flex w-28 flex-col", rarityClass(i))} data-on={eq[slot] === i.id || undefined}>
                      <span className={cn("shop-card-stage relative grid h-16 place-items-center overflow-hidden", fillsStage(i) && "p-0")}>
                        {i.kind === "title" ? <span className="px-1 text-center text-[11px] font-bold leading-tight text-foreground">{i.name}</span> : i.kind === "effect" || i.kind === "sound" ? <span className="grid size-9 place-items-center rounded-full bg-[var(--rar)] text-[11px] font-bold text-white">{i.kind === "effect" ? "FX" : "♪"}</span> : <ArtFit still scale="0.75" item={i} size="md" initials={initials} icon={eq.icon} theme={theme} />}
                        {eq[slot] === i.id && <span className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-[var(--rar)] text-white"><Check className="size-3" weight="bold" /></span>}
                      </span>
                      <span className="truncate px-2 py-1.5 text-left text-[12px] font-semibold text-foreground">{i.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Sets */}
      <section className="reward-glass rounded-[26px] p-3 sm:p-4">
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          <h2 className="flex items-center gap-2 text-[18px] font-bold tracking-[-0.02em] text-foreground"><Layers className="size-5" /> Sets</h2>
          <button onClick={goShop} className="hover-surface flex h-8 items-center gap-0.5 rounded-full px-2.5 text-[13px] font-semibold text-accent">Shop sets <ArrowRight className="size-3.5" /></button>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SETS.map((s) => {
            const pieces = setPieces(s.id);
            const have = pieces.filter(owns).length;
            const done = r.owns(s.reward);
            return (
              <li key={s.id} className="flex items-center gap-3 rounded-[18px] bg-overlay-hover p-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[14px] text-[13px] font-bold text-white" style={{ background: s.color }}>{have}/{pieces.length}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{s.name}</span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-overlay-hover-strong"><span className="block h-full rounded-full" style={{ width: `${(have / pieces.length) * 100}%`, background: s.color }} /></span>
                </span>
                {done && <Check className="size-4 shrink-0 text-success" weight="bold" />}
              </li>
            );
          })}
        </ul>
      </section>

      {/* The book */}
      <section className="reward-glass rounded-[26px] p-3 sm:p-4">
        <div className="mb-3 px-1">
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-foreground">The book</h2>
          <p className="text-[13px] text-foreground-muted">Every piece there is. The empty spots are still out there.</p>
        </div>
        <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {BOOK.map((b) => {
            const list = all.filter((i) => i.kind === b.kind);
            const have = list.filter(owns).length;
            return (
              <button key={b.kind} onClick={() => setPage(b.kind)} aria-pressed={page === b.kind} className={cn("flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold", page === b.kind ? "bg-accent-soft text-accent" : "hover-surface text-foreground-muted hover:text-foreground")}>
                {b.title}
                <span className="text-[12px] tabular-nums opacity-70">{have}/{list.length}</span>
              </button>
            );
          })}
        </div>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {all
            .filter((i) => i.kind === page)
            .sort((a, b) => Number(owns(b)) - Number(owns(a)) || RARITIES.indexOf(b.rarity ?? "common") - RARITIES.indexOf(a.rarity ?? "common"))
            .map((i) => {
              const have = owns(i);
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={(e) => (have ? wear(i, e.currentTarget) : goShop())}
                    title={have ? `${i.name}: tap to ${isWorn(i) ? "take off" : "wear"}` : `${i.name}: find it in the shop`}
                    className={cn("shop-card flex w-full flex-col", rarityClass(i), !have && "book-missing")}
                  >
                    <span className={cn("shop-card-stage relative grid h-16 place-items-center overflow-hidden", fillsStage(i) && "p-0")}>
                      {!have ? <Lock className="size-4 text-foreground-muted" /> : i.kind === "title" ? <span className="px-1 text-center text-[10px] font-bold leading-tight text-foreground">{i.name}</span> : i.kind === "effect" || i.kind === "sound" ? <span className="grid size-8 place-items-center rounded-full bg-[var(--rar)] text-[10px] font-bold text-white">{i.kind === "effect" ? "FX" : "♪"}</span> : <ArtFit still scale="0.7" item={i} size="md" initials={initials} icon={eq.icon} theme={theme} />}
                      {have && isWorn(i) && <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-[var(--rar)] text-white"><Check className="size-2.5" weight="bold" /></span>}
                      {have && i.supply && <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-1.5 text-[10px] font-bold text-white">#{market?.editions[i.id] ?? "?"}</span>}
                    </span>
                    <span className="truncate px-1.5 py-1 text-left text-[11px] font-semibold text-foreground">{have ? i.name : rarityName(i)}</span>
                  </button>
                </li>
              );
            })}
        </ul>
      </section>
    </div>
  );
}

function Stat({ n, label }: { n: number | string; label: string }) {
  return (
    <div className="rounded-[16px] bg-overlay-hover px-3 py-2.5">
      <p className="text-[22px] font-bold leading-none tabular-nums tracking-[-0.03em] text-foreground">{typeof n === "number" ? n.toLocaleString() : n}</p>
      <p className="mt-1 text-[11px] font-semibold leading-tight text-foreground-muted">{label}</p>
    </div>
  );
}
