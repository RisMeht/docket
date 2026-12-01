"use client";
import { AvatarArt, bustFor, withPiece } from "@/components/rewards/avatar-art";
import { Fluent, SOUND_ART, USEFUL_ART } from "@/components/rewards/fluent";

import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import type { AvatarConfig } from "@/lib/rewards/avatar";
import { Check, Play } from "@/components/icons";
import { Crystal, Flame } from "@/components/rewards/art";
import { IconTile, RewardAvatar } from "@/components/rewards/parts";
import { BANNERS, DARK_BANNERS, FLAME_SKINS, NAME_STYLES, RARITY, rarityOf, type ShopItem } from "@/lib/rewards/catalog";
import { Pet } from "@/components/rewards/pet";
import { GlowPreview } from "@/components/rewards/glow-light";
import { fxLook, playFx } from "@/lib/rewards/fx";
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

/**
 * Who the art is about. Pieces are drawn on you where they can be (a frame
 * around your avatar, a title under your name, your streak in your flame),
 * so a preview shows what you'd actually get instead of a stock sample.
 */
export type ArtWearer = { name: string; avatar: Partial<AvatarConfig> | null; streak: number };
const ArtWearerContext = createContext<ArtWearer>({ name: "", avatar: null, streak: 0 });
export const ArtWearerProvider = ArtWearerContext.Provider;

/** A still of an effect: its own colours and shapes bursting out of a check,
 * so twenty effects no longer look like twenty identical green ticks. */
