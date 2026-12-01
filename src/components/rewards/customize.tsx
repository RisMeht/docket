"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Plus, RefreshCw, RotateCcw, ShoppingBag, X } from "@/components/icons";
import { ThemeTab } from "@/components/dashboard/customize-dialog";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { PieceArt, RarityPill, rarityOfItem, useItemState, type R } from "@/components/rewards/item-card";
import { ProfileCard } from "@/components/rewards/profile-card";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { Switch } from "@/components/ui/switch";
import { SHOP, SLOT_KIND, type Equipped, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { DEFAULT_AVATAR, FREE, FREE_LABEL, GLASSES_COLORS, HAIR_COLORS, HAT_COLORS, MAX_LOOKS, OPTIONAL, OUTFIT_COLORS, SKINS, artValue, shuffleAvatar, upgradeAvatar, type AvatarConfig, type AvatarPart, type SavedLook } from "@/lib/rewards/avatar";
import { RARITY_RANK } from "@/lib/rewards/shop";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * Customize: where you put on what you own (Wayground's Qbit editor, with
 * the Locker's equip slots). A big live preview, and three groups:
 *  - Character: hair, hats, glasses, outfits, face, facial hair, backdrop.
 *  - Profile: frame, banner, name color, streak flame (what friends see).
 *  - Docket: theme, glow, check-off effect, sound, companion.
 * Only free and owned pieces show here; each tab ends with a way to the Shop
 * for more. Nothing changes until Save (themes save as you pick, as they do
 * in Customize Docket). Up to six outfits can be saved and swapped.
 */

export type Group = "character" | "profile" | "docket";
type Tab = AvatarPart | "face" | Slot | "theme";
const GROUP_TABS: Record<Group, { id: Tab; label: string }[]> = {
  character: [
    { id: "hair", label: "Hair" }, { id: "hat", label: "Hats" }, { id: "glasses", label: "Glasses" }, { id: "outfit", label: "Outfits" },
    { id: "face", label: "Face" }, { id: "beard", label: "Facial hair" }, { id: "bg", label: "Backdrop" },
  ],
  profile: [{ id: "frame", label: "Frame" }, { id: "banner", label: "Banner" }, { id: "namestyle", label: "Name color" }, { id: "flame", label: "Streak flame" }],
  docket: [{ id: "theme", label: "Theme" }, { id: "glow", label: "Glow" }, { id: "effect", label: "Check-off" }, { id: "sound", label: "Sound" }, { id: "pet", label: "Companion" }],
};
/** The Shop shelf each tab's "Get more" goes to. */
const SHELF: Partial<Record<Tab, string>> = { hair: "hair", hat: "hat", glasses: "glasses", outfit: "outfit", face: "face", bg: "bg", frame: "frame", banner: "banner", namestyle: "namestyle", flame: "flame", glow: "glow", effect: "effect", sound: "sound", pet: "pet" };
const SLOTS: Slot[] = ["frame", "banner", "namestyle", "flame", "glow", "effect", "sound", "pet"];
const isSlot = (t: Tab): t is Slot => (SLOTS as string[]).includes(t);
const COVERINGS = new Set(["hijab", "turban"]);
const NONE = "__none";

type Choice = { id: string; label: string; item: ShopItem | null };

export function Customize({ r, name, initials, start, onShop }: { r: R; name: string; initials: string; start?: { group: Group; tab?: Tab }; onShop: (shelf?: string) => void }) {
  const s = useItemState(r);
  const saved = useMemo(() => upgradeAvatar(r.avatar ?? DEFAULT_AVATAR), [r.avatar]);
  const [draft, setDraft] = useState<AvatarConfig>(saved);
  const [eq, setEq] = useState<Partial<Equipped>>({});
  const [group, setGroup] = useState<Group>(start?.group ?? "character");
  const [tab, setTab] = useState<Tab>(start?.tab ?? GROUP_TABS[start?.group ?? "character"][0].id);
  const [busy, setBusy] = useState(false);
  const [pop, setPop] = useState(0);
  const bump = () => setPop((n) => n + 1);

  const equipped: Equipped = { ...r.equipped, ...eq };
  const avatarChanged = JSON.stringify(draft) !== JSON.stringify(saved) || !r.avatar;
  const slotChanges = (Object.keys(eq) as Slot[]).filter((k) => eq[k] !== r.equipped[k]);
  const changed = avatarChanged || slotChanges.length > 0;

  const owned = (i: ShopItem) => s.owns(i) && !i.draft;
  const avatarChoices = (p: AvatarPart): Choice[] => {
    const none = OPTIONAL[p] ? [{ id: NONE, label: "None", item: null }] : [];
    const free = FREE[p].map((id) => ({ id, label: FREE_LABEL[id] ?? id, item: null }));
    const mine = SHOP.filter((i) => i.kind === "avatar" && i.part === p && owned(i)).sort((a, b) => RARITY_RANK[rarityOfItem(b)] - RARITY_RANK[rarityOfItem(a)]);
    return [...none, ...mine.map((i) => ({ id: i.id, label: i.name, item: i })), ...free];
  };
  const slotChoices = (slot: Slot): Choice[] => [{ id: NONE, label: slot === "pet" ? "No companion" : "Default", item: null }, ...SHOP.filter((i) => i.kind === SLOT_KIND[slot] && owned(i)).sort((a, b) => RARITY_RANK[rarityOfItem(b)] - RARITY_RANK[rarityOfItem(a)]).map((i) => ({ id: i.id, label: i.name, item: i }))];

  const setPart = (p: AvatarPart, id: string) => {
    setDraft((d) => ({ ...d, [p]: id === NONE ? null : id }));
    bump();
  };
  const setSlot = (slot: Slot, id: string, e?: React.MouseEvent) => {
    const v = id === NONE ? null : id;
    setEq((x) => ({ ...x, [slot]: v }));
    if (v && slot === "effect") playFx(v, e?.clientX ?? window.innerWidth / 2, e?.clientY ?? window.innerHeight / 2);
    if (v && slot === "sound") playRewardSound(v);
    bump();
  };

  async function save() {
    if (busy || !changed) return;
    setBusy(true);
    try {
      let ok = true;
      if (avatarChanged) ok = await r.saveAvatar(draft, r.avatar ? undefined : true);
      for (const slot of slotChanges) if (ok) ok = await r.equip(slot, eq[slot] ?? null);
      if (ok) {
        setEq({});
        toast.success("Saved. It shows everywhere you do.");
      }
    } finally {
      setBusy(false);
    }
  }
  function undo() {
    setDraft(saved);
    setEq({});
    bump();
  }
  function shuffle() {
    const opts = Object.fromEntries((["hair", "hat", "glasses", "outfit", "eyes", "brows", "mouth", "beard", "bg"] as AvatarPart[]).map((p) => [p, avatarChoices(p).filter((c) => c.id !== NONE).map((c) => c.id)])) as Record<AvatarPart, string[]>;
    setDraft((d) => shuffleAvatar(d, opts));
    bump();
  }

  // Saved outfits
  const looks = r.looks;
  const same = (a: AvatarConfig, b: AvatarConfig) => JSON.stringify(upgradeAvatar(a)) === JSON.stringify(upgradeAvatar(b));
  const current = looks.find((l) => same(l.avatar, draft));
  function saveLook() {
    const look: SavedLook = { id: Math.random().toString(36).slice(2, 10), name: `Outfit ${looks.length + 1}`, avatar: draft };
    void r.saveLooks([...looks, look], "Outfit saved");
  }

  const covering = COVERINGS.has(artValue(draft.hair));
  const colorRows: { key: keyof AvatarConfig; label: string; list: readonly string[] }[] =
    tab === "hair" ? (covering ? [{ key: "hatColor", label: "Color", list: HAT_COLORS }] : [{ key: "hairColor", label: "Color", list: HAIR_COLORS }])
    : tab === "beard" ? [{ key: "hairColor", label: "Color", list: HAIR_COLORS }]
    : tab === "hat" && draft.hat ? [{ key: "hatColor", label: "Color", list: HAT_COLORS }]
    : tab === "glasses" && draft.glasses ? [{ key: "glassesColor", label: "Color", list: GLASSES_COLORS }]
    : tab === "outfit" ? [{ key: "outfitColor", label: "Color", list: OUTFIT_COLORS }]
    : tab === "face" ? [{ key: "skin", label: "Skin", list: SKINS }]
    : [];

  const tabs = GROUP_TABS[group];
  const showAvatar = r.avatarPic || !r.avatar ? draft : null;

  return (
    <div className="grid gap-4 @min-[58rem]/rw:grid-cols-[minmax(0,360px)_minmax(0,1fr)] @min-[58rem]/rw:items-start">
      {/* The preview */}
      <section className="glass rw-card flex flex-col items-center gap-4 overflow-hidden p-5 @min-[58rem]/rw:sticky @min-[58rem]/rw:top-4">
        {group === "character" ? (
          <motion.div key={pop} initial={{ scale: 0.96, y: 3 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 520, damping: 26 }} className="sx-stage-figure w-full max-w-[300px] overflow-hidden rounded-[40px] @max-[58rem]/rw:max-w-[220px]">
            <AvatarArt config={draft} className="aspect-square w-full" />
          </motion.div>
        ) : (
          <ProfileCard r={r} name={name} initials={initials} avatar={showAvatar} eq={equipped} className="-mx-5 -mt-5 w-[calc(100%+40px)]" />
        )}
        {group === "character" && (
          <div className="flex w-full gap-2">
            <button type="button" onClick={shuffle} className="rw-btn rw-btn-ghost h-10 flex-1 px-3 text-[14px]"><RefreshCw className="size-4" /> Shuffle</button>
            <button type="button" onClick={undo} disabled={!changed || !r.avatar} className="rw-btn rw-btn-ghost h-10 flex-1 px-3 text-[14px]"><RotateCcw className="size-4" /> Undo</button>
          </div>
        )}
        <button type="button" onClick={() => void save()} disabled={busy || !changed} className={cn("rw-btn h-12 w-full text-[15px]", !changed && !busy && "rw-btn-ghost")}>
          {busy ? "Saving" : changed ? <><Check className="size-4" weight="bold" /> Save</> : <><Check className="size-4" weight="bold" /> Saved</>}
        </button>
        {changed && group !== "character" && <button type="button" onClick={undo} className="-mt-2 text-[13px] font-semibold text-foreground-muted">Undo changes</button>}

        {group === "character" && (
          <div className="flex w-full flex-col gap-2">
            <p className="px-0.5 text-[13px] font-semibold text-foreground-muted">Saved outfits</p>
            <ul className="flex flex-wrap gap-2">
              <AnimatePresence initial={false}>
                {looks.map((l) => (
                  <motion.li key={l.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={SPRING.snappy} className="group relative">
                    <button type="button" onClick={() => { setDraft(upgradeAvatar(l.avatar)); bump(); }} aria-label={`Put on ${l.name}`} aria-pressed={current?.id === l.id} className={cn("sx-look block size-14 overflow-hidden rounded-[16px]", current?.id === l.id && "sx-look-on")}>
                      <AvatarArt config={l.avatar} bust className="size-full" />
                    </button>
                    <button type="button" onClick={() => void r.saveLooks(looks.filter((x) => x.id !== l.id))} aria-label={`Remove ${l.name}`} className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-foreground text-background opacity-0 shadow transition-opacity focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100"><X className="size-3" weight="bold" /></button>
                  </motion.li>
                ))}
              </AnimatePresence>
              {looks.length < MAX_LOOKS && (
                <li>
                  <button type="button" onClick={saveLook} disabled={!!current} title={current ? "This outfit is saved" : "Save this outfit"} aria-label="Save this outfit" className="sx-look sx-look-add grid size-14 place-items-center rounded-[16px] text-foreground-muted disabled:opacity-40">
                    <Plus className="size-5" />
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}

        {r.avatar && group === "character" && (
          <label className="flex w-full items-center justify-between gap-3 rounded-[16px] bg-[var(--lg-fill-platter)] px-3.5 py-2.5 text-[14px] font-semibold text-foreground">
            <span>
              Use as my picture
              <span className="block text-[12px] font-normal text-foreground-muted">Your profile, friends, leagues and the top bar</span>
            </span>
            <Switch checked={r.avatarPic} onCheckedChange={(v) => void r.setAvatarPic(v)} />
          </label>
        )}
      </section>

      {/* The wardrobe */}
      <section className="glass rw-card flex min-w-0 flex-col gap-3 p-3 sm:p-4">
        <SlidingSegment
          fill
          label="Customize"
          value={group}
          onChange={(g) => { setGroup(g); setTab(GROUP_TABS[g][0].id); }}
          className="w-full bg-[var(--lg-fill-platter)] p-1"
          itemClassName="px-2 py-1.5 text-[14px]"
          options={[{ value: "character" as Group, label: "Character" }, { value: "profile" as Group, label: "Profile" }, { value: "docket" as Group, label: "Docket" }]}
        />
        {/* On a phone the big preview scrolls away, so a small one rides along with the tabs. */}
        <div className={cn("flex items-center gap-2", group === "character" && "@max-[58rem]/rw:sticky @max-[58rem]/rw:top-2 @max-[58rem]/rw:z-10 @max-[58rem]/rw:rounded-[18px] @max-[58rem]/rw:p-1 @max-[58rem]/rw:[background:color-mix(in_srgb,var(--surface)_88%,transparent)] @max-[58rem]/rw:shadow-[var(--lg-shadow-1)] @max-[58rem]/rw:backdrop-blur-md")}>
          {group === "character" && <span className="hidden size-10 shrink-0 overflow-hidden rounded-[12px] @max-[58rem]/rw:block"><AvatarArt config={draft} bust className="size-full" /></span>}
          <div className="-mx-1 min-w-0 flex-1 overflow-x-auto px-1 [scrollbar-width:none]">
            <SlidingSegment value={tab} onChange={setTab} options={tabs.map((t) => ({ value: t.id, label: t.label }))} label="Part" itemClassName="whitespace-nowrap px-3.5 py-1.5 text-[14px]" />
          </div>
        </div>

        {colorRows.map((row) => (
          <Swatches key={row.key} label={row.label} list={row.list} value={draft[row.key] as string} onPick={(c) => { setDraft((d) => ({ ...d, [row.key]: c })); bump(); }} />
        ))}
        {tab === "hat" && covering && <p className="px-1 text-[13px] text-foreground-muted">Your {FREE_LABEL[draft.hair]?.toLowerCase()} stays on. Hats show with other hair.</p>}

        {tab === "theme" ? (
          <div className="p-1">
            <p className="mb-3 text-[13px] text-foreground-muted">Wallpaper, light or dark, and accent. Saves as you pick, and it&apos;s the same setting as Customize Docket.</p>
            <ThemeTab />
          </div>
        ) : tab === "face" ? (
          (["eyes", "brows", "mouth"] as AvatarPart[]).map((p) => (
            <div key={p} className="flex flex-col gap-2">
              <p className="px-1 pt-1 text-[13px] font-semibold text-foreground-muted">{p === "eyes" ? "Eyes" : p === "brows" ? "Brows" : "Mouth"}</p>
              <Grid>
                {avatarChoices(p).map((c) => <AvatarTile key={c.id} c={c} on={(draft[p] ?? NONE) === c.id} preview={{ ...draft, [p]: c.id }} onPick={() => setPart(p, c.id)} />)}
              </Grid>
            </div>
          ))
        ) : isSlot(tab) ? (
          <Grid>
            {slotChoices(tab).map((c) => (
              <li key={c.id} className="min-w-0">
                <button type="button" onClick={(e) => setSlot(tab, c.id, e)} aria-pressed={(equipped[tab] ?? NONE) === c.id} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", c.item && `rarity-${rarityOfItem(c.item)}`, (equipped[tab] ?? NONE) === c.id && "sx-card-on")}>
                  <span className={cn("sx-stage relative grid aspect-square place-items-center overflow-hidden", c.item?.kind === "banner" ? "p-0" : "p-2")}>
                    <span className="grid size-full place-items-center [&>*]:max-h-full [&>*]:max-w-full">{c.item ? <PieceArt item={c.item} avatar={draft} /> : <NoneMark />}</span>
                    {(equipped[tab] ?? NONE) === c.id && <OnMark />}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5 px-2 pb-2 pt-1.5">
                    <span className="truncate text-[12.5px] font-semibold leading-tight text-foreground">{c.label}</span>
                    {c.item ? <RarityPill item={c.item} className="truncate" /> : <span className="h-4" />}
                  </span>
                </button>
              </li>
            ))}
            <MoreTile onClick={() => onShop(SHELF[tab])} />
          </Grid>
        ) : (
          <Grid>
            {avatarChoices(tab as AvatarPart).map((c) => {
              const p = tab as AvatarPart;
              const preview = { ...draft, [p]: c.id === NONE ? null : c.id, ...(p === "hair" ? { hat: null } : {}) };
              return <AvatarTile key={c.id} c={c} on={(draft[p] ?? NONE) === c.id} preview={preview} onPick={() => setPart(p, c.id)} focus={p === "outfit" ? "body" : undefined} />;
            })}
            {SHELF[tab] && <MoreTile onClick={() => onShop(SHELF[tab])} />}
          </Grid>
        )}
        {tab === "face" && <ul className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-2"><MoreTile onClick={() => onShop("face")} /></ul>}
      </section>
    </div>
  );
}

const Grid = ({ children }: { children: React.ReactNode }) => <ul className="grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-2">{children}</ul>;
const NoneMark = () => <span aria-hidden className="block size-9 rounded-full border-2 border-dashed border-[var(--lg-hairline-strong,var(--border))] opacity-70" />;
const OnMark = () => <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-white shadow"><Check className="size-3.5" weight="bold" /></span>;

function AvatarTile({ c, on, preview, onPick, focus }: { c: Choice; on: boolean; preview: AvatarConfig; onPick: () => void; focus?: "body" }) {
  return (
    <li className="min-w-0">
      <button type="button" onClick={onPick} aria-pressed={on} aria-label={c.label} className={cn("sx-card sx-card-mini flex w-full flex-col text-left", c.item && `rarity-${rarityOfItem(c.item)}`, on && "sx-card-on")}>
        <span className="sx-stage relative block aspect-square overflow-hidden p-0">
          {c.id === NONE ? <span className="grid size-full place-items-center"><NoneMark /></span> : <AvatarArt config={preview} bust={focus !== "body"} focus={focus} className="size-full" />}
          {on && <OnMark />}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 px-2 pb-2 pt-1.5">
          <span className="truncate text-[12.5px] font-semibold leading-tight text-foreground">{c.label}</span>
          {c.item ? <RarityPill item={c.item} className="truncate" /> : <span className="text-[11px] font-semibold text-foreground-subtle">{c.id === NONE ? "" : "Free"}</span>}
        </span>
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
      <span className="w-[44px] shrink-0 text-[13px] font-semibold text-foreground-muted">{label}</span>
      <div className="-my-1 flex gap-2 overflow-x-auto py-1 pr-1 [scrollbar-width:none]">
        {list.map((c) => (
          <button key={c} type="button" onClick={() => onPick(c)} aria-label={`${label} ${c}`} aria-pressed={value === c} className={cn("size-8 shrink-0 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-shadow", value === c ? "ring-2 ring-accent" : "ring-1 ring-black/10")} style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}
