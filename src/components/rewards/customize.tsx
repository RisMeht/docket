"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, Plus, RefreshCw, RotateCcw, ShoppingBag, X } from "@/components/icons";
import { ThemeTab } from "@/components/dashboard/customize-dialog";
import { Gem } from "@/components/rewards/art";
import { AvatarArt, bustFor, withPiece } from "@/components/rewards/avatar-art";
import { PieceArt, RarityPill, rarityOfItem, useItemState, type R } from "@/components/rewards/item-card";
import { ProfileCard } from "@/components/rewards/profile-card";
import { MonoPic } from "@/components/rewards/mono-pic";
import { IconTile } from "@/components/rewards/parts";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Switch } from "@/components/ui/switch";
import { SHOP, SLOT_KIND, itemById, type Equipped, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { DEFAULT_AVATAR, DEFAULT_MONO, FREE, MONO_COLORS, HAIR_COLORS, HAIR_TINT, MAX_LOOKS, OPTIONAL, artValue, OUTFIT_COLORS, SKINS, backdropOf, freeLabel, shuffleAvatar, unownedParts, upgradeAvatar, type AvatarConfig, type AvatarPart, type SavedLook } from "@/lib/rewards/avatar";
import { RARITY_RANK } from "@/lib/rewards/shop";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * Edit look: where you put on what you own (Wayground's Qbit editor). Your
 * character stands large on the left; every
 * choice is on the right in one list you scroll, with a jump bar, not tabs
 * inside tabs. Three groups: Character, Profile (what friends see) and
 * Docket (theme, glow, check-off, sound, companion).
 *
 * Each section shows only what's yours (owned and free), then one way to
 * the Shop for more: discovering and buying live in the Shop, owning in the
 * Collection, arranging here. Nothing changes until Save (themes save as you pick, as in
 * Customize Docket). Up to six outfits can be saved and swapped.
 */

export type Group = "character" | "profile" | "docket";
type Sec = { id: string; label: string; part?: AvatarPart; slot?: Slot; colors?: true; theme?: true; picture?: true; shelf?: string };
const GROUPS: Record<Group, Sec[]> = {
  character: [
    { id: "picture", label: "Picture", picture: true },
    { id: "colors", label: "Colors", colors: true },
    { id: "head", label: "Hair and hats", part: "head", shelf: "head" },
    { id: "face", label: "Faces", part: "face", shelf: "face" },
    { id: "acc", label: "Glasses", part: "acc", shelf: "acc" },
    { id: "beard", label: "Facial hair", part: "beard" },
    { id: "bg", label: "Backdrop", part: "bg", shelf: "bg" },
  ],
  profile: [
    { id: "frame", label: "Frame", slot: "frame", shelf: "frame" },
    { id: "banner", label: "Banner", slot: "banner", shelf: "banner" },
    { id: "namestyle", label: "Name color", slot: "namestyle", shelf: "namestyle" },
    { id: "flame", label: "Streak flame", slot: "flame", shelf: "flame" },
  ],
  docket: [
    { id: "theme", label: "Theme", theme: true },
    { id: "glow", label: "Glow", slot: "glow", shelf: "glow" },
    { id: "effect", label: "Check-off", slot: "effect", shelf: "effect" },
    { id: "sound", label: "Sound", slot: "sound", shelf: "sound" },
    { id: "pet", label: "Companion", slot: "pet", shelf: "pet" },
  ],
};
const NONE = "__none";
const byRarity = (a: ShopItem, b: ShopItem) => RARITY_RANK[rarityOfItem(b)] - RARITY_RANK[rarityOfItem(a)] || a.name.localeCompare(b.name);

type Choice = { id: string; label: string; item: ShopItem | null; locked?: boolean };

export function Customize({ r, name, initials, start, onShop, onOpen }: { r: R; name: string; initials: string; start?: { group: Group; tab?: string }; onShop: (shelf?: string) => void; onOpen?: (i: ShopItem) => void }) {
  const s = useItemState(r);
  const saved = useMemo(() => upgradeAvatar(r.avatar ?? DEFAULT_AVATAR), [r.avatar]);
  const [draft, setDraftRaw] = useState<AvatarConfig>(saved);
  // A profile picture (an icon you own) instead of the character.
  const savedIcon = !r.mono && (!r.avatar || !r.avatarPic) && r.equipped.icon ? r.equipped.icon : null;
  // Initials instead of the character (a color), kept apart from the
  // character so switching back puts the same character on again. With no
  // picture chosen everyone sees the Blue initials, so that's what's ticked.
  const savedMono = r.mono ?? (!r.avatarPic && !savedIcon ? DEFAULT_MONO : null);
  const [mono, setMonoRaw] = useState<string | null>(savedMono);
  const [iconPic, setIconPic] = useState<string | null>(savedIcon);
  const setMono = (v: string | null) => {
    setIconPic(null);
    setMonoRaw(v);
  };
  // Changing the character means you want to see it: back to the character.
  const setDraft: typeof setDraftRaw = (v) => {
    setMono(null);
    setDraftRaw(v);
  };
  const [eq, setEq] = useState<Partial<Equipped>>({});
  const [group, setGroup] = useState<Group>(start?.group ?? "character");
  const [busy, setBusy] = useState(false);
  // Each change gives the character a little hop.
  const pop = JSON.stringify(draft);

  const owned = (i: ShopItem) => s.owns(i) && !i.draft;
  const ownsId = (id: string) => { const i = itemById(id); return !!i && owned(i); };
  const equipped: Equipped = { ...r.equipped, ...eq };
  const trying = unownedParts(draft, ownsId).map((id) => itemById(id)).filter((i): i is ShopItem => !!i);
  const avatarChanged = JSON.stringify(draft) !== JSON.stringify(saved) || (!r.avatar && !mono && !iconPic);
  const slotChanges = (Object.keys(eq) as Slot[]).filter((k) => eq[k] !== r.equipped[k]);
  const monoChanged = mono !== savedMono;
  const iconChanged = iconPic !== savedIcon;
  const changed = avatarChanged || monoChanged || iconChanged || slotChanges.length > 0;
  const myIcons = useMemo(() => SHOP.filter((i) => i.kind === "icon" && owned(i)).sort(byRarity), [r.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const avatarChoices = (p: AvatarPart): Choice[] => {
    const none = OPTIONAL[p] ? [{ id: NONE, label: "None", item: null }] : [];
    const free = FREE[p].map((id) => ({ id, label: freeLabel(p, id), item: null }));
    const pieces = SHOP.filter((i) => i.kind === "avatar" && i.part === p);
    const mine = pieces.filter(owned).sort(byRarity).map((i) => ({ id: i.id, label: i.name, item: i }));
    // Edit look only arranges what's yours; new pieces live in the Shop.
    return [...none, ...mine, ...free];
  };
  const slotChoices = (slot: Slot): Choice[] => {
    const pieces = SHOP.filter((i) => i.kind === SLOT_KIND[slot]);
    return [
      { id: NONE, label: slot === "pet" ? "No companion" : "Default", item: null },
      ...pieces.filter(owned).sort(byRarity).map((i) => ({ id: i.id, label: i.name, item: i })),
    ];
  };

  const setPart = (p: AvatarPart, id: string) => setDraft((d) => (id === NONE ? { ...d, [p]: null } : withPiece(d, p, id)));
  const setSlot = (slot: Slot, c: Choice, e?: React.MouseEvent) => {
    if (c.locked && c.item) return onOpen ? onOpen(c.item) : onShop(slot);
    const v = c.id === NONE ? null : c.id;
    setEq((x) => ({ ...x, [slot]: v }));
    if (v && slot === "effect") playFx(v, e?.clientX ?? window.innerWidth / 2, e?.clientY ?? window.innerHeight / 2);
    if (v && slot === "sound") playRewardSound(v);
  };

  async function save() {
    if (busy || !changed) return;
    if (trying.length) return onOpen?.(trying[0]);
    setBusy(true);
    try {
      let ok = true;
      if (avatarChanged) ok = await r.saveAvatar(draft, r.avatar ? undefined : true);
      if (ok && monoChanged) ok = await r.setMono(mono);
      // Back to a saved character that wasn't showing: show it.
      if (ok && monoChanged && !mono && !iconPic && !avatarChanged && r.avatar && !r.avatarPic) ok = await r.setAvatarPic(true);
      for (const slot of slotChanges) if (ok) ok = await r.equip(slot, eq[slot] ?? null);
      if (ok && iconChanged) {
        if (iconPic) {
          if (r.equipped.icon !== iconPic && !slotChanges.includes("icon")) ok = await r.equip("icon", iconPic);
          if (ok && r.avatarPic) ok = await r.setAvatarPic(false);
        } else if (!mono && !r.avatarPic) ok = await r.setAvatarPic(true);
      }
      if (ok) {
        setEq({});
        toast.success("Saved. It shows everywhere you do.");
      }
    } finally {
      setBusy(false);
    }
  }
  const undo = () => {
    setDraftRaw(saved);
    setMonoRaw(savedMono);
    setIconPic(savedIcon);
    setEq({});
  };
  const takeOff = (i: ShopItem) => setDraft((d) => ({ ...d, [i.part!]: OPTIONAL[i.part!] ? null : DEFAULT_AVATAR[i.part!] }));
  function shuffle() {
    const opts = Object.fromEntries(GROUPS.character.filter((x) => x.part).map((x) => [x.part!, avatarChoices(x.part!).filter((c) => c.id !== NONE && !c.locked).map((c) => c.id)])) as Record<AvatarPart, string[]>;
    setDraft((d) => shuffleAvatar(d, opts));
  }

  // Saved outfits
  const looks = r.looks;
  const same = (a: AvatarConfig, b: AvatarConfig) => JSON.stringify(upgradeAvatar(a)) === JSON.stringify(upgradeAvatar(b));
  const current = looks.find((l) => same(l.avatar, draft));
  const saveLook = () => void r.saveLooks([...looks, { id: Math.random().toString(36).slice(2, 10), name: `Outfit ${looks.length + 1}`, avatar: draft } as SavedLook], "Outfit saved");

  const secs = GROUPS[group];
  const showAvatar = iconPic ? null : mono ? { ...draft, mono } : r.avatarPic || !r.avatar || iconChanged ? draft : null;
  // A piece you can only earn says how; a piece you can buy says Get.
  const earnOnly = trying.length === 1 && trying[0].price <= 0;
  const label = trying.length ? (earnOnly ? `How to earn ${trying[0].name}` : `Get ${trying.length === 1 ? trying[0].name : `${trying.length} pieces`}`) : busy ? "Saving" : changed ? "Save" : "Saved";

  return (
    <div className="grid gap-4 @min-[58rem]/rw:grid-cols-[minmax(0,400px)_minmax(0,1fr)] @min-[58rem]/rw:items-start">
      {/* The stage */}
      <section className="glass rw-card flex flex-col gap-3 overflow-hidden p-3 @min-[58rem]/rw:sticky @min-[58rem]/rw:top-4">
        {group === "character" ? (
          <div className="sx-stage-figure relative overflow-hidden rounded-[26px]" style={stageBg(draft.bg)}>
            {backdropOf(draft.bg).dots && <span aria-hidden className="sx-bd-dots absolute inset-0" style={{ ["--dot" as string]: backdropOf(draft.bg).dots }} />}
            <motion.div key={iconPic ?? mono ?? pop} initial={{ scale: 0.95, y: 6 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 520, damping: 26 }} className="relative mx-auto aspect-square w-full max-w-[360px] @max-[58rem]/rw:max-w-[220px]">
              {iconPic ? <span className="grid size-full place-items-center"><span className="block size-[62%] rounded-full shadow-[var(--lg-shadow-2)]"><IconTile id={iconPic} /></span></span> : mono ? <span className="grid size-full place-items-center"><MonoPic color={mono} initials={initials} className="size-[62%] shadow-[var(--lg-shadow-2)]" /></span> : <AvatarArt config={draft} plain className="size-full" />}
            </motion.div>
            <div className="absolute right-2.5 top-2.5 flex gap-1.5">
              <button type="button" onClick={shuffle} aria-label="Shuffle" title="Shuffle" className="sx-float grid size-10 place-items-center rounded-full"><RefreshCw className="size-[18px]" /></button>
              <button type="button" onClick={undo} disabled={!changed || (!r.avatar && !monoChanged)} aria-label="Undo changes" title="Undo changes" className="sx-float grid size-10 place-items-center rounded-full disabled:opacity-40"><RotateCcw className="size-[18px]" /></button>
            </div>
            <AnimatePresence initial={false}>
              {trying.length > 0 && (
                <motion.ul initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={SPRING.snappy} className="absolute inset-x-2.5 bottom-2.5 flex flex-wrap gap-1.5">
                  {trying.map((i) => (
                    <li key={i.id} className="sx-float flex items-center gap-1.5 rounded-full py-1 pl-3 pr-1 text-[12.5px] font-semibold text-foreground">
                      Trying on {i.name}
                      <button type="button" onClick={() => takeOff(i)} aria-label={`Take off ${i.name}`} className="grid size-6 place-items-center rounded-full hover:bg-[var(--lg-fill-platter)]"><X className="size-3.5" weight="bold" /></button>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <ProfileCard r={r} name={name} initials={initials} avatar={showAvatar} eq={iconPic ? { ...equipped, icon: iconPic } : equipped} className="-mx-3 -mt-3 w-[calc(100%+24px)]" />
        )}
        <button type="button" onClick={() => void save()} disabled={busy || (!changed && !trying.length)} className={cn("rw-btn h-12 w-full text-[15px]", !changed && !busy && "rw-btn-ghost")}>
          {earnOnly ? <Lock className="size-4" /> : trying.length ? <Gem className="size-[18px]" /> : <Check className="size-4" weight="bold" />} {label}
        </button>
        {trying.length > 0 && <p className="-mt-1 text-center text-[12px] text-foreground-muted">{earnOnly ? `${trying[0].desc} to unlock it, then save.` : "Pieces you’re trying on need to be yours before you save."}</p>}
        {changed && group !== "character" && <button type="button" onClick={undo} className="-mt-1 text-[13px] font-semibold text-foreground-muted">Undo changes</button>}

        {group === "character" && (
          <div className="flex flex-col gap-2 px-1">
            <p className="text-[13px] font-semibold text-foreground-muted">Saved outfits</p>
            <ul className="flex flex-wrap gap-2">
              <AnimatePresence initial={false}>
                {looks.map((l) => (
                  <motion.li key={l.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={SPRING.snappy} className="group relative">
                    <button type="button" onClick={() => setDraft(upgradeAvatar(l.avatar))} aria-label={`Put on ${l.name}`} aria-pressed={current?.id === l.id} className={cn("sx-look block size-14 overflow-hidden rounded-[16px]", current?.id === l.id && "sx-look-on")}>
                      <AvatarArt config={l.avatar} bust className="size-full" />
                    </button>
                    <button type="button" onClick={() => void r.saveLooks(looks.filter((x) => x.id !== l.id))} aria-label={`Remove ${l.name}`} className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-foreground text-background opacity-0 shadow transition-opacity focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100"><X className="size-3" weight="bold" /></button>
                  </motion.li>
                ))}
              </AnimatePresence>
              {looks.length < MAX_LOOKS && (
                <li>
                  <button type="button" onClick={saveLook} disabled={!!current || trying.length > 0} title={current ? "This outfit is saved" : "Save this outfit"} aria-label="Save this outfit" className="sx-look sx-look-add grid size-14 place-items-center rounded-[16px] text-foreground-muted disabled:opacity-40">
                    <Plus className="size-5" />
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}

        {r.avatar && !mono && !iconPic && group === "character" && (
          <label className="flex items-center justify-between gap-3 rounded-[16px] bg-[var(--lg-fill-platter)] px-3.5 py-2.5 text-[14px] font-semibold text-foreground">
            <span>
              Use as my picture
              <span className="block text-[12px] font-normal text-foreground-muted">Your profile, friends, leagues and the top bar</span>
            </span>
            <Switch checked={r.avatarPic} onCheckedChange={(v) => void r.setAvatarPic(v)} />
          </label>
        )}
      </section>

      {/* Everything you can put on, in one list */}
      <div className="flex min-w-0 flex-col gap-3">
        <div className="glass rw-card sticky top-2 z-20 flex flex-col gap-2 p-2 @min-[58rem]/rw:top-4">
          <SlidingSegment
            fill
            label="Edit"
            value={group}
            onChange={(g) => { setGroup(g); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            className="w-full bg-[var(--lg-fill-platter)] p-1"
            itemClassName="px-2 py-1.5 text-[14px]"
            options={[{ value: "character" as Group, label: "Character" }, { value: "profile" as Group, label: "Profile" }, { value: "docket" as Group, label: "Docket" }]}
          />
          <JumpBar key={group} secs={secs} start={start?.group === group ? start.tab : undefined} lead={group === "character" ? <span className="hidden size-9 shrink-0 overflow-hidden rounded-[11px] @max-[58rem]/rw:block"><AvatarArt config={draft} bust className="size-full" /></span> : null} />
        </div>

        {secs.map((sec) => (
          <section key={sec.id} id={`edit-${sec.id}`} className="glass rw-card flex scroll-mt-[150px] flex-col gap-3 p-3 sm:p-4">
            <h2 className="px-1 text-[17px] font-semibold tracking-[-0.01em] text-foreground">{sec.label}</h2>
            {sec.picture ? (
              <Grid>
                <li className="min-w-0">
                  <button type="button" onClick={() => setMono(null)} aria-pressed={!mono && !iconPic} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", !mono && !iconPic && "sx-card-on")}>
                    <span className="sx-stage relative grid aspect-square place-items-center overflow-hidden p-0">
                      <span className="block size-[64%] overflow-hidden rounded-full"><AvatarArt config={draft} round bust className="size-full" /></span>
                      {!mono && !iconPic && <OnMark />}
                    </span>
                    <TileLabel c={{ id: "character", label: "Character", item: null }} />
                  </button>
                </li>
                {MONO_COLORS.map((c) => (
                  <li key={c.id} className="min-w-0">
                    <button type="button" onClick={() => setMono(c.id)} aria-pressed={mono === c.id} aria-label={`${c.name} initials`} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", mono === c.id && "sx-card-on")}>
                      <span className="sx-stage relative grid aspect-square place-items-center overflow-hidden p-0">
                        <MonoPic color={c.id} initials={initials} className="size-[64%]" />
                        {mono === c.id && <OnMark />}
                      </span>
                      <TileLabel c={{ id: c.id, label: c.name, item: null }} />
                    </button>
                  </li>
                ))}
                {myIcons.map((i) => (
                  <li key={i.id} className="min-w-0">
                    <button type="button" onClick={() => { setMonoRaw(null); setIconPic(i.id); }} aria-pressed={iconPic === i.id} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", `rarity-${rarityOfItem(i)}`, iconPic === i.id && "sx-card-on")}>
                      <span className="sx-stage relative grid aspect-square place-items-center overflow-hidden p-0">
                        <span className="block size-[64%]"><IconTile id={i.id} /></span>
                        {iconPic === i.id && <OnMark />}
                      </span>
                      <TileLabel c={{ id: i.id, label: i.name, item: i }} />
                    </button>
                  </li>
                ))}
                <MoreTile onClick={() => onShop("icon")} />
              </Grid>
            ) : sec.colors ? (
              <div className="flex flex-col gap-2.5">
                <Swatches label="Skin" list={SKINS} value={draft.skin} onPick={(c) => setDraft((d) => ({ ...d, skin: c }))} />
                {HAIR_TINT.has(artValue(draft.head)) && <Swatches label="Hair" list={HAIR_COLORS} value={draft.hair} onPick={(c) => setDraft((d) => ({ ...d, hair: c }))} />}
                <Swatches label="Clothes" list={OUTFIT_COLORS} value={draft.outfit} onPick={(c) => setDraft((d) => ({ ...d, outfit: c }))} />
              </div>
            ) : sec.theme ? (
              <div className="px-1">
                <p className="mb-3 text-[13px] text-foreground-muted">Wallpaper, light or dark, and accent. Saves as you pick, and it&apos;s the same setting as Customize Docket.</p>
                <ThemeTab />
              </div>
            ) : sec.part ? (
              <Grid>
                {avatarChoices(sec.part).map((c) => {
                  const p = sec.part!;
                  const on = (draft[p] ?? NONE) === c.id;
                  return <AvatarTile key={c.id} c={c} on={on} preview={c.id === NONE ? draft : withPiece(draft, p, c.id)} bust={bustFor(p)} onPick={() => setPart(p, c.id)} onInfo={c.item && onOpen ? () => onOpen(c.item!) : undefined} />;
                })}
                <MoreTile onClick={() => onShop(sec.shelf)} />
              </Grid>
            ) : sec.slot ? (
              <Grid>
                {slotChoices(sec.slot).map((c) => {
                  const on = !c.locked && (equipped[sec.slot!] ?? NONE) === c.id;
                  return (
                    <li key={c.id} className="min-w-0">
                      <button type="button" onClick={(e) => setSlot(sec.slot!, c, e)} aria-pressed={on} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", c.item && `rarity-${rarityOfItem(c.item)}`, on && "sx-card-on", c.locked && "sx-card-locked")}>
                        <span className={cn("sx-stage relative grid aspect-square place-items-center overflow-hidden", "p-2")}>
                          <span className="grid size-full place-items-center [&>*]:max-h-full [&>*]:max-w-full">{c.item ? <PieceArt item={c.item} avatar={draft} /> : <NoneMark />}</span>
                          {on && <OnMark />}
                          {c.locked && <LockMark />}
                        </span>
                        <TileLabel c={c} />
                      </button>
                    </li>
                  );
                })}
                <MoreTile onClick={() => onShop(sec.shelf)} />
              </Grid>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

const stageBg = (id: string): React.CSSProperties => {
  const bd = backdropOf(id);
  return { background: bd.image ? `url("${bd.image}") center / cover no-repeat, ${bd.from}` : `radial-gradient(120% 80% at 30% 10%, rgba(255,255,255,.6), transparent 55%), linear-gradient(165deg, ${bd.from}, ${bd.to})` };
};

/** Chips that jump to each section, and show the one you're in. */
function JumpBar({ secs, start, lead }: { secs: Sec[]; start?: string; lead: React.ReactNode }) {
  const [on, setOn] = useState(secs[0].id);
  const lock = useRef(false);
  const row = useRef<HTMLDivElement>(null);
  const jump = (id: string) => {
    setOn(id);
    lock.current = true;
    document.getElementById(`edit-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    const free = (e?: Event) => {
      if (e?.target instanceof Element && e.target.closest("[data-jump]")) return;
      lock.current = false;
      window.removeEventListener("scrollend", free, true);
    };
    window.addEventListener("scrollend", free, true);
    setTimeout(free, 3000);
  };
  useEffect(() => {
    if (start && secs.some((x) => x.id === start)) jump(start); // eslint-disable-line react-hooks/set-state-in-effect -- one jump on arrival
    let raf = 0;
    let top = 0;
    const spy = (e?: Event) => {
      const t = e?.target;
      if (t instanceof Element && t.scrollHeight > t.clientHeight + 40 && !t.closest("[data-jump]")) top = Math.max(0, t.getBoundingClientRect().top);
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (lock.current) return;
        let cur = secs[0].id;
        for (const x of secs) {
          const el = document.getElementById(`edit-${x.id}`);
          if (el && el.getBoundingClientRect().top <= top + 170) cur = x.id;
        }
        setOn(cur);
      });
    };
    window.addEventListener("scroll", spy, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", spy, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>(`[data-id="${on}"]`);
    if (el && row.current) row.current.scrollTo({ left: el.offsetLeft - row.current.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [on]);
  return (
    <div className="flex items-center gap-2">
      {lead}
      <div ref={row} data-jump className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
        {secs.map((x) => (
          <button key={x.id} data-id={x.id} type="button" onClick={() => jump(x.id)} aria-current={on === x.id ? "true" : undefined} className={cn("sx-chip shrink-0 whitespace-nowrap", on === x.id && "sx-on")}>{x.label}</button>
        ))}
      </div>
    </div>
  );
}

const Grid = ({ children }: { children: React.ReactNode }) => <ul className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">{children}</ul>;
const NoneMark = () => <span aria-hidden className="block size-9 rounded-full border-2 border-dashed border-[var(--lg-hairline-strong,var(--border))] opacity-70" />;
const OnMark = () => <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-white shadow"><Check className="size-3.5" weight="bold" /></span>;
const LockMark = () => <span className="sx-float absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full text-foreground-muted"><Lock className="size-3.5" /></span>;

function TileLabel({ c }: { c: Choice }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5 px-2 pb-2 pt-1.5">
      <span className="truncate text-[12.5px] font-semibold leading-tight text-foreground">{c.label}</span>
      {c.locked && c.item ? (
        c.item.price > 0 ? <span className="flex items-center gap-1 text-[11.5px] font-semibold tabular-nums text-foreground-muted"><Gem className="size-3.5" /> {c.item.price.toLocaleString()}</span> : <span title={c.item.desc} className="truncate text-[11.5px] font-semibold text-foreground-muted">{c.item.desc}</span>
      ) : c.item ? <RarityPill item={c.item} className="truncate" /> : <span className="text-[11px] font-semibold text-foreground-subtle">{c.id === NONE ? "" : "Free"}</span>}
    </span>
  );
}

function AvatarTile({ c, on, preview, bust, onPick, onInfo }: { c: Choice; on: boolean; preview: AvatarConfig; bust: boolean; onPick: () => void; onInfo?: () => void }) {
  return (
    <li className="min-w-0">
      <button type="button" onClick={onPick} onDoubleClick={onInfo} aria-pressed={on} aria-label={c.locked ? `Try on ${c.label}` : c.label} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", c.item && `rarity-${rarityOfItem(c.item)}`, on && "sx-card-on", c.locked && "sx-card-locked")}>
        <span className="sx-stage relative block aspect-square overflow-hidden p-0">
          {c.id === NONE ? <span className="grid size-full place-items-center"><NoneMark /></span> : <AvatarArt config={preview} bust={bust} className="size-full" />}
          {on && <OnMark />}
          {c.locked && !on && <LockMark />}
        </span>
        <TileLabel c={c} />
      </button>
    </li>
  );
}

function MoreTile({ onClick }: { onClick: () => void }) {
  return (
    <li className="min-w-0">
      <button type="button" onClick={onClick} className="sx-more flex aspect-[1/1.22] w-full flex-col items-center justify-center gap-2 rounded-[18px] p-3 text-center text-[13px] font-semibold text-accent">
        <span className="grid size-10 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)]"><ShoppingBag className="size-5" /></span>
        Get more in the Shop
      </button>
    </li>
  );
}

function Swatches({ label, list, value, onPick }: { label: string; list: readonly string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span className="w-[56px] shrink-0 text-[13px] font-semibold text-foreground-muted">{label}</span>
      <div className="-my-1 flex gap-2 overflow-x-auto py-1 pl-0.5 pr-1 [scrollbar-width:none]">
        {list.map((c) => (
          <button key={c} type="button" onClick={() => onPick(c)} aria-label={`${label} ${c}`} aria-pressed={value === c} className={cn("size-8 shrink-0 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-shadow", value === c ? "ring-2 ring-accent" : "ring-1 ring-black/10")} style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}