function EffectStill({ id, px }: { id: string; px: number }) {
  const look = fxLook(id);
  // Two rings, mid-burst: a dense inner one and a wider, smaller outer one.
  const ring = (n: number, d: number, size: number, off: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + off + (i % 2 ? 0.1 : -0.06);
      const dd = d + ((i * 7) % 3) * 3.5;
      return { x: 50 + Math.cos(a) * dd, y: 50 + Math.sin(a) * dd, c: look.colors[(i + Math.round(off * 3)) % look.colors.length], s: size + ((i * 5) % 4) * 0.7, r: (a * 180) / Math.PI };
    });
  const parts = [...ring(10, 25, 3.6, 0.2), ...ring(16, 38, 2.6, 0)];
  const mark = (p: (typeof parts)[number], i: number) => {
    switch (look.shape) {
      case "star":
        return <path key={i} d="M0,-1 L0.29,-0.4 L0.95,-0.31 L0.47,0.15 L0.59,0.81 L0,0.5 L-0.59,0.81 L-0.47,0.15 L-0.95,-0.31 L-0.29,-0.4Z" fill={p.c} transform={`translate(${p.x} ${p.y}) scale(${p.s * 1.15}) rotate(${p.r})`} />;
      case "rect":
      case "coin":
        return <rect key={i} x={-p.s * 0.6} y={-p.s * 0.35} width={p.s * 1.2} height={p.s * 0.7} rx={look.shape === "coin" ? p.s * 0.35 : 0.6} fill={p.c} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`} />;
      case "streak":
      case "shard":
        return <rect key={i} x={-p.s * 1.3} y={-0.9} width={p.s * 2.6} height={1.8} rx={0.9} fill={p.c} transform={`translate(${p.x} ${p.y}) rotate(${p.r})`} />;
      case "petal":
        return <ellipse key={i} rx={p.s * 0.95} ry={p.s * 0.5} fill={p.c} transform={`translate(${p.x} ${p.y}) rotate(${p.r + 30})`} />;
      case "bubble":
        return <circle key={i} cx={p.x} cy={p.y} r={p.s * 0.95} fill="none" stroke={p.c === "#ffffff" ? "#93c5fd" : p.c} strokeWidth={1.1} />;
      default:
        return <circle key={i} cx={p.x} cy={p.y} r={p.s * 0.6} fill={p.c} />;
    }
  };
  return (
    <svg viewBox="0 0 100 100" width={px} height={px} aria-hidden className="art-fx overflow-visible">
      <defs>
        <radialGradient id={`fxh-${id}`}><stop offset="0" stopColor={look.colors[0]} stopOpacity="0.45" /><stop offset="1" stopColor={look.colors[0]} stopOpacity="0" /></radialGradient>
        <linearGradient id={`fxc-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4ade80" /><stop offset="1" stopColor="#16a34a" /></linearGradient>
      </defs>
      <circle cx="50" cy="50" r="46" fill={`url(#fxh-${id})`} />
      {look.ring && <circle cx="50" cy="50" r="31" fill="none" stroke={look.ring} strokeOpacity={0.5} strokeWidth={1.4} strokeDasharray="2 3" />}
      <g className="art-fx-burst">{parts.map(mark)}</g>
      <circle cx="50" cy="50" r="16" fill={`url(#fxc-${id})`} stroke="#fff" strokeOpacity="0.9" strokeWidth="1.6" />
      <path d="M43 50.5 L48 55.5 L57.5 45.5" fill="none" stroke="#fff" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A still of a sound: what makes it, on a soft disc in its rarity color,
 * with a little waveform under it. */
function SoundStill({ id, px }: { id: string; px: number }) {
  const art = SOUND_ART[id];
  if (!art) return <SoundWave id={id} px={px} />;
  return (
    <span aria-hidden className="art-sound relative grid place-items-center" style={{ width: px, height: px }}>
      <span className="absolute inset-[6%] rounded-full" style={{ background: "radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--rar) 34%, transparent), color-mix(in srgb, var(--rar) 10%, transparent) 70%)" }} />
      <Fluent name={art} className="relative size-[66%] drop-shadow-[0_8px_12px_rgba(0,0,0,0.25)]" />
    </span>
  );
}

/** The fallback: a little waveform of its own shape. */
function SoundWave({ id, px }: { id: string; px: number }) {
  const seed = [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const bars = Array.from({ length: 9 }, (_, i) => {
    const h = Math.imul(seed ^ (i * 2654435761), 1103515245) >>> 0;
    const env = Math.sin(((i + 0.5) / 9) * Math.PI);
    return 0.25 + env * (0.45 + ((h >>> 8) % 100) / 220);
  });
  return (
    <svg viewBox="0 0 100 100" width={px} height={px} aria-hidden className="art-sound">
      <circle cx="50" cy="50" r="40" fill="color-mix(in srgb, var(--rar) 16%, transparent)" />
      {bars.map((b, i) => (
        <rect key={i} className="art-sound-bar" style={{ animationDelay: `${i * 70}ms` }} x={22 + i * 6.6} y={50 - b * 26} width={3.6} height={b * 52} rx={1.8} fill="var(--rar)" />
      ))}
    </svg>
  );
}

/** `still` draws effects and sounds as a plain badge, for use inside a
 * card that's already a button (a button can't hold another). */
export function ItemArt({ item, size = "md", initials = "?", icon = null, theme = "light", still = false }: { item: ShopItem; size?: ArtSize; initials?: string; icon?: string | null; theme?: "light" | "dark"; still?: boolean }) {
  const z = S[size];
  const me = useContext(ArtWearerContext);
  const first = me.name.split(" ")[0] || "You";
  // Pieces drawn on you use your initials when the caller didn't pass them.
  const ini = initials !== "?" ? initials : me.name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
  if (still && (item.kind === "effect" || item.kind === "sound")) {
    const px = size === "lg" ? 150 : size === "md" ? 96 : 40;
    return item.kind === "effect" ? <EffectStill id={item.id} px={px} /> : <SoundStill id={item.id} px={px} />;
  }
  switch (item.kind) {
    case "avatar": {
      // The piece on a plain avatar, so you see exactly what you'd wear.
      const part = item.part ?? "head";
      return <span className={cn("block overflow-hidden rounded-[22%]", z.avatar)}><AvatarArt config={withPiece(me.avatar, part, item.id)} bust={bustFor(part)} className="size-full" /></span>;
    }
    case "icon":
      return <span className={cn("block", z.icon)}><IconTile id={item.id} /></span>;
    case "frame":
      return <RewardAvatar initials={ini} icon={icon} frame={item.id} avatar={me.avatar} className={size === "lg" ? "size-32" : size === "md" ? "size-[84px]" : z.avatar} />;
    case "flame":
      return (
        <span className="relative inline-flex items-end" style={flameVars(item.id)}>
          <Flame className={z.flame} />
          {size !== "sm" && <span className={cn("art-flame-n absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-2 font-semibold tabular-nums", size === "lg" ? "text-[15px]" : "text-[12px]")}>{Math.max(me.streak, 7)}</span>}
        </span>
      );
    case "glow":
      return <GlowPreview id={item.id} />;
    case "effect":
      return <TryEffect id={item.id} size={size} />;
    case "sound":
      return (
        <span className="relative inline-grid place-items-center">
          <SoundStill id={item.id} px={size === "lg" ? 150 : size === "md" ? 96 : 40} />
          <button type="button" onClick={(e) => { e.stopPropagation(); playRewardSound(item.id); }} aria-label={`Play ${item.name}`} className={cn("absolute -bottom-1 -right-1 z-[2] grid place-items-center rounded-full bg-[var(--rar)] text-white shadow-md transition-transform active:scale-90", size === "lg" ? "size-12" : "size-8")}>
            <Play className="size-1/2" weight="bold" />
          </button>
        </span>
      );
    case "title":
      return (
        <span className="art-namecard flex max-w-[92%] flex-col items-center gap-1 text-center">
          {size !== "sm" && <span className={cn("max-w-full truncate font-semibold tracking-[-0.02em] text-foreground", size === "lg" ? "text-[26px]" : "text-[16px]")}>{first}</span>}
          <span className={cn("art-title-chip max-w-full truncate rounded-full px-2.5 py-0.5 font-semibold", z.text)}>{item.name}</span>
        </span>
      );
    case "theme":
      return <span className="absolute inset-0 block rounded-[inherit] bg-cover bg-center" style={{ backgroundImage: `url(${sceneAsset(item.id.replace("scene-", ""), theme)})` }} />;
    case "banner":
      return (
        <span className="absolute inset-0 block overflow-hidden rounded-[inherit]" style={{ background: BANNERS[item.id] }}>
          {/* A little profile on it, so you see it the way friends will. */}
          <span className={cn("absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t px-3 pb-2.5 pt-6", DARK_BANNERS.has(item.id) ? "from-black/30 to-transparent" : "from-white/45 to-transparent")}>
            <span className={cn("block shrink-0 overflow-hidden rounded-full shadow-[0_0_0_2px_rgba(255,255,255,.9),0_4px_10px_-4px_rgba(0,0,0,.4)]", size === "lg" ? "size-14" : size === "md" ? "size-9" : "size-6")}>
              {me.avatar ? <AvatarArt config={me.avatar} round className="size-full" /> : <span className="grid size-full place-items-center bg-white/80 text-[11px] font-bold text-black/70">{ini}</span>}
            </span>
            {size !== "sm" && <span className={cn("min-w-0 truncate font-semibold", z.text, DARK_BANNERS.has(item.id) ? "text-white" : "text-black/80")}>{first}</span>}
          </span>
        </span>
      );
    case "namestyle":
      return <span className={cn("font-bold tracking-tight", size === "lg" ? "text-[34px]" : size === "md" ? "text-[20px]" : "text-[13px]")} style={nameStyle(item.id)}>{size === "sm" ? "Aa" : first}</span>;
    case "pet":
      return <Pet id={item.id} stage="grown" mood="happy" className={size === "lg" ? "size-40" : size === "md" ? "size-24" : "size-10"} />;
    case "boost":
    case "mystery":
    case "freeze":
    case "perk":
      return USEFUL_ART[item.id] ? <Fluent name={USEFUL_ART[item.id]} className={cn("drop-shadow-[0_6px_10px_rgba(0,0,0,0.18)]", z.icon)} /> : <Crystal className={z.icon} />;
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
