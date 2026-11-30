"use client";

import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, Play, X } from "@/components/icons";
import { Flame, Gem } from "@/components/rewards/art";
import { AvatarStudio } from "@/components/rewards/avatar-studio";
import { GlowLight } from "@/components/rewards/glow-light";
import { ArtFit, ItemArt, fillsStage, flameVars, nameStyle } from "@/components/rewards/item-art";
import { RewardAvatar } from "@/components/rewards/parts";
import { Pet } from "@/components/rewards/pet";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { useTheme, SCENES } from "@/components/theme-provider";
import { BANNERS, SHOP, SLOT_KIND, availability, forSale, itemById, type ShopItem, type Slot } from "@/lib/rewards/catalog";
import { BADGES } from "@/lib/rewards/engine";
import { perkFor, stageFor, moodFor } from "@/lib/rewards/pets";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";
import { RETIRED_SCENES } from "@/lib/theme-scenes";
import { MATERIALIZE, SPRING } from "@/lib/motion";
import { useLastDefined } from "@/lib/use-last-defined";
import { ContentTransition } from "@/components/motion/content-transition";
import { cn } from "@/lib/utils";
import { openUi } from "@/lib/ui-bus";
import type { useRewards } from "@/lib/use-rewards";

/*
 * Style (Rewards 3): the one place for everything you can wear. It replaces
 * the shop, the collection and the loadout. You always see yourself, tap a
 * piece to try it on, and the same tap wears it if it's yours. If it isn't,
 * a bar shows what it costs, and nothing is bought until you press Get.
 *
 * Four sections, each named for where it shows up: Avatar, Profile (what
 * friends and your league see), Docket (what you see while you work) and
 * Companion.
 */

type R = ReturnType<typeof useRewards>;
export type StyleSection = "avatar" | "profile" | "docket" | "companion";
type Kind = ShopItem["kind"];

const SECTIONS: { id: StyleSection; label: string; kinds: Kind[] }[] = [
  { id: "avatar", label: "Avatar", kinds: ["avatar"] },
  { id: "profile", label: "Profile", kinds: ["frame", "banner", "namestyle", "flame", "title"] },
  { id: "docket", label: "Docket", kinds: ["theme", "glow", "effect", "sound"] },
  { id: "companion", label: "Companion", kinds: ["pet"] },
];
const KIND: Partial<Record<Kind, { label: string; line: string }>> = {
  frame: { label: "Frames", line: "A ring around your picture" },
  banner: { label: "Banners", line: "Behind your name in the league" },
  namestyle: { label: "Name color", line: "Your name, the way friends see it" },
  flame: { label: "Streak flame", line: "The color of your streak" },
  title: { label: "Title", line: "Earned with awards, never bought" },
  theme: { label: "Earlier scenes", line: "Scenes you bought before wallpapers went free" },
  glow: { label: "Glow", line: "Light across your Today card" },
  effect: { label: "Check-off effect", line: "Plays when you finish something" },
  sound: { label: "Check-off sound", line: "Plays when you finish something" },
  pet: { label: "Companions", line: "Grows as you work and pays a small gem perk while it's out" },
};

const BADGES_BY_ID: Record<string, { name: string }> = Object.fromEntries(BADGES.map((b) => [b.id, b]));
const slotOf = (k: Kind): Slot | null => (Object.keys(SLOT_KIND) as Slot[]).find((s) => SLOT_KIND[s] === k) ?? null;
const sceneId = (i: ShopItem) => i.id.replace("scene-", "");
/** Effects play on the little Today card in the preview, the way they'll
 * really look, instead of bursting out of the tile you tapped. */
function playOnPreview(id: string | null | undefined, e: React.MouseEvent) {
  const card = document.querySelector("[data-style-fx-target]")?.getBoundingClientRect();
  const onScreen = card && card.bottom > 0 && card.top < window.innerHeight;
  if (onScreen) playFx(id, card.left + card.width / 2, card.top + card.height / 2);
  else playFx(id, e.clientX, e.clientY);
}

/** The places on the Style page. Docket's own look (glow, check-off effects
 * and sounds) lives in Customize beside the wallpapers, which renders the
 * same shelf with `embedded`. */
const PAGE_SECTIONS = SECTIONS.filter((s) => s.id !== "docket");

