"use client";
import { AvatarArt } from "@/components/rewards/avatar-art";
import { DEFAULT_AVATAR } from "@/lib/rewards/avatar";

import { useLayoutEffect, useRef, useState } from "react";
import { Check, Play, Zap } from "@/components/icons";
import { Crystal, Flame } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { BANNERS, DARK_BANNERS, FLAME_SKINS, GLOWS, NAME_STYLES, RARITY, rarityOf, type ShopItem } from "@/lib/rewards/catalog";
import { Pet } from "@/components/rewards/pet";
import { playFx } from "@/lib/rewards/fx";
import { playRewardSound } from "@/lib/rewards/sounds";
import { sceneAsset } from "@/lib/theme-scenes";
import { cn } from "@/lib/utils";

/*
 * How any shop item looks, at any size. Shared by the Shop, the Collection
 * and the Guide pages so a piece always looks the same wherever it shows.
 */

export type ArtSize = "sm" | "md" | "lg";
const S = {
  sm: { icon: "size-10", avatar: "size-10", flame: "h-10 w-8", play: "size-9", text: "text-[11px]" },
  md: { icon: "size-16", avatar: "size-14", flame: "h-16 w-12", play: "size-12", text: "text-[13px]" },
  lg: { icon: "size-28", avatar: "size-24", flame: "h-28 w-20", play: "size-16", text: "text-[16px]" },
};

export const flameVars = (id: string) => {
  const k = FLAME_SKINS[id];
  return k ? ({ ["--fl-c" as string]: k.c, ["--fl-b" as string]: k.b, ["--fl-a" as string]: k.a, ["--fl-end" as string]: k.end } as React.CSSProperties) : undefined;
};

/** The CSS class that colors a tile or stage by rarity. */
export const rarityClass = (item: ShopItem) => `rarity-${rarityOf(item)}`;
export const rarityName = (item: ShopItem) => {
  const r = rarityOf(item);
  return r === "guide" ? "Guide" : r === "gift" ? "Gift" : RARITY[r].label;
};

function TryEffect({ id, size }: { id: string; size: ArtSize }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        const r = ref.current?.getBoundingClientRect();
        if (r) playFx(id, r.left + r.width / 2, r.top + r.height / 2);
      }}
      aria-label="Try this effect"
      className={cn("relative z-[2] grid place-items-center rounded-full bg-emerald-500 text-white shadow-md transition-transform active:scale-90", S[size].play)}
    >
      <Check className="size-1/2" weight="bold" />
    </button>
  );
}

/** `still` draws effects and sounds as a plain badge, for use inside a
 * card that's already a button (a button can't hold another). */
