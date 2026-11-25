"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { motion } from "framer-motion";
import { Check, Lock, RefreshCw, RotateCcw, Sparkles } from "@/components/icons";
import { AvatarArt, bustFor } from "@/components/rewards/avatar-art";
import { Gem } from "@/components/rewards/art";
import { rarityClass, rarityName } from "@/components/rewards/item-art";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Switch } from "@/components/ui/switch";
import { AVATAR_ITEMS, priceFor, type ShopItem } from "@/lib/rewards/catalog";
import { SHAPES } from "@/lib/rewards/avatar-map";
import { BROWS, EYES, MOUTHS, DEFAULT_AVATAR, FREE, FREE_LABEL, HAIR_COLORS, OUTFIT_COLORS, PART_LABEL, SKINS, SUBJECTS, type AvatarConfig, type AvatarPart } from "@/lib/rewards/avatar";
import { playFx } from "@/lib/rewards/fx";
import { useMe } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { useRewards } from "@/lib/use-rewards";

type R = ReturnType<typeof useRewards>;
const PARTS: AvatarPart[] = ["hair", "face", "outfit", "hat", "acc", "bg"];
const NONE = "__none";

/** One choice in a part's grid: a free piece, a shop piece, or "none". */
type Choice = { id: string; label: string; item: ShopItem | null };
function choicesFor(part: AvatarPart): Choice[] {
  const free = FREE[part].map((id) => ({ id, label: FREE_LABEL[id] ?? id, item: null }));
  const none = part === "hat" || part === "acc" ? [{ id: NONE, label: "None", item: null }] : [];
  const shop = AVATAR_ITEMS.filter((i) => i.part === part).map((i) => ({ id: i.id, label: i.name, item: i }));
  return [...none, ...free, ...shop];
}

/**
 * The avatar studio (like a dressing room): a big live avatar, a tab for
 * each part, swatches for colors, and a grid where tapping anything tries it
 * on. Pieces you don't own are shown on you first; saving buys them in one
 * go, and pieces you earn say exactly what to finish.
 */