export function Style({ r, name, initials, section: asked, onSection, embedded = false }: { r: R; name: string; initials: string; section: StyleSection; onSection: (s: StyleSection) => void; embedded?: boolean }) {
  const { scene, setScene, theme } = useTheme();
  const today = DateTime.now().toISODate()!;
  const earnedBadges = useMemo(() => new Set(r.progress!.badges.filter((b) => b.earned).map((b) => b.id)), [r.progress]);
  const section = SECTIONS.find((s) => s.id === asked) ?? SECTIONS[0];
  const [kindPick, setKind] = useState<Partial<Record<StyleSection, Kind>>>({});
  // Wallpapers are free in Customize now, so Scenes only shows for people
  // who bought one before.
  const ownsScene = SHOP.some((i) => i.kind === "theme" && r.owns(i.id));
  // Customize already lists bought scenes under its wallpapers.
  const kinds = section.kinds.filter((k) => k !== "theme" || (ownsScene && !embedded));
  const kind = kindPick[section.id] ?? kinds[0];
  const [trying, setTrying] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);

  const owns = (i: ShopItem) => (i.kind === "title" && i.badge ? earnedBadges.has(i.badge) : r.owns(i.id));
  const sellable = (i: ShopItem) => forSale(i) && i.price > 0 && !i.pass && !i.giftOnly && !i.guideOnly && !i.referral && availability(i, today).ok;
  const earnable = (i: ShopItem) => i.kind === "title" && !!i.badge;
  const shown = (i: ShopItem) => !RETIRED_SCENES.has(sceneId(i)) || owns(i);
  const wearing = (i: ShopItem) => (i.kind === "theme" ? scene === sceneId(i) : (() => { const s = slotOf(i.kind); return !!s && r.equipped[s] === i.id; })());

  const pieces = useMemo(
    () =>
      SHOP.filter((i) => i.kind === kind && shown(i) && (owns(i) || sellable(i) || earnable(i))).sort(
        (a, b) => Number(owns(b)) - Number(owns(a)) || Number(earnable(a)) - Number(earnable(b)) || a.price - b.price || a.name.localeCompare(b.name),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, r.state, earnedBadges, scene],
  );
  const have = pieces.filter(owns).length;

  function wear(i: ShopItem | null, k: Kind = kind) {
    if (k === "theme") return i && setScene(sceneId(i) as Parameters<typeof setScene>[0]);
    const slot = slotOf(k);
    if (slot) void r.equip(slot, i?.id ?? null);
  }
  function tap(i: ShopItem, e: React.MouseEvent) {
    if (owns(i)) {
      setTrying(null);
      // Tapping what you're wearing takes it off (not scenes: there's always one).
      wear(wearing(i) && i.kind !== "theme" ? null : i);
      if (i.kind === "effect") playOnPreview(i.id, e);
      if (i.kind === "sound") playRewardSound(i.id);
      return;
    }
    setTrying((t) => (t?.id === i.id ? null : i));
    if (i.kind === "effect") playOnPreview(i.id, e);
    if (i.kind === "sound") playRewardSound(i.id);
  }
  async function get(i: ShopItem) {
    if (busy) return;
    setBusy(true);
    try {
      if (await r.purchase(i.id, i.name)) {
        wear(i, i.kind);
        setTrying(null);
      }
    } finally {
      setBusy(false);
    }
  }

  // What the preview shows: what you wear, with the piece you're trying on top.
  // The bar keeps the last piece while it slides away.
  const shownTry = useLastDefined(trying);
  const look = { ...r.equipped, ...(trying && slotOf(trying.kind) ? { [slotOf(trying.kind)!]: trying.id } : {}) };
  const lookScene = trying?.kind === "theme" ? trying : itemById(`scene-${scene}`) ?? null;

  return (
    <div className={cn("flex flex-col gap-4 transition-[padding] duration-300", trying && "pb-[76px]")}>
      {!embedded && <SlidingSegment
        fill
        label="Style"
        value={section.id}
        onChange={(id) => { setTrying(null); onSection(id); }}
        className="glass w-full p-1 @min-[44rem]/rw:max-w-[400px]"
        itemClassName="px-2 py-2 text-[14px]"
        options={PAGE_SECTIONS.map((s) => ({ value: s.id, label: s.label }))}
      />}

      <ContentTransition id={section.id}>
      {section.id === "avatar" ? (
        <AvatarStudio r={r} name={name} />
      ) : (
        <div className={cn("grid gap-4", !embedded && "@min-[50rem]/rw:grid-cols-[300px_minmax(0,1fr)] @min-[50rem]/rw:items-start")}>
          {/* You, the way it'll look. In Customize the real page is the
              preview, so there's no picture of it. */}
          {!embedded && <div className="@min-[50rem]/rw:sticky @min-[50rem]/rw:top-4">
            {section.id === "profile" && <ProfilePreview r={r} look={look} name={name} initials={initials} />}
            {section.id === "docket" && <DocketPreview look={look} sceneItem={lookScene} theme={theme} />}
            {section.id === "companion" && <CompanionPreview r={r} pet={look.pet} />}
          </div>}

          <section className={cn("flex min-w-0 flex-col gap-3", !embedded && "glass rw-card p-3 sm:p-4")}>
            {kinds.length > 1 && (
              <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
                {kinds.map((k) => (
                  <button key={k} type="button" aria-pressed={k === kind} onClick={() => { setTrying(null); setKind((m) => ({ ...m, [section.id]: k })); }} className={cn("relative isolate flex h-9 shrink-0 items-center rounded-full px-3.5 text-[14px] font-semibold transition-colors duration-200", k === kind ? "text-accent" : "text-foreground-muted hover:text-foreground")}>
                    {k === kind && <motion.span layoutId={`style-kind-${section.id}`} transition={SPRING.snappy} className="absolute inset-0 -z-10 rounded-full bg-accent-soft" />}
                    {KIND[k]?.label}
                  </button>
                ))}
              </div>
            )}
            <ContentTransition id={`${section.id}-${kind}`} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <p className="min-w-0 text-[13px] text-foreground-muted">{KIND[kind]?.line}</p>
              <p className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground-muted">{have} of {pieces.length} yours</p>
            </div>
            <ul className="grid grid-cols-3 gap-2 @min-[36rem]/rw:grid-cols-4 @min-[64rem]/rw:grid-cols-5">
              {pieces.map((i) => (
                <Piece key={i.id} item={i} owned={owns(i)} on={wearing(i)} trying={trying?.id === i.id} earnHint={earnable(i) && !owns(i) ? BADGES_BY_ID[i.badge!]?.name : undefined} initials={initials} icon={r.equipped.icon} theme={theme} onTap={(e) => tap(i, e)} />
              ))}
            </ul>
            </ContentTransition>
          </section>
        </div>
      )}
      </ContentTransition>

      {/* The one decision: keep the piece you're trying, or put it back. One
          bar that stays put while its contents change, pinned to the bottom
          of the window from a zero-height anchor so the page never jumps.
          Below lg it leaves room on the right for the Ask button. */}
      {/* Sticky offsets count from inside main's bottom padding, which on
          phones is the tab bar clearance plus 5rem, so pull back the 5rem. */}
      <div className={cn("pointer-events-none sticky z-20 -mt-4 h-0", embedded ? "bottom-3" : "bottom-[calc(12px-5rem)] md:bottom-4")}>
        <AnimatePresence>
          {trying && shownTry && (
            <motion.div key="try" initial={{ "--lg-fade": 0, scale: 0.96, y: 16 }} animate={{ "--lg-fade": 1, scale: 1, y: 0, transition: MATERIALIZE.animate.transition }} exit={{ "--lg-fade": 0, scale: 0.98, y: 10, transition: MATERIALIZE.exit.transition }} className="lg-fade pointer-events-auto absolute inset-x-0 bottom-0 max-lg:right-[64px]">
              <TryBar r={r} item={shownTry} earnable={earnable(shownTry)} busy={busy} onPutBack={() => setTrying(null)} onGet={() => void get(shownTry)} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function TryBar({ r, item, earnable, busy, onPutBack, onGet }: { r: R; item: ShopItem; earnable: boolean; busy: boolean; onPutBack: () => void; onGet: () => void }) {
  const short = item.price - r.balance;
  const detail = earnable
    ? `Earn the ${BADGES_BY_ID[item.badge!]?.name ?? "matching"} award and it's yours.`
    : short > 0
      ? `You have ${r.balance.toLocaleString()} gems. ${short.toLocaleString()} more to go.`
      : `You have ${r.balance.toLocaleString()} gems.`;
  return (
    <div className="lg-overlay mx-auto flex max-w-[640px] items-center gap-2 rounded-[22px] py-2.5 pl-4 pr-2.5 sm:gap-3 shadow-[var(--lg-shadow-4)]">
      <motion.div key={item.id} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.snappy} className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-foreground"><span className="max-sm:hidden">Trying on </span>{item.name}</p>
        <p className="truncate text-[13px] text-foreground-muted">{detail}</p>
      </motion.div>
      <button type="button" onClick={onPutBack} aria-label="Put back" className="rw-btn rw-btn-ghost h-10 shrink-0 px-0 text-[14px] max-sm:w-10 sm:px-4"><X className="size-4 sm:hidden" weight="bold" /><span className="max-sm:hidden">Put back</span></button>
      {!earnable && (short > 0 ? (
        <span className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-[var(--lg-fill-well)] px-4 text-[14px] font-semibold tabular-nums text-foreground-muted">
          <Gem className="size-4" /> {item.price.toLocaleString()}
        </span>
      ) : (
        <button type="button" onClick={onGet} disabled={busy} className="rw-btn h-10 shrink-0 px-4 text-[14px]">
          Get <Gem className="size-4" /> <span className="tabular-nums">{item.price.toLocaleString()}</span>
        </button>
      ))}
    </div>
  );
}

function Piece({ item, owned, on, trying, earnHint, initials, icon, theme, onTap }: { item: ShopItem; owned: boolean; on: boolean; trying: boolean; earnHint?: string; initials: string; icon: string | null; theme: "light" | "dark"; onTap: (e: React.MouseEvent) => void }) {
  const label = item.kind === "theme" ? (SCENES.find((s) => `scene-${s.id}` === item.id)?.label ?? item.name) : item.name;
  return (
    <li>
      <button
        type="button"
        onClick={onTap}
        aria-pressed={on || trying}
        aria-label={`${label}${owned ? (on ? ", wearing" : ", yours") : earnHint ? `, earn with ${earnHint}` : `, ${item.price} gems`}`}
        className={cn("rw-piece group relative flex w-full flex-col gap-1.5 rounded-[18px] p-1.5 text-left", on && "rw-piece-on", trying && "rw-piece-try")}
      >
        <span className={cn("relative grid aspect-square w-full place-items-center overflow-hidden rounded-[13px] bg-[var(--lg-fill-well)]", fillsStage(item) && "p-0")}>
          {item.kind === "title" ? (
            <span className="art-title-chip rounded-full px-2.5 py-1 text-center text-[12px] font-semibold leading-tight">{item.name}</span>
          ) : fillsStage(item) ? (
            <ItemArt still item={item} size="md" initials={initials} icon={icon} theme={theme} />
          ) : (
            <ArtFit still scale="0.8" item={item} size="md" initials={initials} icon={icon} theme={theme} />
          )}
          <AnimatePresence initial={false}>
            {on && <motion.span key="on" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }} transition={SPRING.snappy} className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-accent text-accent-foreground shadow-sm"><Check className="size-3.5" weight="bold" /></motion.span>}
          </AnimatePresence>
          {(item.kind === "effect" || item.kind === "sound") && <span className="absolute bottom-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-surface/85 text-foreground-muted opacity-0 shadow-sm transition-opacity group-hover:opacity-100"><Play className="size-3" weight="bold" /></span>}
        </span>
        <span className="flex min-h-[20px] items-center justify-between gap-1.5 px-1 pb-0.5">
          <span className="min-w-0 truncate text-[13px] font-semibold text-foreground">{label}</span>
          {!owned && (earnHint ? <Lock className="size-3.5 shrink-0 text-foreground-subtle" /> : (
            <span className="flex shrink-0 items-center gap-0.5 text-[12px] font-semibold tabular-nums text-foreground-muted"><Gem className="size-3" />{item.price.toLocaleString()}</span>
          ))}
        </span>
      </button>
    </li>
  );
}

// ------------------------------------------------------------ previews

type Look = R["equipped"];

function ProfilePreview({ r, look, name, initials }: { r: R; look: Look; name: string; initials: string }) {
  const p = r.progress!;
  const title = look.title ? itemById(look.title)?.name : p.levelTitle;
  return (
    <section className="glass rw-card relative isolate flex flex-col items-center overflow-hidden pb-5 text-center">
      {/* The banner melts into the card instead of ending on a hard line. */}
      <span aria-hidden className="block h-[92px] w-full transition-[background] duration-500" style={{ background: look.banner ? BANNERS[look.banner] : "color-mix(in srgb, var(--accent) 22%, transparent)", maskImage: "linear-gradient(to bottom, #000 35%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 35%, transparent)" }} />
      <RewardAvatar initials={initials} icon={look.icon} frame={look.frame} avatar={r.avatar} className="-mt-12 size-[104px] text-[32px] shadow-[var(--lg-shadow-2)]" />
      <p className="mt-3 max-w-[90%] truncate text-[24px] font-bold tracking-[-0.03em] text-foreground" style={nameStyle(look.namestyle)}>{name.split(" ")[0] || "You"}</p>
      <p className="text-[13px] text-foreground-muted">{title} · Level {p.level}</p>
      <span className="mt-3 flex items-center gap-1.5 rounded-full bg-[var(--lg-fill-platter)] px-3 py-1 text-[14px] font-semibold tabular-nums text-foreground" style={look.flame ? flameVars(look.flame) : undefined}>
        <Flame state={p.streak ? "lit" : "out"} className="h-4 w-3" />
        {p.streak} day streak
      </span>
      <p className="mt-3 px-5 text-[12px] text-foreground-subtle">This is how friends and your league see you.</p>
    </section>
  );
}

function DocketPreview({ look, sceneItem, theme }: { look: Look; sceneItem: ShopItem | null; theme: "light" | "dark" }) {
  return (
    <section className="glass rw-card flex flex-col gap-3 p-3">
      <span className="relative block aspect-[16/10] overflow-hidden rounded-[18px] bg-[linear-gradient(140deg,color-mix(in_oklab,var(--accent)_22%,transparent),color-mix(in_oklab,var(--accent)_6%,transparent))]">
        {sceneItem && <span className="absolute inset-0 [&>*]:size-full"><ItemArt still item={sceneItem} size="lg" theme={theme} /></span>}
        {/* A little Today card on the scene, lit by your glow. */}
        <span data-style-fx-target className="glass absolute inset-x-5 bottom-5 top-[38%] isolate overflow-hidden rounded-[16px] p-3 text-left">
          {look.glow && <GlowLight id={look.glow} />}
          <span className="relative block text-[12px] font-semibold text-foreground-muted">Up next</span>
          <span className="relative mt-1 block truncate text-[15px] font-semibold text-foreground">Lab report draft</span>
          <span className="relative mt-2 block h-1.5 w-2/3 rounded-full bg-[var(--lg-fill-well)]" />
        </span>
      </span>
      <div className="flex gap-2">
        <button type="button" disabled={!look.effect} onClick={(e) => playOnPreview(look.effect, e)} className="rw-btn rw-btn-ghost h-10 flex-1 text-[14px] disabled:opacity-50"><Play className="size-3.5" weight="bold" /> Effect</button>
        <button type="button" disabled={!look.sound} onClick={() => playRewardSound(look.sound)} className="rw-btn rw-btn-ghost h-10 flex-1 text-[14px] disabled:opacity-50"><Play className="size-3.5" weight="bold" /> Sound</button>
      </div>
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-[12px] text-foreground-subtle">What you see while you work. Only you see these.</p>
        <button type="button" onClick={() => openUi("themes")} className="shrink-0 text-[13px] font-semibold text-accent hover:underline">Wallpaper</button>
      </div>
    </section>
  );
}

function CompanionPreview({ r, pet }: { r: R; pet: string | null }) {
  const p = r.progress!;
  const item = pet ? itemById(pet) : null;
  const since = pet ? Math.max(0, p.earned - (r.prefs.pets?.[pet] ?? p.earned)) : 0;
  const stage = pet ? stageFor(since) : null;
  const perk = pet ? perkFor(pet) : null;
  return (
    <section className="glass rw-card flex flex-col items-center gap-2 p-5 text-center">
      {pet && stage ? (
        <>
          <Pet id={pet} stage={stage.stage} mood={moodFor(p.streak, p.streakAtRisk)} className="size-32" />
          <p className="text-[20px] font-semibold tracking-[-0.02em] text-foreground">{item?.name}</p>
          <p className="text-[13px] text-foreground-muted">{stage.name}{stage.next ? `, ${(stage.next.at - since).toLocaleString()} XP to grow` : ", fully grown"}</p>
          {perk && <p className="mt-1 rounded-[14px] bg-[var(--lg-fill-platter)] px-3 py-2 text-[13px] text-foreground"><b className="font-semibold">{perk.name}.</b> {perk.lines[stage.stage === "grown" ? 2 : stage.stage === "kid" ? 1 : 0]}</p>}
        </>
      ) : (
        <>
          <span className="grid size-32 place-items-center rounded-full bg-[var(--lg-fill-well)] text-[40px]">?</span>
          <p className="text-[17px] font-semibold text-foreground">No companion out</p>
          <p className="text-[13px] text-foreground-muted">Pick one to bring it along on Today. It grows as you finish work.</p>
        </>
      )}
    </section>
  );
}