export function ItemArt({ item, size = "md", initials = "?", icon = null, theme = "light", still = false }: { item: ShopItem; size?: ArtSize; initials?: string; icon?: string | null; theme?: "light" | "dark"; still?: boolean }) {
  const z = S[size];
  if (still && (item.kind === "effect" || item.kind === "sound")) {
    return (
      <span className={cn("grid place-items-center rounded-full text-white shadow-md", item.kind === "effect" ? "bg-emerald-500" : "bg-[var(--rar)]", z.play)}>
        {item.kind === "effect" ? <Check className="size-1/2" weight="bold" /> : <Play className="size-1/2" weight="bold" />}
      </span>
    );
  }
  switch (item.kind) {
    case "avatar": {
      // The piece on a plain avatar, so you see exactly what you'd wear.
      const part = item.part ?? "hat";
      const config = { ...DEFAULT_AVATAR, bg: part === "bg" ? item.id : "sky", [part]: item.id, ...(part === "hair" ? { hat: null } : {}) };
      return <span className={cn("block overflow-hidden rounded-[22%]", z.avatar)}><AvatarArt config={config} bust={part !== "bg" && part !== "outfit"} className="size-full" /></span>;
    }
    case "icon":
      return <span className={cn("block", z.icon)}><IconTile id={item.id} /></span>;
    case "frame":
      return <RewardAvatar initials={initials} icon={icon} frame={item.id} className={z.avatar} />;
    case "flame":
      return <span style={flameVars(item.id)}><Flame className={z.flame} /></span>;
    case "glow":
      return <span className="absolute inset-0 block rounded-[inherit]" style={{ background: GLOWS[item.id], backgroundColor: "var(--surface)" }} />;
    case "effect":
      return <TryEffect id={item.id} size={size} />;
    case "sound":
      return (
        <button type="button" onClick={(e) => { e.stopPropagation(); playRewardSound(item.id); }} aria-label={`Play ${item.name}`} className={cn("relative z-[2] grid place-items-center rounded-full bg-[var(--rar)] text-white shadow-md transition-transform active:scale-90", z.play)}>
          <Play className="size-1/2" weight="bold" />
        </button>
      );
    case "title":
      return <span className={cn("max-w-[90%] truncate rounded-full bg-surface/90 px-3 py-1 font-semibold text-foreground shadow-sm", z.text)}>{item.name}</span>;
    case "theme":
      return <span className="absolute inset-0 block rounded-[inherit] bg-cover bg-center" style={{ backgroundImage: `url(${sceneAsset(item.id.replace("scene-", ""), theme)})` }} />;
    case "banner":
      return (
        <span className="absolute inset-0 block rounded-[inherit]" style={{ background: BANNERS[item.id] }}>
          <span className={cn("absolute bottom-2 left-3 font-semibold", z.text, DARK_BANNERS.has(item.id) ? "text-white" : "text-black/75")}>{initials}</span>
        </span>
      );
    case "namestyle":
      return <span className={cn("font-bold tracking-tight", size === "lg" ? "text-[34px]" : size === "md" ? "text-[20px]" : "text-[13px]")} style={nameStyle(item.id)}>{size === "sm" ? "Aa" : "Your name"}</span>;
    case "pet":
      return <Pet id={item.id} stage="grown" mood="happy" className={size === "lg" ? "size-40" : size === "md" ? "size-24" : "size-10"} />;
    case "boost":
      return (
        <span className={cn("grid place-items-center rounded-[28%] bg-gradient-to-br from-amber-300 via-orange-500 to-rose-500 text-white shadow-lg", z.icon)}>
          <Zap className="size-1/2" weight="bold" />
        </span>
      );
    case "mystery":
      return (
        <span className={cn("grid place-items-center rounded-[22%] bg-gradient-to-br from-violet-500 via-fuchsia-500 to-amber-400 font-black text-white shadow-lg", z.icon)} style={{ fontSize: size === "lg" ? 56 : size === "md" ? 30 : 18 }}>
          ?
        </span>
      );
    default:
      return <Crystal className={z.icon} />;
  }
}

/** Fills the stage edge to edge (themes, glows, banners) or centers the art. */
export const fillsStage = (item: ShopItem) => item.kind === "theme" || item.kind === "glow" || item.kind === "banner";
/** Avatar pieces need a little more room than a frame. */
export const isAvatarItem = (item: ShopItem) => item.kind === "avatar";

/** Inline style for a name in a name style (gradient text). */
export const nameStyle = (id: string | null | undefined): React.CSSProperties | undefined =>
  id && NAME_STYLES[id] ? { backgroundImage: NAME_STYLES[id], WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" } : undefined;

/** Art shrunk to fit a small tile. Full-bleed pieces (banners, glows,
 * themes) fill the tile instead: a transform would trap them in a dot.
 * The art is taken out of the flow and centered, then scaled to fit the
 * tile it's in (never past `scale`). A plain scale() kept the art's full
 * size in the layout, so big pieces like companions sat off-center and
 * got cropped. */
export function ArtFit({ item, scale, ...rest }: { item: ShopItem; scale: string } & Omit<Parameters<typeof ItemArt>[0], "item">) {
  const box = useRef<HTMLSpanElement>(null);
  const art = useRef<HTMLSpanElement>(null);
  const max = Number(scale) || 1;
  const [fit, setFit] = useState(max);
  useLayoutEffect(() => {
    const b = box.current;
    const a = art.current;
    if (!b || !a) return;
    const measure = () => {
      const w = a.offsetWidth;
      const h = a.offsetHeight;
      if (!w || !h || !b.clientWidth || !b.clientHeight) return;
      setFit(Math.min(max, (b.clientWidth * 0.86) / w, (b.clientHeight * 0.86) / h));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    return () => ro.disconnect();
  }, [max, item.id]);
  if (fillsStage(item)) return <ItemArt item={item} {...rest} />;
  return (
    <span ref={box} className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <span ref={art} className="inline-flex shrink-0" style={{ transform: `scale(${fit})` }}>
        <ItemArt item={item} {...rest} />
      </span>
    </span>
  );
}
