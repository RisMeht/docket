"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, Plus, RefreshCw, RotateCcw, X } from "@/components/icons";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { Gem } from "@/components/rewards/art";
import { RarityPill, rarityOfItem, type R } from "@/components/rewards/item-card";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Switch } from "@/components/ui/switch";
import { RARITY, SHOP, type ShopItem } from "@/lib/rewards/catalog";
import { DEFAULT_AVATAR, EYE_COLORS, FREE, FREE_LABEL, HAIR_COLORS, MAX_LOOKS, OUTFIT_COLORS, PART_LABEL, SKINS, SUBJECTS, artId, upgradeAvatar, type AvatarConfig, type AvatarPart, type SavedLook } from "@/lib/rewards/avatar";
import { RARITY_RANK, itemAvailability } from "@/lib/rewards/shop";
import { playFx } from "@/lib/rewards/fx";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * The character editor (a dressing room). A big live preview that stays in
 * view, a tab for each part, color swatches where a part has a color, and a
 * grid where tapping anything puts it on. Pieces you don't own yet go on too,
 * marked; saving gets them in one go (or tells you how to earn them). Up to
 * six whole looks can be saved and switched in one tap.
 */

const PARTS: AvatarPart[] = ["hair", "face", "outfit", "hat", "glasses", "acc", "bg"];
const OPTIONAL = new Set<AvatarPart>(["hat", "glasses", "acc"]);
const NONE = "__none";
/** Outfits whose main color you pick. */
const TINTED = new Set(["tee", "hoodie", "sweater", "fit-puffer", "fit-turtleneck", "fit-overalls", "fit-buttonup", "fit-blazer", "outfit-labcoat", "outfit-mathtee", "outfit-cardigan", "outfit-jersey"]);

type Choice = { id: string; label: string; item: ShopItem | null };
const avatarItems = () => SHOP.filter((i) => i.kind === "avatar" && !!i.part && !i.draft);

