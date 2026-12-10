"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock, Heart, Lock, Play } from "@/components/icons";
import { Gem } from "@/components/rewards/art";
import { AvatarArt, bustFor, withPiece } from "@/components/rewards/avatar-art";
import { ArtFit, ItemArt, fillsStage } from "@/components/rewards/item-art";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { RARITY, SLOT_KIND, priceFor, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { BADGES } from "@/lib/rewards/engine";
import { DEFAULT_AVATAR, OPTIONAL, SUBJECTS, upgradeAvatar, type AvatarConfig, type AvatarPart } from "@/lib/rewards/avatar";
import { collectionById, collectionOf, isNew, itemAvailability, shelfOf } from "@/lib/rewards/shop";
import { SELL_FLOOR_DAYS, SELL_FULL_DAYS, sellValue, sellable } from "@/lib/rewards/sell";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { useRewards } from "@/lib/use-rewards";

/*
 * One piece, the same everywhere in Style: a card (Shop, Collection,
 * collection pages) and its detail sheet, where you preview, buy, wear or
 * save it for later. Rarity is the card's light: a tint on the stage, a
 * colored edge from Rare up, a foil edge on Legendary and Mythic, and the
 * rarity's name in its color under the piece.
 */

export type R = ReturnType<typeof useRewards>;
const BADGE_NAME: Record<string, string> = Object.fromEntries(BADGES.map((b) => [b.id, b.name]));
export const today = () => DateTime.now().toISODate()!;

export const slotOf = (k: ShopItem["kind"]): Slot | null => (Object.keys(SLOT_KIND) as Slot[]).find((s) => SLOT_KIND[s] === k) ?? null;
export const rarityOfItem = (i: ShopItem) => i.rarity ?? "common";
export const rarityLabel = (i: ShopItem) => RARITY[rarityOfItem(i)].label;
export const isEarned = (i: ShopItem) => i.price === 0 && (!!i.badge || !!i.subject);

/** Everything Style needs to know about a piece for this student. */
export function useItemState(r: R) {
  const avatar = useMemo(() => upgradeAvatar(r.avatar ?? DEFAULT_AVATAR), [r.avatar]);
  const earnedBadges = useMemo(() => new Set((r.progress?.badges ?? []).filter((b) => b.earned).map((b) => b.id)), [r.progress]);
  const owns = (i: ShopItem) => (i.kind === "title" && i.badge ? earnedBadges.has(i.badge) : r.owns(i.id));
  const wearing = (i: ShopItem) => {
    if (i.kind === "avatar") return !!r.avatar && (avatar as Record<string, unknown>)[i.part ?? ""] === i.id;
    const s = slotOf(i.kind);
    return !!s && r.equipped[s] === i.id;
  };
  /** Puts a piece on (or takes it off). Avatar pieces change your saved look. */
  const wear = async (i: ShopItem, on = true) => {
    if (i.kind === "avatar") {
      const part = i.part as AvatarPart;
      if (!on && !OPTIONAL[part]) return false;
      const next: AvatarConfig = { ...avatar, [part]: on ? i.id : null };
      return r.saveAvatar(next, r.avatar ? undefined : true);
    }
    const s = slotOf(i.kind);
    if (!s) return false;
    const ok = await r.equip(s, on ? i.id : null);
    // A profile picture shows instead of the character (or initials) when
    // you put it on, and the character comes back when you take it off.
    if (ok && i.kind === "icon") {
      if (on && r.mono) await r.setMono(null);
      if (r.avatar && r.avatarPic === on) await r.setAvatarPic(!on);
    }
    return ok;
  };
  return { avatar, owns, wearing, wear, earnedBadges };
}

/** How far along an earned piece is. */
export function earnProgress(r: R, i: ShopItem): { have: number; need: number; line: string } | null {
  if (!isEarned(i)) return null;
  if (i.subject) {
    const need = i.count ?? 1;
    return { have: Math.min(need, r.earn.subjects[i.subject] ?? 0), need, line: `${SUBJECTS[i.subject].name}: ${i.desc}` };
  }
  if (i.badge) {
    const b = r.progress?.badges.find((x) => x.id === i.badge);
    return { have: b?.earned ? 1 : 0, need: 1, line: `${BADGE_NAME[i.badge] ? `Earn the “${BADGE_NAME[i.badge]}” award.` : "Earn the matching award."} ${b && !b.earned ? `${b.value} of ${b.goal}` : ""}`.trim() };
  }
  return null;
}

/** How big each kind's art may grow on a card: small art (a ring, a flame)
 * would otherwise float in an empty tile. ArtFit still keeps it inside. */
const CARD_SCALE: Partial<Record<ShopItem["kind"], number>> = { frame: 1.5, flame: 1.7, pet: 1.25, icon: 1.5, namestyle: 1.4, effect: 1.5, sound: 1.3, title: 1.15 };

/** The art for a piece, drawn on you where it can be. */
export function PieceArt({ item, avatar, size = "md" }: { item: ShopItem; avatar: AvatarConfig; size?: "md" | "lg" }) {
  if (item.kind === "avatar") {
    const part = item.part ?? "head";
    return <AvatarArt config={withPiece(avatar, part, item.id)} bust={bustFor(part)} className="size-full" />;
  }
  if (item.kind === "title") return <span className="art-title-chip rounded-full px-3 py-1.5 text-center text-[13px] font-semibold leading-tight">{item.name}</span>;
  // A banner on a tile is shown whole, as a small strip (like it sits on a
  // profile), instead of a cropped close-up filling the tile. Full size on tap.
  if (item.kind === "banner" && size === "md") return <span className="relative block aspect-[5/2] w-[92%] overflow-hidden rounded-[10px] shadow-[0_6px_16px_-8px_rgba(0,0,0,.45)]"><ItemArt still item={item} size="sm" /></span>;
  return fillsStage(item) ? <ItemArt still item={item} size={size} /> : <ArtFit still scale={size === "lg" ? "1" : String(CARD_SCALE[item.kind] ?? 0.8)} item={item} size={size} />;
}

export function RarityPill({ item, className, compact = false }: { item: ShopItem; className?: string; compact?: boolean }) {
  const r = rarityOfItem(item);
  if (compact) return <span title={RARITY[r].label} aria-label={RARITY[r].label} className={cn("sx-rarity inline-flex items-center", `rarity-${r}`, className)}><span aria-hidden className="sx-rarity-gem" /></span>;
  return (
    <span className={cn("sx-rarity inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.06em]", `rarity-${r}`, className)}>
      <span aria-hidden className="sx-rarity-gem" />
      {RARITY[r].label}
    </span>
  );
}

function Tag({ tag }: { tag: "limited" | "seasonal" | "new" | "earned" }) {
  const label = { limited: "Limited", seasonal: "Seasonal", new: "New", earned: "Earn it" }[tag];
  return <span className={cn("sx-tag", `sx-tag-${tag}`)}>{label}</span>;
}

/** A piece's card. */
export function ItemCard({ r, item, onOpen, dense = false, fresh = false }: { r: R; item: ShopItem; onOpen: (i: ShopItem) => void; dense?: boolean; fresh?: boolean }) {
  const s = useItemState(r);
  const day = today();
  const owned = s.owns(item);
  const on = owned && s.wearing(item);
  const avail = itemAvailability(item, day);
  const tag = owned ? (fresh ? "new" : null) : avail.tag === "limited" || avail.tag === "seasonal" ? avail.tag : isEarned(item) ? "earned" : isNew(item, day) ? "new" : null;
  const prog = !owned ? earnProgress(r, item) : null;
  const rar = rarityOfItem(item);
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={() => onOpen(item)}
        aria-label={`${item.name}, ${RARITY[rar].label}${owned ? (on ? ", equipped" : ", owned") : isEarned(item) ? ", earn it" : `, ${priceFor(item, day)} gems`}`}
        className={cn("sx-card group relative flex w-full flex-col text-left", `rarity-${rar}`, on && "sx-card-on", owned && "sx-card-owned")}
      >
        <span className={cn("sx-stage relative grid aspect-square w-full place-items-center overflow-hidden", item.kind === "avatar" || (fillsStage(item) && item.kind !== "banner") ? "p-0" : "p-2")}>
          <span className="sx-stage-art grid size-full place-items-center [&>*]:max-h-full [&>*]:max-w-full">
            <PieceArt item={item} avatar={s.avatar} />
          </span>
          {tag && <span className="absolute left-1.5 top-1.5"><Tag tag={tag} /></span>}
          <AnimatePresence initial={false}>
            {on && <motion.span key="on" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }} transition={SPRING.snappy} className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-accent-foreground shadow-sm"><Check className="size-3.5" weight="bold" /></motion.span>}
          </AnimatePresence>
          {(item.kind === "effect" || item.kind === "sound") && <span className="absolute bottom-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-surface/85 text-foreground-muted opacity-0 shadow-sm transition-opacity group-hover:opacity-100"><Play className="size-3" weight="bold" /></span>}
        </span>
        <span className={cn("flex min-w-0 flex-col gap-0.5 px-2 pb-2 pt-1.5", dense && "pb-1.5")}>
          <span className="truncate text-[13px] font-semibold leading-tight text-foreground">{item.name}</span>
          <span className="flex min-h-[16px] items-center justify-between gap-1">
            <RarityPill item={item} className="min-w-0 truncate" />
            {owned ? (
              <span className={cn("flex shrink-0 items-center gap-0.5 text-[11px] font-semibold", on ? "text-accent" : "text-foreground-muted")}>{on ? "Equipped" : <><Check className="size-3" weight="bold" />Owned</>}</span>
            ) : prog ? (
              <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-semibold tabular-nums text-foreground-muted"><Lock className="size-3" />{prog.need > 1 ? `${prog.have}/${prog.need}` : ""}</span>
            ) : item.giftOnly ? (
              <Lock className="size-3 shrink-0 text-foreground-subtle" />
            ) : (
              <span className="flex shrink-0 items-center gap-0.5 text-[12px] font-semibold tabular-nums text-foreground">
                {priceFor(item, day) < item.price && <s className="mr-0.5 font-medium text-foreground-subtle">{item.price.toLocaleString()}</s>}
                <Gem className="size-3" />{priceFor(item, day).toLocaleString()}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

const KIND_LABEL: Partial<Record<ShopItem["kind"], string>> = { frame: "Frame", banner: "Banner", namestyle: "Name color", flame: "Streak flame", title: "Title", glow: "Glow", effect: "Check-off effect", sound: "Check-off sound", pet: "Companion" };
export const kindLabel = (i: ShopItem) => (i.kind === "avatar" ? (shelfOf(i)?.label.replace(/s$/, "").replace(/^Glasse$/, "Glasses").replace(/^Backdrop$/, "Backdrop") ?? "Avatar") : KIND_LABEL[i.kind] ?? "Piece");

/**
 * The detail sheet: a big preview on you, where it's from, whether it's
 * leaving, and the one action that fits (get, wear, take off, or how to
 * earn it). Buying turns into a short unlock moment in place.
 */
export function ItemSheet({ r, item, onClose, onCollection, onCustomize }: { r: R; item: ShopItem | null; onClose: () => void; onCollection?: (id: string) => void; onCustomize?: (i: ShopItem) => void }) {
  // The last piece stays drawn while the sheet slides away.
  const [shown, setShown] = useState<ShopItem | null>(item);
  if (item && item !== shown) setShown(item);
  const s = useItemState(r);
  const [busy, setBusy] = useState(false);
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [selling, setSelling] = useState(false);
  if (!item && unlocked) setUnlocked(null);
  if (!item && selling) setSelling(false);
  const i = item ?? shown;
  if (!i) return null;
  const day = today();
  const owned = s.owns(i);
  const on = owned && s.wearing(i);
  const avail = itemAvailability(i, day);
  const prog = earnProgress(r, i);
  const col = collectionOf(i);
  const colInfo = col ? collectionById(col) : null;
  // The Weekly drop price, when this piece is in this week's drop.
  const cost = priceFor(i, day);
  const short = cost - r.balance;
  const buyable = !owned && !isEarned(i) && !i.giftOnly && i.price > 0 && avail.tag !== "gone";
  const wished = r.wishlist.includes(i.id);
  const fresh = unlocked === i.id;
  const canTakeOff = i.kind !== "avatar" || !!OPTIONAL[i.part ?? "head"];
  const sellFor = owned && r.owns(i.id) && sellable(i) ? sellValue(i, r.boughtAt(i.id)) : 0;
  const inLook = i.kind === "avatar" && on;

  async function sell() {
    if (!i || busy) return;
    setBusy(true);
    try {
      if (await r.sell(i.id, i.name, sellFor)) onClose();
    } finally {
      setBusy(false);
      setSelling(false);
    }
  }

  async function get() {
    if (!i || busy) return;
    setBusy(true);
    try {
      if (await r.purchase(i.id, i.name)) {
        setUnlocked(i.id);
        const big = rarityOfItem(i) === "epic" || rarityOfItem(i) === "legendary" || rarityOfItem(i) === "mythic";
        playFx(big ? "fx-confetti" : "fx-stars", window.innerWidth / 2, window.innerHeight / 2.6);
        if (r.wishlist.includes(i.id)) void r.setWishlist(r.wishlist.filter((x) => x !== i.id));
      }
    } finally {
      setBusy(false);
    }
  }
  async function toggleWear() {
    if (!i || busy) return;
    setBusy(true);
    try {
      await s.wear(i, !on);
      if (i.kind === "sound" && !on) playRewardSound(i.id);
    } finally {
      setBusy(false);
    }
  }
  const rar = rarityOfItem(i);
  // Effects and sounds play when you tap anywhere on the preview.
  const playable = i.kind === "effect" || i.kind === "sound";
  const play = (e: React.MouseEvent<HTMLElement>) => {
    if (i.kind === "sound") return playRewardSound(i.id);
    const b = e.currentTarget.closest(".sx-sheet-stage")?.getBoundingClientRect();
    playFx(i.id, b ? b.left + b.width / 2 : e.clientX, b ? b.top + b.height / 2 : e.clientY);
  };

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent phone="sheet" className="sx-sheet max-w-[440px] overflow-hidden p-0">
        <div className={cn("sx-sheet-stage relative grid place-items-center overflow-hidden", `rarity-${rar}`, fresh && "sx-unlocked")}>
          <span aria-hidden className="sx-rays" />
          {playable && <button type="button" onClick={play} aria-label={`Play ${i.name}`} className="absolute inset-0 z-[1] cursor-pointer" />}
          <motion.div key={`${i.id}-${fresh}`} initial={{ scale: fresh ? 0.7 : 0.94, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={fresh ? { type: "spring", stiffness: 300, damping: 14 } : SPRING.snappy} className={cn("relative grid place-items-center", i.kind === "avatar" ? "size-[200px] overflow-hidden rounded-[40px] shadow-[var(--lg-shadow-3)]" : "min-h-[180px] w-full px-6 py-8")}>
            <PieceArt item={i} avatar={s.avatar} size="lg" />
          </motion.div>
          {playable && (
            <span className="pointer-events-none absolute inset-x-0 bottom-3 z-[2] flex justify-center">
              <button type="button" onClick={play} className="glass-control pointer-events-auto flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-foreground transition-transform active:scale-95">
                <Play className="size-3.5" weight="bold" /> Play
              </button>
            </span>
          )}
        </div>
        <div className="flex flex-col gap-4 p-5 pt-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <RarityPill item={i} />
              <span className="text-[12px] font-semibold text-foreground-muted">{kindLabel(i)}</span>
              {i.supply && <span className="text-[12px] font-semibold text-foreground-muted">· Numbered, {i.supply} ever</span>}
            </div>
            <DialogTitle className="text-[24px] font-bold tracking-[-0.03em] text-foreground">{fresh ? `${i.name} is yours` : i.name}</DialogTitle>
            <DialogDescription className="text-[14px] text-foreground-muted">{i.desc}</DialogDescription>
          </div>

          {(avail.tag === "limited" || avail.tag === "seasonal" || avail.tag === "gone") && !isEarned(i) && (
            <p className={cn("flex items-start gap-2 rounded-[14px] px-3 py-2.5 text-[13px] font-medium", avail.tag === "limited" ? "sx-note-limited" : "bg-[var(--lg-fill-platter)] text-foreground-muted")}>
              <Clock className="mt-0.5 size-4 shrink-0" /> {owned ? (avail.tag === "limited" ? "From a limited drop. You'll always keep it." : avail.text) : avail.text}
            </p>
          )}
          {prog && !owned && (
            <div className="rounded-[14px] bg-[var(--lg-fill-platter)] px-3 py-2.5">
              <p className="text-[13px] font-medium text-foreground">{prog.line}</p>
              {prog.need > 1 && (
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--lg-fill-well)]"><span className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(prog.have / prog.need) * 100}%` }} /></span>
              )}
            </div>
          )}
          {colInfo && (
            <button type="button" onClick={() => onCollection?.(colInfo.id)} disabled={!onCollection} className="sx-col-chip flex items-center gap-2.5 rounded-[14px] px-3 py-2 text-left disabled:cursor-default" style={{ "--c1": colInfo.color, "--c2": colInfo.color2 } as React.CSSProperties}>
              <span aria-hidden className="size-7 shrink-0 rounded-[9px]" style={{ background: `linear-gradient(135deg, ${colInfo.color}, ${colInfo.color2})` }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-muted">Collection</span>
                <span className="block truncate text-[14px] font-semibold text-foreground">{colInfo.name}</span>
              </span>
              {onCollection && <span className="text-[13px] font-semibold text-accent">See all</span>}
            </button>
          )}

          <div className="flex items-center gap-2">
            {!owned && buyable && (
              <button type="button" onClick={() => void r.setWishlist(wished ? r.wishlist.filter((x) => x !== i.id) : [...r.wishlist, i.id].slice(-12))} aria-pressed={wished} aria-label={wished ? "Saved for later" : "Save for later"} className={cn("rw-btn rw-btn-ghost size-12 shrink-0 p-0", wished && "text-rose-500")}>
                <Heart className="size-5" weight={wished ? "bold" : "linear"} />
              </button>
            )}
            {owned ? (
              on && !canTakeOff ? (
                <span className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--lg-fill-platter)] text-[15px] font-semibold text-foreground-muted"><Check className="size-4" weight="bold" /> Equipped</span>
              ) : (
                <button type="button" onClick={() => void toggleWear()} disabled={busy} className={cn("rw-btn h-12 flex-1 text-[15px]", on && "rw-btn-ghost")}>
                  {on ? "Unequip" : fresh ? "Equip it now" : "Equip"}
                </button>
              )
            ) : buyable ? (
              short > 0 ? (
                <span className="flex h-12 flex-1 flex-col items-center justify-center rounded-full bg-[var(--lg-fill-platter)] text-center leading-tight">
                  <span className="flex items-center gap-1 text-[15px] font-semibold tabular-nums text-foreground"><Gem className="size-4" />{cost.toLocaleString()}</span>
                  <span className="text-[11px] font-semibold tabular-nums text-foreground-muted">{short.toLocaleString()} more to go</span>
                </span>
              ) : (
                <button type="button" onClick={() => void get()} disabled={busy} className="rw-btn h-12 flex-1 text-[15px]">
                  {busy ? "Getting it" : <>Get <Gem className="size-4" /><span className="tabular-nums">{cost.toLocaleString()}</span>{cost < i.price && <s className="ml-1 text-[13px] font-medium opacity-60">{i.price.toLocaleString()}</s>}</>}
                </button>
              )
            ) : (
              <span className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--lg-fill-platter)] text-[14px] font-semibold text-foreground-muted">
                <Lock className="size-4" /> {isEarned(i) ? "Earned by doing the work" : i.giftOnly ? "Given by Docket" : "Not sold right now"}
              </span>
            )}
          </div>
          {owned && i.kind === "avatar" && onCustomize && (
            <button type="button" onClick={() => onCustomize(i)} className="-mt-1 text-center text-[13px] font-semibold text-accent">Mix it with other pieces in Edit look</button>
          )}
          {sellFor > 0 && !fresh && (
            <AnimatePresence initial={false} mode="popLayout">
              {selling ? (
                <motion.div key="confirm" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={SPRING.snappy} className="-mt-1 flex items-center gap-2 rounded-[16px] bg-[var(--lg-fill-platter)] p-2 pl-3.5">
                  <p className="min-w-0 flex-1 text-[13px] leading-snug text-foreground-muted">
                    {inLook ? "It's part of your look. Swap it out in Edit look first." : <>You get back <span className="font-semibold tabular-nums text-foreground">{sellFor.toLocaleString()}</span> of {i.price.toLocaleString()} gems. It leaves your Collection.</>}
                  </p>
                  <button type="button" onClick={() => setSelling(false)} className="h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold text-foreground-muted hover:text-foreground">{inLook ? "OK" : "Keep"}</button>
                  {!inLook && (
                    <button type="button" onClick={() => void sell()} disabled={busy} className="h-9 shrink-0 rounded-full bg-danger px-3.5 text-[13px] font-semibold text-white transition-[filter] hover:brightness-110 disabled:opacity-60">
                      {busy ? "Selling" : "Sell"}
                    </button>
                  )}
                </motion.div>
              ) : (
                <motion.button key="ask" type="button" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelling(true)} className="-mt-1 flex items-center justify-center gap-1 text-center text-[13px] font-semibold text-foreground-muted hover:text-foreground">
                  Sell back for <Gem className="size-3.5" /><span className="tabular-nums">{sellFor.toLocaleString()}</span>
                </motion.button>
              )}
            </AnimatePresence>
          )}
          {sellFor > 0 && !fresh && !selling && <p className="-mt-3 text-center text-[11px] text-foreground-subtle">{sellHint(r.boughtAt(i.id))}</p>}
          {!owned && buyable && <p className="-mt-2 text-center text-[12px] text-foreground-subtle">You have {r.balance.toLocaleString()} gems. It goes to your Collection. Cosmetic only, it never changes your grades or league points.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** How the sell-back price will change, in one line. */
function sellHint(boughtAt: string | null): string {
  const at = boughtAt ? Date.parse(boughtAt) : NaN;
  if (!Number.isFinite(at)) return "Pieces from before December sell for a quarter of their price.";
  const days = (Date.now() - at) / 86_400_000;
  if (days <= SELL_FULL_DAYS) return "Changed your mind? You get the most back in the first two days.";
  return days >= SELL_FLOOR_DAYS ? "That's as low as it goes." : "Worth a little less each day you keep it.";
}