export function AvatarStudio({ r, name }: { r: R; name: string }) {
  const { data: me } = useMe();
  const userId = me?.user?.id ?? null;
  const today = DateTime.now().toISODate()!;
  const saved = useMemo(() => ({ ...DEFAULT_AVATAR, ...(r.avatar ?? {}) }), [r.avatar]);
  const [draft, setDraft] = useState<AvatarConfig>(saved);
  const [part, setPart] = useState<AvatarPart>("hair");
  // Inside Face: the whole expression, or just the eyes, brows or mouth.
  const [tune, setTune] = useState<"face" | "shape" | "eyes" | "brows" | "mouth">("face");
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(0);

  const price = (i: ShopItem) => priceFor(i, today, userId);
  const value = (p: AvatarPart) => (p === "hat" || p === "acc" ? (draft[p] ?? NONE) : draft[p]);
  const set = (p: AvatarPart, id: string) => {
    // A new expression starts clean; fine-tuning comes after.
    setDraft((d) => ({ ...d, [p]: id === NONE ? null : id, ...(p === "face" ? { eyes: null, brows: null, mouth: null } : {}) }));
    setPop((n) => n + 1);
  };

  // What you're trying on that isn't yours yet.
  const trying = PARTS.map((p) => draft[p]).filter((id): id is string => !!id && id.startsWith("av-") && !r.owns(id)).map((id) => AVATAR_ITEMS.find((i) => i.id === id)!).filter(Boolean);
  const toBuy = trying.filter((i) => i.price > 0);
  const toEarn = trying.filter((i) => i.price <= 0);
  const cost = toBuy.reduce((n, i) => n + price(i), 0);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved) || !r.avatar;

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      for (const i of toBuy) if (!(await r.purchase(i.id, i.name))) return;
      if (await r.saveAvatar(draft, r.avatar ? undefined : true)) playFx("fx-confetti", window.innerWidth / 2, window.innerHeight / 3);
    } finally {
      setBusy(false);
    }
  }
  function shuffle() {
    const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
    const mine = (p: AvatarPart) => choicesFor(p).filter((c) => c.id === NONE || !c.item || r.owns(c.id)).map((c) => c.id);
    setDraft({
      skin: pick([...SKINS]), hairColor: pick([...HAIR_COLORS]), outfitColor: pick([...OUTFIT_COLORS]),
      hair: pick(mine("hair")), face: pick(mine("face")), outfit: pick(mine("outfit")), bg: pick(mine("bg")),
      hat: ((h) => (h === NONE ? null : h))(pick(mine("hat"))), acc: ((a) => (a === NONE ? null : a))(pick(mine("acc"))),
    });
    setPop((n) => n + 1);
  }

  const colors = part === "face" ? { key: "skin" as const, label: "Skin", list: SKINS } : part === "hair" ? { key: "hairColor" as const, label: "Hair color", list: HAIR_COLORS } : part === "outfit" ? { key: "outfitColor" as const, label: "Outfit color", list: OUTFIT_COLORS } : null;

  return (
    <div className="grid gap-4 @min-[58rem]/rw:grid-cols-[minmax(0,320px)_minmax(0,1fr)] @min-[58rem]/rw:items-start">
      {/* The stage */}
      <section className="glass rw-card flex flex-col items-center gap-4 p-5 @min-[58rem]/rw:sticky @min-[58rem]/rw:top-4 @max-[58rem]/rw:grid @max-[58rem]/rw:grid-cols-[auto_1fr] @max-[58rem]/rw:items-start @max-[58rem]/rw:gap-x-5 @max-[58rem]/rw:gap-y-3">
        <motion.div key={pop} initial={{ scale: 0.94 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 520, damping: 22 }} className="w-full max-w-[260px] overflow-hidden rounded-[32px] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.5)] @max-[58rem]/rw:row-span-4 @max-[58rem]/rw:w-[150px] @max-[38rem]/rw:w-[112px]">
          <AvatarArt config={draft} className="aspect-square w-full" />
        </motion.div>
        <div className="text-center @max-[58rem]/rw:text-left">
          <p className="text-[20px] font-bold tracking-[-0.02em] text-foreground">{name.split(" ")[0] || "You"}</p>
          <p className="text-[13px] text-foreground-muted">{r.avatar ? "Tap anything to try it on" : "Make it yours, then save"}</p>
        </div>
        <div className="flex w-full gap-2">
          <button type="button" onClick={shuffle} className="rw-btn rw-btn-ghost h-10 flex-1 px-3 text-[14px]"><RefreshCw className="size-4" /> Shuffle</button>
          <button type="button" onClick={() => { setDraft(saved); setPop((n) => n + 1); }} disabled={!changed || !r.avatar} className="rw-btn rw-btn-ghost h-10 flex-1 px-3 text-[14px]"><RotateCcw className="size-4" /> Undo</button>
        </div>

        {/* What saving does */}
        {toEarn.length > 0 ? (
          <div className="w-full rounded-[18px] bg-overlay-hover p-3 text-[13px] leading-snug text-foreground-muted">
            <p className="flex items-center gap-1.5 font-semibold text-foreground"><Lock className="size-3.5" /> Not earned yet</p>
            {toEarn.map((i) => <p key={i.id} className="mt-1"><span className="font-semibold text-foreground">{i.name}:</span> {i.desc.toLowerCase()}</p>)}
          </div>
        ) : null}
        <button type="button" onClick={() => void save()} disabled={busy || !changed || toEarn.length > 0 || cost > r.balance} className="rw-btn h-12 w-full text-[15px]">
          {busy ? "Saving" : toBuy.length ? <>Get {toBuy.length === 1 ? "it" : `all ${toBuy.length}`} and save · <Gem className="size-4" /> <span className="tabular-nums">{cost.toLocaleString()}</span></> : changed ? <><Check className="size-4" weight="bold" /> Save avatar</> : "Saved"}
        </button>
        {toBuy.length > 0 && cost > r.balance && <p className="-mt-2 text-[12px] font-semibold text-foreground-muted">{(cost - r.balance).toLocaleString()} more gems needed</p>}

        {r.avatar && (
          <label className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-overlay-hover px-3.5 py-2.5 text-[14px] font-semibold text-foreground">
            <span>
              Use as my picture
              <span className="block text-[12px] font-normal text-foreground-muted">Friends and your League see it</span>
            </span>
            <Switch checked={r.avatarPic} onCheckedChange={(v) => void r.setAvatarPic(v)} />
          </label>
        )}
      </section>

      {/* The wardrobe */}
      <section className="glass rw-card flex min-w-0 flex-col gap-3 p-3 sm:p-4">
        {/* On a phone the big preview scrolls away, so a small one rides along with the tabs. */}
        <div className="flex items-center gap-2 @max-[58rem]/rw:sticky @max-[58rem]/rw:top-0 @max-[58rem]/rw:z-10 @max-[58rem]/rw:-mx-3 @max-[58rem]/rw:-mt-3 @max-[58rem]/rw:rounded-t-[inherit] @max-[58rem]/rw:bg-surface/90 @max-[58rem]/rw:px-3 @max-[58rem]/rw:py-2 @max-[58rem]/rw:backdrop-blur-md">
          <span className="hidden size-11 shrink-0 overflow-hidden rounded-[13px] @max-[58rem]/rw:block"><AvatarArt config={draft} bust className="size-full" /></span>
          <div className="-mx-1 min-w-0 flex-1 overflow-x-auto px-1 [scrollbar-width:none]">
            <SlidingSegment value={part} onChange={setPart} options={PARTS.map((p) => ({ value: p, label: PART_LABEL[p] }))} label="Avatar part" itemClassName="whitespace-nowrap px-3.5 py-1.5 text-[14px]" />
          </div>
        </div>

        {colors && (
          <div className="flex items-center gap-3 px-1">
            <span className="w-[76px] shrink-0 text-[13px] font-semibold text-foreground-muted">{colors.label}</span>
            <div className="-my-1 flex gap-2 overflow-x-auto py-1 [scrollbar-width:none]">
              {colors.list.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => { setDraft((d) => ({ ...d, [colors.key]: c })); setPop((n) => n + 1); }}
                  aria-label={`${colors.label} ${c}`}
                  aria-pressed={draft[colors.key] === c}
                  className={cn("size-8 shrink-0 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-shadow", draft[colors.key] === c ? "ring-2 ring-accent" : "ring-1 ring-black/10")}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        )}

        {part === "face" && (
          <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
            <SlidingSegment value={tune} onChange={setTune} size="sm" options={[{ value: "face", label: "Expression" }, { value: "shape", label: "Shape" }, { value: "eyes", label: "Eyes" }, { value: "brows", label: "Brows" }, { value: "mouth", label: "Mouth" }]} label="Face" itemClassName="whitespace-nowrap px-3 py-1 text-[13px]" />
          </div>
        )}

        {part === "face" && tune !== "face" ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2.5">
            {Object.entries(tune === "shape" ? SHAPES : tune === "eyes" ? EYES : tune === "brows" ? BROWS : MOUTHS).map(([id, label]) => {
              const on = tune === "shape" ? (draft.shape ?? "round") === id : draft[tune] === id;
              return (
                <li key={id}>
                  <button type="button" aria-pressed={on} data-on={on ? "" : undefined} onClick={() => { setDraft((d) => ({ ...d, [tune]: tune === "shape" ? (id === "round" ? null : id) : on ? null : id })); setPop((n) => n + 1); }} className="shop-card rarity-common flex w-full flex-col text-left">
                    <span className="shop-card-stage relative block aspect-square overflow-hidden p-0">
                      <AvatarArt config={{ ...draft, [tune]: id }} bust className="size-full" />
                      {on && <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-white shadow"><Check className="size-3.5" weight="bold" /></span>}
                    </span>
                    <span className="truncate px-2.5 pb-2 pt-1.5 text-[13px] font-semibold text-foreground">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2.5">
          {choicesFor(part).map((c) => {
            const on = value(part) === c.id;
            const i = c.item;
            const mine = !i || r.owns(c.id);
            const earn = i && i.price <= 0;
            const progress = earn && i.subject ? `${Math.min(r.earn.subjects[i.subject], i.count ?? 0)}/${i.count}` : null;
            const preview = { ...draft, [part]: c.id === NONE ? null : c.id };
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => set(part, c.id)}
                  aria-pressed={on}
                  className={cn("shop-card flex w-full flex-col text-left", i ? rarityClass(i) : "rarity-common")}
                  data-on={on ? "" : undefined}
                >
                  <span className="shop-card-stage relative block aspect-square overflow-hidden p-0">
                    <AvatarArt config={preview} bust={bustFor(part, c.id)} className={cn("size-full", !mine && "opacity-90")} />
                    {on && <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-white shadow"><Check className="size-3.5" weight="bold" /></span>}
                    {earn && !mine && <span className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/55 text-white"><Lock className="size-3.5" /></span>}
                  </span>
                  <span className="flex flex-col gap-0.5 px-2.5 pb-2.5 pt-2">
                    <span className="truncate text-[13px] font-semibold text-foreground">{c.label}</span>
                    <span className="flex items-center gap-1 truncate text-[12px] font-semibold">
                      {!i ? (
                        <span className="text-foreground-muted">Free</span>
                      ) : mine ? (
                        <span className="text-accent">{earn ? "Earned" : "Owned"}</span>
                      ) : earn ? (
                        <span className="truncate" style={{ color: i.subject ? SUBJECTS[i.subject].color : "var(--rar)" }}>{i.giftOnly ? "Contest prize" : `${progress ?? rarityName(i)} ${i.subject ? SUBJECTS[i.subject].name : "award"}`}</span>
                      ) : (
                        <>
                          <Gem className="size-3" />
                          <span className="tabular-nums text-foreground">{price(i).toLocaleString()}</span>
                          {price(i) < i.price && <span className="tabular-nums text-foreground-muted line-through">{i.price}</span>}
                        </>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        )}
        <p className="flex items-center gap-1.5 px-1 text-[12px] text-foreground-muted">
          <Sparkles className="size-3.5" /> Locked pieces come from finishing work: class collections and awards. Pieces in today&apos;s daily shop are on sale.
        </p>
      </section>
    </div>
  );
}