export function AvatarStudio({ r, name, tryOn, onTried }: { r: R; name: string; tryOn?: ShopItem | null; onTried?: () => void }) {
  const saved = useMemo(() => upgradeAvatar(r.avatar ?? DEFAULT_AVATAR), [r.avatar]);
  const [draft, setDraft] = useState<AvatarConfig>(saved);
  const [part, setPart] = useState<AvatarPart>("hair");
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(0);
  const day = new Date().toISOString().slice(0, 10);

  // "Try on" from the Shop: put the piece on and open its part.
  // (Adjusted while rendering, so the piece is on before the first paint.)
  const [tried, setTried] = useState<ShopItem | null>(null);
  if (tryOn !== tried) {
    setTried(tryOn ?? null);
    if (tryOn?.part) {
      setDraft((d) => ({ ...d, [tryOn.part!]: tryOn.id }));
      setPart(tryOn.part);
      setPop((n) => n + 1);
    }
  }
  useEffect(() => {
    if (tryOn) onTried?.();
  }, [tryOn, onTried]);

  const owns = (id: string) => r.owns(id);
  const choicesFor = (p: AvatarPart): Choice[] => {
    const none = OPTIONAL.has(p) ? [{ id: NONE, label: "None", item: null }] : [];
    const free = FREE[p].map((id) => ({ id, label: FREE_LABEL[id] ?? id, item: null }));
    const items = avatarItems()
      .filter((i) => i.part === p && (owns(i.id) || itemAvailability(i, day).tag !== "gone"))
      .sort((a, b) => Number(owns(b.id)) - Number(owns(a.id)) || RARITY_RANK[rarityOfItem(a)] - RARITY_RANK[rarityOfItem(b)] || a.price - b.price);
    return [...none, ...free, ...items.map((i) => ({ id: i.id, label: i.name, item: i }))];
  };
  const value = (p: AvatarPart) => ((draft as Record<string, unknown>)[p] as string | null | undefined) ?? NONE;
  const set = (p: AvatarPart, id: string) => {
    setDraft((d) => ({ ...d, [p]: id === NONE ? null : id }));
    setPop((n) => n + 1);
  };

  // What you have on that isn't yours yet.
  const trying = PARTS.flatMap((p) => {
    const v = (draft as Record<string, unknown>)[p] as string | null | undefined;
    const i = v && !FREE[p].includes(v) && !owns(v) ? SHOP.find((x) => x.id === v) : undefined;
    return i ? [i] : [];
  });
  const toBuy = trying.filter((i) => i.price > 0 && !i.giftOnly);
  const blocked = trying.filter((i) => i.price <= 0 || i.giftOnly);
  const cost = toBuy.reduce((n, i) => n + i.price, 0);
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
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
    const mine = (p: AvatarPart) => choicesFor(p).filter((c) => !c.item || owns(c.id)).map((c) => c.id);
    const opt = (p: AvatarPart) => ((v) => (v === NONE || Math.random() < 0.45 ? null : v))(pick(mine(p)));
    setDraft((d) => ({ ...d, hairColor: pick(HAIR_COLORS), outfitColor: pick(OUTFIT_COLORS), hair: pick(mine("hair")), face: pick(mine("face")), outfit: pick(mine("outfit")), bg: pick(mine("bg")), hat: opt("hat"), glasses: opt("glasses"), acc: opt("acc") }));
    setPop((n) => n + 1);
  }

  // Saved looks
  const looks = r.looks;
  const sameLook = (a: AvatarConfig, b: AvatarConfig) => JSON.stringify(upgradeAvatar(a)) === JSON.stringify(upgradeAvatar(b));
  const current = looks.find((l) => sameLook(l.avatar, draft));
  const canSaveLook = !current && looks.length < MAX_LOOKS && trying.length === 0;
  function saveLook() {
    const n = looks.length + 1;
    const look: SavedLook = { id: Math.random().toString(36).slice(2, 10), name: `Look ${n}`, avatar: draft };
    void r.saveLooks([...looks, look], "Look saved");
  }

  const colorRows: { key: keyof AvatarConfig; label: string; list: readonly string[] }[] =
    part === "face" ? [{ key: "skin", label: "Skin", list: SKINS }, { key: "eyeColor", label: "Eyes", list: EYE_COLORS }]
    : part === "hair" ? [{ key: "hairColor", label: "Color", list: HAIR_COLORS }]
    : part === "outfit" && TINTED.has(artId(draft.outfit)) ? [{ key: "outfitColor", label: "Color", list: OUTFIT_COLORS }]
    : [];

  return (
    <div className="grid gap-4 @min-[58rem]/rw:grid-cols-[minmax(0,340px)_minmax(0,1fr)] @min-[58rem]/rw:items-start">
      {/* The stage */}
      <section className="glass rw-card flex flex-col items-center gap-4 p-5 @min-[58rem]/rw:sticky @min-[58rem]/rw:top-4 @max-[58rem]/rw:grid @max-[58rem]/rw:grid-cols-[auto_1fr] @max-[58rem]/rw:items-start @max-[58rem]/rw:gap-x-4 @max-[58rem]/rw:gap-y-3">
        <motion.div key={pop} initial={{ scale: 0.95, y: 2 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 520, damping: 24 }} className="sx-stage-figure w-full max-w-[280px] overflow-hidden rounded-[40px] @max-[58rem]/rw:row-span-3 @max-[58rem]/rw:w-[150px] @max-[38rem]/rw:w-[120px] @max-[58rem]/rw:rounded-[30px]">
          <AvatarArt config={draft} className="aspect-square w-full" />
        </motion.div>
        <div className="text-center @max-[58rem]/rw:text-left">
          <p className="text-[20px] font-bold tracking-[-0.02em] text-foreground">{name.split(" ")[0] || "You"}</p>
          <p className="text-[13px] text-foreground-muted">{r.avatar ? "Tap anything to put it on" : "Make it yours, then save"}</p>
        </div>
        <div className="flex w-full gap-2">
          <button type="button" onClick={shuffle} className="rw-btn rw-btn-ghost h-10 flex-1 px-3 text-[14px]"><RefreshCw className="size-4" /> Shuffle</button>
          <button type="button" onClick={() => { setDraft(saved); setPop((n) => n + 1); }} disabled={!changed || !r.avatar} className="rw-btn rw-btn-ghost h-10 flex-1 px-3 text-[14px]"><RotateCcw className="size-4" /> Undo</button>
        </div>

        <div className="flex w-full flex-col gap-2 @max-[58rem]/rw:col-span-2">
          {blocked.length > 0 && (
            <div className="rounded-[16px] bg-[var(--lg-fill-platter)] p-3 text-[13px] leading-snug text-foreground-muted">
              <p className="flex items-center gap-1.5 font-semibold text-foreground"><Lock className="size-3.5" /> Not earned yet</p>
              {blocked.map((i) => <p key={i.id} className="mt-1"><span className="font-semibold text-foreground">{i.name}:</span> {i.giftOnly ? "given by Docket" : i.desc.toLowerCase()}</p>)}
            </div>
          )}
          <button type="button" onClick={() => void save()} disabled={busy || !changed || blocked.length > 0 || cost > r.balance} className="rw-btn h-12 w-full text-[15px]">
            {busy ? "Saving" : toBuy.length ? <>Get {toBuy.length === 1 ? "it" : `all ${toBuy.length}`} and save · <Gem className="size-4" /> <span className="tabular-nums">{cost.toLocaleString()}</span></> : changed ? <><Check className="size-4" weight="bold" /> Save look</> : <><Check className="size-4" weight="bold" /> Saved</>}
          </button>
          {toBuy.length > 0 && cost > r.balance && <p className="text-center text-[12px] font-semibold text-foreground-muted">{(cost - r.balance).toLocaleString()} more gems needed</p>}
        </div>

        {/* Saved looks */}
        <div className="flex w-full flex-col gap-2 @max-[58rem]/rw:col-span-2">
          <p className="px-0.5 text-[13px] font-semibold text-foreground-muted">Saved looks</p>
          <ul className="flex flex-wrap gap-2">
            <AnimatePresence initial={false}>
              {looks.map((l) => (
                <motion.li key={l.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={SPRING.snappy} className="group relative">
                  <button type="button" onClick={() => { setDraft(upgradeAvatar(l.avatar)); setPop((n) => n + 1); }} aria-label={`Wear ${l.name}`} aria-pressed={current?.id === l.id} className={cn("sx-look block size-14 overflow-hidden rounded-[16px]", current?.id === l.id && "sx-look-on")}>
                    <AvatarArt config={l.avatar} bust className="size-full" />
                  </button>
                  <button type="button" onClick={() => void r.saveLooks(looks.filter((x) => x.id !== l.id))} aria-label={`Remove ${l.name}`} className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-foreground text-background opacity-0 shadow transition-opacity focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100"><X className="size-3" weight="bold" /></button>
                </motion.li>
              ))}
            </AnimatePresence>
            {looks.length < MAX_LOOKS && (
              <li>
                <button type="button" onClick={saveLook} disabled={!canSaveLook} title={trying.length ? "Get the pieces first" : current ? "This look is saved" : "Save this look"} aria-label="Save this look" className="sx-look sx-look-add grid size-14 place-items-center rounded-[16px] text-foreground-muted disabled:opacity-40">
                  <Plus className="size-5" />
                </button>
              </li>
            )}
          </ul>
        </div>

        {r.avatar && (
          <label className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-[var(--lg-fill-platter)] px-3.5 py-2.5 text-[14px] font-semibold text-foreground @max-[58rem]/rw:col-span-2">
            <span>
              Use as my picture
              <span className="block text-[12px] font-normal text-foreground-muted">Friends, your league and the top bar show it</span>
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
            <SlidingSegment value={part} onChange={setPart} options={PARTS.map((p) => ({ value: p, label: p === "bg" ? "Backdrop" : PART_LABEL[p] }))} label="Part" itemClassName="whitespace-nowrap px-3.5 py-1.5 text-[14px]" />
          </div>
        </div>

        {colorRows.map((row) => (
          <div key={row.key} className="flex items-center gap-3 px-1">
            <span className="w-[52px] shrink-0 text-[13px] font-semibold text-foreground-muted">{row.label}</span>
            <div className="-my-1 flex gap-2 overflow-x-auto py-1 pr-1 [scrollbar-width:none]">
              {row.list.map((c) => (
                <button key={c} type="button" onClick={() => { setDraft((d) => ({ ...d, [row.key]: c })); setPop((n) => n + 1); }} aria-label={`${row.label} ${c}`} aria-pressed={draft[row.key] === c} className={cn("size-8 shrink-0 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-shadow", draft[row.key] === c ? "ring-2 ring-accent" : "ring-1 ring-black/10")} style={{ background: c }} />
              ))}
            </div>
          </div>
        ))}

        <ul className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2">
          {choicesFor(part).map((c) => {
            const on = value(part) === c.id;
            const i = c.item;
            const mine = !i || owns(c.id);
            const earn = !!i && (i.price <= 0 || !!i.giftOnly);
            const progress = earn && i?.subject ? `${Math.min(r.earn.subjects[i.subject], i.count ?? 0)}/${i.count}` : null;
            const preview = { ...draft, [part]: c.id === NONE ? null : c.id, ...(part === "hair" ? { hat: null } : {}) };
            const rar = i ? rarityOfItem(i) : "common";
            return (
              <li key={c.id} className="min-w-0">
                <button type="button" onClick={() => set(part, c.id)} aria-pressed={on} aria-label={`${c.label}${i && !mine ? (earn ? ", earn it" : `, ${i.price} gems`) : ""}`} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", `rarity-${rar}`, on && "sx-card-on")}>
                  <span className="sx-stage relative block aspect-square overflow-hidden p-0">
                    {c.id === NONE ? <span className="grid size-full place-items-center text-[13px] font-semibold text-foreground-subtle">None</span> : <AvatarArt config={preview} bust className="size-full" />}
                    {on && <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-white shadow"><Check className="size-3.5" weight="bold" /></span>}
                    {earn && !mine && <span className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/55 text-white"><Lock className="size-3.5" /></span>}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5 px-2 pb-2 pt-1.5">
                    <span className="truncate text-[12.5px] font-semibold leading-tight text-foreground">{c.label}</span>
                    <span className="flex min-h-[16px] items-center gap-1 truncate text-[11px] font-semibold">
                      {!i ? (
                        <span className="text-foreground-muted">{c.id === NONE ? "" : "Free"}</span>
                      ) : mine ? (
                        <span className="text-foreground-muted">Yours</span>
                      ) : earn ? (
                        <span className="truncate" style={{ color: i.subject ? SUBJECTS[i.subject].color : `${RARITY[rar].color}` }}>{i.giftOnly ? "Contest prize" : progress ? `${progress} ${SUBJECTS[i.subject!].name}` : "Award"}</span>
                      ) : (
                        <>
                          <Gem className="size-3" />
                          <span className="tabular-nums text-foreground">{i.price.toLocaleString()}</span>
                          <RarityPill item={i} compact className="ml-auto" />
                        </>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="px-1 text-[12px] text-foreground-muted">Locked pieces are earned by finishing work, never bought. Everything is cosmetic.</p>
      </section>
    </div>
  );
}
