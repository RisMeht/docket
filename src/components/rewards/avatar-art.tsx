"use client";

import { useId, useMemo } from "react";
import { createAvatar } from "@dicebear/core";
import * as adventurer from "@dicebear/adventurer";
import { artId, DEFAULT_AVATAR, type AvatarConfig } from "@/lib/rewards/avatar";
import { ACC_EARRINGS, ACC_FEATURE, ACC_GLASSES, ACC_PIN, adventurerOptions } from "@/lib/rewards/avatar-map";
import { cn } from "@/lib/utils";

/*
 * The Docket avatar. The head (hair, eyes, eyebrows, mouth, glasses,
 * earrings, freckles, blush, moustache) is Adventurer by Lisa Wischofsky,
 * CC BY 4.0, via DiceBear. Docket adds its own layers in Adventurer's 762 x
 * 762 box: the background behind, hats and a few extras on top (drawn on
 * Docket's old 200 grid and placed with one transform, OVER), and a 3D pin
 * in the corner. Adventurer's head spans about x 149-638, y 169-605, and
 * faces slightly left (eyes around x 157-478, y 341-474).
 */

/* The head is drawn at 700 (not 762) and moved so the face sits in the
   middle: Adventurer's head (x 149-638, y 169-605 in its box) is off-centre.
   OVER maps Docket's 200 grid onto that placed head. */
const HEAD = { x: 19.5, y: 44, size: 700 };
const OVER = "translate(-118.4 -5.6) scale(4.779 4.227)";



/* ---------------------------------------------------------- background */

function Background({ id, uid }: { id: string; uid: string }) {
  const g = `${uid}bg`;
  const solid: Record<string, [string, string]> = { sky: ["#cfe2ff", "#b7d2fb"], mint: ["#cdf1e2", "#b2e6d0"], peach: ["#ffe0cf", "#ffcdb4"], lilac: ["#e6ddff", "#d4c7fb"] };
  if (solid[id]) {
    const [a, b] = solid[id];
    return <><rect width="200" height="200" fill={a} /><circle cx="100" cy="96" r="70" fill={b} /></>;
  }
  switch (id) {
    case "bg-sunset":
      return (<><defs><linearGradient id={g} x2="0" y2="1"><stop stopColor="#ffb78a" /><stop offset=".55" stopColor="#ff8fa3" /><stop offset="1" stopColor="#9b7bff" /></linearGradient></defs><rect width="200" height="200" fill={`url(#${g})`} /><circle cx="100" cy="150" r="46" fill="#ffd98f" /><path d="M0 162 C40 150 70 168 100 160 C134 150 164 166 200 156 V200 H0Z" fill="#7d5fd6" opacity=".55" /></>);
    case "bg-galaxy":
      return (<><rect width="200" height="200" fill="#1c1650" /><circle cx="60" cy="40" r="90" fill="#3b2c8a" opacity=".6" /><circle cx="160" cy="40" r="18" fill="#f2e9ff" /><circle cx="166" cy="36" r="16" fill="#3b2c8a" opacity=".55" />{[[22, 28, 1.6], [48, 66, 1.1], [150, 90, 1.4], [178, 120, 1], [24, 120, 1.3], [132, 20, 1], [92, 18, 1.2], [186, 70, 1.6], [12, 170, 1.2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" />)}<path d="M40 40 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#ffe58a" /></>);
    case "bg-notebook":
      return (<><rect width="200" height="200" fill="#fffdf4" />{Array.from({ length: 11 }, (_, i) => <rect key={i} x="0" y={18 + i * 17} width="200" height="1.6" fill="#a9cdf7" />)}<rect x="30" width="2.4" height="200" fill="#f39a9a" />{[40, 100, 160].map((y) => <circle key={y} cx="14" cy={y} r="5" fill="#ece6d6" />)}</>);
    case "bg-confetti":
      return (<><rect width="200" height="200" fill="#fff2cf" />{[[20, 24, "#ef4444", 20], [56, 40, "#5b7cf0", -30], [160, 26, "#22c55e", 40], [176, 70, "#ec4899", -10], [26, 112, "#f59e0b", 60], [172, 128, "#8b5cf6", 25], [40, 170, "#0ea5e9", -45], [158, 176, "#ef4444", 10], [118, 18, "#f59e0b", -20], [90, 186, "#22c55e", 35]].map(([x, y, c, r], i) => <rect key={i} x={x as number} y={y as number} width="11" height="5" rx="2.5" fill={c as string} transform={`rotate(${r} ${x} ${y})`} />)}</>);
    case "bg-aurora":
      return (<><rect width="200" height="200" fill="#0f1b3d" /><path d="M-10 70 C40 30 80 90 120 50 C150 20 180 50 210 30 L210 90 C170 110 140 80 110 110 C70 140 40 100 -10 130 Z" fill="#34d399" opacity=".55" /><path d="M-10 100 C50 70 90 120 140 90 C170 72 190 90 210 80 L210 120 C160 140 120 120 80 140 C40 160 20 130 -10 150 Z" fill="#a78bfa" opacity=".45" /><path d="M0 176 L40 150 L70 168 L110 140 L150 166 L200 146 V200 H0 Z" fill="#0a1229" /></>);
    case "bg-graph":
      return (<><rect width="200" height="200" fill="#f3f6ff" />{Array.from({ length: 21 }, (_, i) => <g key={i}><rect x={i * 10} width="1" height="200" fill="#d3ddf6" /><rect y={i * 10} width="200" height="1" fill="#d3ddf6" /></g>)}<path d="M8 176 C40 160 60 90 100 98 S150 40 192 24" fill="none" stroke="#6366f1" strokeWidth="4" strokeLinecap="round" /></>);
    case "bg-stage":
      return (<><rect width="200" height="200" fill="#2a0b18" /><path d="M100 0 L40 200 H160 Z" fill="#ffe7a3" opacity=".22" /><path d="M0 0 H52 C46 60 34 130 0 200 Z M200 0 H148 C154 60 166 130 200 200 Z" fill="#b4183a" /><path d="M0 0 H52 C46 60 34 130 0 200 Z" fill="#000" opacity=".12" /><ellipse cx="100" cy="196" rx="90" ry="18" fill="#ffe7a3" opacity=".3" /></>);
    case "bg-library":
      return (<><rect width="200" height="200" fill="#f1e4cf" />{[30, 90, 150].map((y) => <g key={y}><rect y={y + 44} width="200" height="8" fill="#9a6b43" />{Array.from({ length: 14 }, (_, k) => <rect key={k} x={6 + k * 14} y={y + (k % 3) * 4} width="11" height={44 - (k % 3) * 4} rx="1.5" fill={["#c2410c", "#1d4ed8", "#15803d", "#a16207", "#7c3aed", "#be123c"][k % 6]} opacity=".85" />)}</g>)}</>);
    case "bg-beach":
      return (<><rect width="200" height="200" fill="#bfe6ff" /><circle cx="160" cy="40" r="20" fill="#ffd86b" /><path d="M0 120 C50 112 150 128 200 116 V150 H0Z" fill="#38bdf8" /><path d="M0 140 C60 134 140 150 200 138 V200 H0Z" fill="#f6dba4" /><path d="M0 128 C30 124 50 132 80 126" stroke="#fff" strokeWidth="3" fill="none" opacity=".8" /></>);
    case "bg-city":
      return (<><rect width="200" height="200" fill="#ffb9a0" /><circle cx="150" cy="60" r="24" fill="#ffe3a3" />{[[0, 110, 30], [26, 80, 26], [50, 120, 24], [72, 60, 30], [100, 100, 22], [120, 70, 28], [146, 110, 24], [168, 86, 32]].map(([x, top, w], i) => <g key={i}><rect x={x} y={top} width={w} height={200 - top} fill={i % 2 ? "#5b3a6b" : "#6d4a7d"} />{Array.from({ length: 5 }, (_, k) => <rect key={k} x={x + 6} y={top + 10 + k * 16} width="5" height="6" fill="#ffd98f" opacity=".7" />)}</g>)}</>);
    case "bg-snow":
      return (<><rect width="200" height="200" fill="#d8e7ff" />{[[20, 30], [64, 18], [130, 40], [176, 22], [40, 80], [168, 90], [16, 140], [186, 150], [100, 14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 3 : 4} fill="#fff" />)}<path d="M0 170 C50 154 120 180 200 160 V200 H0Z" fill="#fff" /></>);
    default:
      return <rect width="200" height="200" fill="#cfe2ff" />;
  }
}

/* ---------------------------------------------------------------- hats */

function Hat({ id, flat, c }: { id: string; flat?: boolean; c?: string }) {
  const f = (color: string) => (flat ? c! : color);
  switch (id) {
    case "hat-beanie": return <><path d="M57 72 C57 38 76 22 100 22 C124 22 143 38 143 72 Z" fill={f("#e5484d")} />{!flat && [76, 90, 104, 118, 132].map((x) => <path key={x} d={`M${x} 28 V66`} stroke="#c93a3f" strokeWidth="3" opacity=".6" />)}<rect x="54" y="60" width="92" height="16" rx="8" fill={f("#c93a3f")} /><circle cx="100" cy="18" r="11" fill={f("#fde68a")} /></>;
    case "hat-cap": return <><path d="M58 68 C58 38 77 24 100 24 C123 24 142 38 142 68 Z" fill={f("#2f6fe4")} /><path d="M96 64 C118 56 152 56 176 68 C160 78 126 78 96 72 Z" fill={f("#2259c4")} /><circle cx="100" cy="24" r="3.5" fill={f("#1d4ba8")} />{!flat && <path d="M78 34 C86 29 96 27 104 27" stroke="#5b8cf0" strokeWidth="4" fill="none" strokeLinecap="round" />}</>;
    case "hat-bucket": return <><path d="M66 64 L72 32 C84 22 116 22 128 32 L134 64 Z" fill={f("#84cc16")} /><ellipse cx="100" cy="66" rx="52" ry="11" fill={f("#65a30d")} />{!flat && <path d="M70 52 H130" stroke="#4d7c0f" strokeWidth="3" />}</>;
    case "hat-crown": return <><path d="M64 58 L70 26 L86 44 L100 18 L114 44 L130 26 L136 58 Z" fill={f("#f8c537")} stroke={flat ? undefined : "#d99a0b"} strokeWidth="2" strokeLinejoin="round" /><rect x="62" y="54" width="76" height="12" rx="4" fill={f("#eaa50f")} />{!flat && <><circle cx="100" cy="60" r="4" fill="#ef4444" /><circle cx="80" cy="60" r="3" fill="#3b82f6" /><circle cx="120" cy="60" r="3" fill="#22c55e" /><circle cx="100" cy="18" r="3.5" fill="#fff6d0" /></>}</>;
    case "hat-wizard": return <><path d="M60 62 C82 52 94 30 118 4 C120 30 124 48 142 62 Z" fill={f("#4c1d95")} /><ellipse cx="100" cy="62" rx="58" ry="11" fill={f("#5b21b6")} />{!flat && [[110, 26], [122, 44], [96, 46]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 4} l1.4 3 3.2.4 -2.3 2.2.6 3.2 -2.9 -1.5 -2.9 1.5.6 -3.2 -2.3 -2.2 3.2 -.4z`} fill="#fde047" />)}</>;
    case "hat-beret": return <><path d="M54 58 C52 36 82 22 112 26 C140 30 152 44 146 56 C128 64 84 66 54 58 Z" fill={f("#be123c")} /><circle cx="104" cy="22" r="4" fill={f("#9f1239")} /></>;
    case "hat-headphones": return <><path d="M56 98 C50 46 74 22 100 22 C126 22 150 46 144 98" fill="none" stroke={f("#2a2f3a")} strokeWidth="9" strokeLinecap="round" /><rect x="46" y="82" width="18" height="30" rx="8" fill={f("#ec4899")} /><rect x="136" y="82" width="18" height="30" rx="8" fill={f("#ec4899")} />{!flat && <><rect x="52" y="88" width="6" height="18" rx="3" fill="#be185d" /><rect x="142" y="88" width="6" height="18" rx="3" fill="#be185d" /></>}</>;
    case "hat-flowers": return <>{!flat && <path d="M58 64 C70 44 130 44 142 64" stroke="#4d9b4d" strokeWidth="4" fill="none" />}{[[60, 62, "#f472b6"], [72, 50, "#fde047"], [86, 43, "#a78bfa"], [100, 40, "#fb7185"], [114, 43, "#60a5fa"], [128, 50, "#fde047"], [140, 62, "#f472b6"]].map(([x, y, col], i) => <g key={i}>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={(x as number) + Math.cos((a * Math.PI) / 180) * 5} cy={(y as number) + Math.sin((a * Math.PI) / 180) * 5} r="4.4" fill={f(col as string)} />)}<circle cx={x as number} cy={y as number} r="3" fill={f("#fff7d6")} /></g>)}</>;
    case "hat-gradcap": return <><path d="M66 50 V68 C84 76 116 76 134 68 V50 Z" fill={f("#1f2733")} /><path d="M100 18 L162 40 L100 62 L38 40 Z" fill={f("#111827")} />{!flat && <><path d="M154 43 V72" stroke="#f5b301" strokeWidth="3" /><circle cx="154" cy="76" r="5" fill="#f5b301" /><circle cx="100" cy="40" r="3" fill="#f5b301" /></>}</>;
    case "hat-santa": return <><path d="M58 70 C60 40 80 22 104 24 C128 26 146 44 166 74 L154 76 C148 62 140 52 132 48 L140 66 Z" fill={f("#dc2626")} /><rect x="54" y="60" width="92" height="16" rx="8" fill={f("#f8fafc")} /><circle cx="164" cy="78" r="9" fill={f("#f8fafc")} /></>;
    case "hat-catears": return <>{[[66, 1], [134, -1]].map(([x, dir]) => <g key={x}><path d={`M${x - 16 * dir} 64 L${x - 6 * dir} 22 L${x + 18 * dir} 52 Z`} fill={f("#2b2233")} />{!flat && <path d={`M${x - 8 * dir} 56 L${x - 4 * dir} 34 L${x + 10 * dir} 50 Z`} fill="#f9a8d4" />}</g>)}{!flat && <path d="M60 64 C70 44 130 44 140 64" stroke="#2b2233" strokeWidth="5" fill="none" strokeLinecap="round" />}</>;
    case "hat-bandana": return <><path d="M58 70 C58 40 78 28 100 28 C122 28 142 40 142 70 C120 62 80 62 58 70 Z" fill={f("#dc2626")} />{!flat && [[78, 44], [100, 38], [122, 44], [90, 56], [112, 56]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" fill="#fff" />)}<path d="M138 64 L158 58 L152 74 Z M140 66 L160 76 L146 80 Z" fill={f("#b91c1c")} /></>;
    case "hat-halo": return <ellipse cx="100" cy="18" rx="32" ry="8" fill="none" stroke={f("#fcd34d")} strokeWidth="6" />;
    default: return null;
  }
}

/* -------------------------------------------------------------- extras */

function Extra({ id }: { id: string }) {
  switch (id) {
    case "acc-star": return <path d="M130 50 l3.6 7.3 8 1.2 -5.8 5.6 1.4 8 -7.2 -3.8 -7.2 3.8 1.4 -8 -5.8 -5.6 8 -1.2z" fill="#fde047" stroke="#eab308" strokeWidth="1.5" strokeLinejoin="round" />;
    case "acc-goggles": return <><path d="M58 64 H142" stroke="#334155" strokeWidth="6" /><rect x="70" y="54" width="26" height="18" rx="8" fill="#99f6e4" stroke="#334155" strokeWidth="3" /><rect x="104" y="54" width="26" height="18" rx="8" fill="#99f6e4" stroke="#334155" strokeWidth="3" /><path d="M76 59 H82 M110 59 H116" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /></>;
    case "acc-pencil": return <g transform="rotate(-38 142 70)"><rect x="137" y="44" width="10" height="44" rx="2" fill="#fbbf24" /><path d="M137 88 L142 98 L147 88 Z" fill="#fde7c7" /><path d="M140.5 95 L142 98 L143.5 95 Z" fill="#2b2233" /><rect x="137" y="40" width="10" height="6" fill="#f472b6" /><rect x="137" y="46" width="10" height="3" fill="#cbd5e1" /></g>;
    case "acc-paint": return <><path d="M66 112 C72 106 84 108 84 114 C84 120 72 120 68 118 Z" fill="#3b82f6" opacity=".85" /><circle cx="92" cy="122" r="3" fill="#ef4444" /></>;
    case "acc-bandaid": return <g transform="rotate(-24 72 106)"><rect x="60" y="101" width="24" height="10" rx="5" fill="#f6c9a0" /><rect x="68" y="101" width="8" height="10" fill="#eab48a" /></g>;
    default: return null;
  }
}
/** Every piece is framed the same way now (Adventurer is a head). Kept so
 * callers don't change. */
export const bustFor = (...piece: [part: string, id: string]) => piece.length > 0;

/** The Adventurer head as an image, cached by its options. */
const cache = new Map<string, string>();
function headUri(a: AvatarConfig): string {
  const key = JSON.stringify([a.skin, a.hairColor, a.hair, a.face, a.acc, a.eyes, a.brows, a.mouth]);
  const hit = cache.get(key);
  if (hit) return hit;
  const uri = createAvatar(adventurer, adventurerOptions(a) as Parameters<typeof createAvatar>[1]).toDataUri();
  if (cache.size > 400) cache.delete(cache.keys().next().value!);
  cache.set(key, uri);
  return uri;
}

/** A whole avatar. `bust` frames it a little tighter (thumbnails); `round`
 * crops to a circle (profile pictures). */
export function AvatarArt({ config, className, round = false, bust = false }: { config?: Partial<AvatarConfig> | null; className?: string; round?: boolean; bust?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const a = useMemo(() => ({ ...DEFAULT_AVATAR, ...(config ?? {}) }), [config]);
  const href = useMemo(() => headUri(a), [a]);
  const hat = a.hat ? artId(a.hat) : null;
  const native = !!a.acc && (!!ACC_GLASSES[a.acc] || !!ACC_FEATURE[a.acc] || !!ACC_EARRINGS[a.acc]);
  const pin = a.acc ? ACC_PIN[a.acc] : undefined;
  const acc = a.acc && !native && !pin ? artId(a.acc) : null;
  const box = bust ? "50 20 662 662" : "0 0 762 762";
  return (
    <svg viewBox={box} className={cn("block", className)} role="img" aria-label="Avatar">
      <defs>
        {round && <clipPath id={`${uid}round`}><circle cx="381" cy={bust ? 351 : 381} r={bust ? 331 : 381} /></clipPath>}
        {/* Adventurer draws a thick black outline; Docket's pieces get the same one. */}
        <filter id={`${uid}ink`} x="-10%" y="-10%" width="120%" height="120%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="grow" />
          <feFlood floodColor="#000" />
          <feComposite in2="grow" operator="in" result="line" />
          <feMerge><feMergeNode in="line" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <g clipPath={round ? `url(#${uid}round)` : undefined}>
        <g transform="scale(3.81)"><Background id={artId(a.bg)} uid={uid} /></g>
        <image href={href} x={HEAD.x} y={HEAD.y} width={HEAD.size} height={HEAD.size} />
        <g transform={OVER} filter={`url(#${uid}ink)`}>
          {acc && <Extra id={acc} />}
          {hat && <Hat id={hat} />}
        </g>
        {pin && <image href={`/shop-art/${pin}.png`} x="540" y="520" width="170" height="170" />}
      </g>
    </svg>
  );
}
