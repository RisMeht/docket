"use client";

import { useId } from "react";
import { artId, DEFAULT_AVATAR, type AvatarConfig } from "@/lib/rewards/avatar";
import { cn } from "@/lib/utils";

/*
 * The Docket avatar: one character drawn on a 200 x 200 grid so every piece
 * fits the same head. Light comes from the top left; every shape has a
 * shadow tone and a highlight tone made from its own color, and hair and hats
 * cast a soft shadow onto the face (the same shape, offset, clipped to the
 * face). Layers, back to front: background, back hair, hood, body and
 * outfit, neck, ears, head, face, front hair, extras, hat.
 *
 * Fixed points: head centre (100, 84), skull top y 32, hairline y 60-70,
 * eyes (86, 92) and (114, 92), mouth y 110, chin y 128, ears (61, 94) and
 * (139, 94), neckline y 142, shoulders 34-166.
 */

const mix = (hex: string, amt: number) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};
const INK = "#2b2233";

const FACE = "M62 86 C62 56 80 40 100 40 C120 40 138 56 138 86 C138 110 124 127 100 129 C76 127 62 110 62 86 Z";
const BODY = "M32 200 C32 170 54 150 86 143 L114 143 C146 150 168 170 168 200 Z";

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

/* ---------------------------------------------------------------- hair */

/** Hair behind the head and shoulders. */
function HairBack({ id, c }: { id: string; c: string }) {
  const d = mix(c, -0.18);
  switch (id) {
    case "long": return <path d="M56 86 C52 46 74 28 100 28 C126 28 148 46 144 86 L152 168 C140 178 124 174 118 162 L82 162 C76 174 60 178 48 168 Z" fill={d} />;
    case "bob": return <path d="M56 88 C52 46 74 28 100 28 C126 28 148 46 144 88 L148 124 C140 134 128 132 122 124 L78 124 C72 132 60 134 52 124 Z" fill={d} />;
    case "bun": return <><circle cx="100" cy="27" r="19" fill={c} /><path d="M86 24 C92 16 104 14 112 20" stroke={mix(c, 0.18)} strokeWidth="3" fill="none" strokeLinecap="round" /></>;
    case "ponytail": return <path d="M132 52 C166 58 174 112 154 146 C150 120 146 96 132 78 Z" fill={d} />;
    case "hair-afro": return <><circle cx="100" cy="74" r="54" fill={d} />{Array.from({ length: 16 }, (_, k) => { const t = (k / 16) * Math.PI * 2; return <circle key={k} cx={100 + Math.cos(t) * 52} cy={74 + Math.sin(t) * 52} r="11" fill={d} />; })}</>;
    case "hair-locs": return <>{[62, 70, 130, 138].map((x, i) => <path key={x} d={`M${x} 80 C${x + (i < 2 ? -4 : 4)} 110 ${x + (i < 2 ? -2 : 2)} 140 ${x} 160`} stroke={d} strokeWidth="9" strokeLinecap="round" fill="none" />)}</>;
    case "hair-braids": return <>{[66, 134].map((x) => <g key={x}>{[110, 124, 138, 152].map((y) => <ellipse key={y} cx={x} cy={y} rx="8" ry="9" fill={d} />)}<rect x={x - 5} y="160" width="10" height="5" rx="2" fill="#f472b6" /><path d={`M${x - 5} 166 L${x} 178 L${x + 5} 166 Z`} fill={d} /></g>)}</>;
    case "hair-wavy": return <path d="M56 86 C52 46 74 28 100 28 C126 28 148 46 144 86 C152 104 140 116 150 134 C144 150 132 144 126 156 L74 156 C68 144 56 150 50 134 C60 116 48 104 56 86 Z" fill={d} />;
    case "hair-spacebuns": return <>{[66, 134].map((x) => <g key={x}><circle cx={x} cy="34" r="18" fill={c} /><path d={`M${x - 9} 28 C${x - 4} 22 ${x + 4} 22 ${x + 8} 26`} stroke={mix(c, 0.18)} strokeWidth="3" fill="none" strokeLinecap="round" /></g>)}</>;
    case "hair-curly": return <>{[[60, 104], [140, 104], [58, 120], [142, 120]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="11" fill={d} />)}</>;
    default: return null;
  }
}

/** Hair over the forehead. `flat` draws only the silhouette in one color
 * (for the shadow it casts on the face). */
function HairFront({ id, c, flat }: { id: string; c: string; flat?: boolean }) {
  const hi = flat ? c : mix(c, 0.2);
  const shine = (d: string) => (flat ? null : <path d={d} stroke={hi} strokeWidth="4" fill="none" strokeLinecap="round" opacity=".8" />);
  switch (id) {
    case "buzz": return <><path d="M61 80 C61 52 78 36 100 36 C122 36 139 52 139 80 C132 64 118 57 100 57 C82 57 68 64 61 80 Z" fill={c} />{shine("M80 46 C88 42 96 41 104 41")}</>;
    case "short": return <><path d="M58 88 C54 52 74 30 101 30 C128 30 147 52 142 88 C140 77 136 69 131 63 C118 71 99 71 82 62 C74 67 64 76 58 88 Z" fill={c} />{shine("M84 40 C94 35 108 35 118 39")}</>;
    case "long": return <><path d="M58 94 C54 54 74 30 100 30 C126 30 146 54 142 94 C138 74 128 60 112 55 C108 61 104 65 100 67 C96 65 92 61 88 55 C72 60 62 74 58 94 Z" fill={c} />{shine("M80 42 C88 37 96 35 104 35")}</>;
    case "bob": return <><path d="M58 92 C56 52 76 30 100 30 C124 30 144 52 142 92 C141 82 140 76 138 70 L62 70 C60 76 59 82 58 92 Z" fill={c} />{shine("M80 42 C90 36 110 36 120 42")}</>;
    case "bun":
    case "ponytail": return <><path d="M60 84 C58 52 78 34 100 34 C122 34 142 52 140 84 C132 64 118 56 100 56 C82 56 68 64 60 84 Z" fill={c} />{shine("M82 44 C90 40 100 39 110 41")}</>;
    case "hair-curly": return <>{[[62, 80], [64, 64], [74, 50], [88, 40], [104, 36], [120, 40], [132, 50], [138, 64], [140, 80], [80, 58], [96, 50], [112, 50], [126, 58]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="13" fill={c} />)}{!flat && [[86, 40], [104, 34], [120, 38]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill={hi} opacity=".7" />)}</>;
    case "hair-afro": return <>{[[64, 84], [68, 70], [78, 60], [90, 54], [100, 53], [110, 54], [122, 60], [132, 70], [136, 84], [62, 52], [84, 40], [100, 36], [116, 40], [138, 52], [76, 44], [124, 44]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="12" fill={c} />)}{!flat && [[86, 38], [102, 34], [118, 38]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.5" fill={hi} opacity=".6" />)}</>;
    case "hair-locs": return <><path d="M58 90 C54 52 74 30 100 30 C126 30 146 52 142 90 C134 68 120 60 100 60 C80 60 66 68 58 90 Z" fill={c} />{[[74, 62], [88, 58], [102, 58], [116, 60], [128, 66]].map(([x, y], i) => <path key={i} d={`M${x} ${y} C${x - 2} ${y + 8} ${x - 1} ${y + 14} ${x + 1} ${y + 18}`} stroke={c} strokeWidth="7" strokeLinecap="round" fill="none" />)}{shine("M80 42 C88 38 96 36 104 36")}</>;
    case "hair-undercut": return <><path d="M62 82 C62 58 78 46 100 46 C122 46 138 58 138 82 C132 70 118 64 100 64 C82 64 68 70 62 82 Z" fill={c} opacity={flat ? 1 : 0.4} /><path d="M66 66 C62 42 82 24 108 26 C130 28 144 42 140 62 C126 54 112 58 96 62 C86 64 74 66 66 66 Z" fill={c} />{shine("M90 32 C102 29 116 30 126 36")}</>;
    case "hair-braids": return <><path d="M58 90 C54 52 74 30 100 30 C126 30 146 52 142 90 C138 70 126 58 100 58 C74 58 62 70 58 90 Z" fill={c} /><path d="M100 31 V58" stroke={mix(c, -0.25)} strokeWidth="2" />{shine("M78 44 C84 40 90 38 96 37")}</>;
    case "hair-mohawk": return <><path d="M62 80 C62 54 78 40 100 40 C122 40 138 54 138 80 C132 66 118 60 100 60 C82 60 68 66 62 80 Z" fill={c} opacity={flat ? 1 : 0.45} /><path d="M90 60 C86 38 90 16 100 6 C110 16 114 38 110 60 Z" fill={c} />{shine("M98 14 C96 24 95 34 96 46")}</>;
    case "hair-spacebuns": return <><path d="M58 88 C56 52 76 32 100 32 C124 32 144 52 142 88 C138 70 124 58 100 60 C76 58 62 70 58 88 Z" fill={c} /><path d="M100 33 V58" stroke={mix(c, -0.25)} strokeWidth="2" /></>;
    case "hair-wavy": return <><path d="M58 94 C54 54 74 30 100 30 C126 30 146 54 142 94 C140 82 136 74 128 68 C118 72 104 66 96 58 C88 66 72 72 58 94 Z" fill={c} />{shine("M82 42 C92 36 108 36 118 42")}</>;
    case "hair-pixie": return <><path d="M58 88 C56 52 76 30 104 31 C130 32 146 52 142 82 C134 74 124 70 114 70 C100 72 86 80 72 76 C66 80 61 84 58 88 Z" fill={c} />{shine("M88 40 C98 36 110 36 120 40")}</>;
    case "hair-sidepart": return <><path d="M58 86 C55 52 76 30 102 30 C128 30 146 52 142 84 C138 70 130 60 120 56 C104 66 82 70 66 68 C62 74 60 80 58 86 Z" fill={c} /><path d="M120 34 C118 44 118 50 120 56" stroke={mix(c, -0.25)} strokeWidth="2" fill="none" />{shine("M80 42 C90 37 102 36 112 38")}</>;
    default: return null;
  }
}

/* -------------------------------------------------------------- outfit */

/** Anything an outfit draws behind the neck (a hood, a collar back). */
function OutfitBack({ id, color }: { id: string; color: string }) {
  if (id === "hoodie") return <path d="M66 152 C66 128 82 118 100 118 C118 118 134 128 134 152 Z" fill={mix(color, -0.22)} />;
  if (id === "outfit-labcoat" || id === "outfit-denim" || id === "outfit-varsity") return <path d="M80 146 L86 130 L114 130 L120 146 Z" fill={id === "outfit-labcoat" ? "#e6ebf2" : id === "outfit-denim" ? "#2f5c99" : mix(color, -0.2)} />;
  return null;
}

function Outfit({ id, color, skin }: { id: string; color: string; skin: string }) {
  const dk = mix(color, -0.16);
  const lt = mix(color, 0.16);
  const base = (fill: string) => <><path d={BODY} fill={fill} /><path d="M32 200 C32 182 38 170 48 161 C44 174 44 188 46 200 Z" fill="#000" opacity=".08" /></>;
  const crew = <path d="M86 143 C90 152 110 152 114 143" fill="none" stroke={dk} strokeWidth="5" strokeLinecap="round" />;
  switch (id) {
    case "tee": return <>{base(color)}{crew}<path d="M52 172 C54 180 54 190 52 200" stroke={dk} strokeWidth="2" fill="none" opacity=".6" /><path d="M148 172 C146 180 146 190 148 200" stroke={dk} strokeWidth="2" fill="none" opacity=".6" /></>;
    case "hoodie": return <>{base(color)}<path d="M80 143 C86 156 114 156 120 143" fill={dk} /><path d="M94 152 L92 176 M106 152 L108 176" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><circle cx="92" cy="178" r="2.5" fill="#fff" /><circle cx="108" cy="178" r="2.5" fill="#fff" /><path d="M70 186 H130 L126 200 H74 Z" fill={dk} /></>;
    case "outfit-sweater": return <>{base(color)}{[164, 178, 192].map((y) => <path key={y} d={`M40 ${y} H160`} stroke={lt} strokeWidth="4" strokeDasharray="6 5" />)}<path d="M84 143 C88 154 112 154 116 143" fill="none" stroke={dk} strokeWidth="7" strokeLinecap="round" /></>;
    case "outfit-overalls": return <>{base(color)}{crew}<path d="M66 200 V170 C82 176 118 176 134 170 V200 Z" fill="#3e6fb4" /><path d="M72 172 L66 148 M128 172 L134 148" stroke="#3e6fb4" strokeWidth="8" strokeLinecap="round" /><circle cx="73" cy="174" r="3" fill="#f1cf7a" /><circle cx="127" cy="174" r="3" fill="#f1cf7a" /><rect x="88" y="180" width="24" height="14" rx="3" fill="#2f5c99" /></>;
    case "outfit-denim": return <>{base("#3e6fb4")}<path d="M84 143 L100 176 L116 143 Z" fill={color} /><path d="M84 143 L74 166 L92 162 Z M116 143 L126 166 L108 162 Z" fill="#2f5c99" /><path d="M100 176 V200" stroke="#2f5c99" strokeWidth="2" />{[184, 194].map((y) => <circle key={y} cx="104" cy={y} r="2" fill="#f1cf7a" />)}<path d="M58 176 H80 M120 176 H142" stroke="#6b95d1" strokeWidth="2" strokeDasharray="3 3" /></>;
    case "outfit-varsity": return <>{base(color)}<path d="M32 200 C32 178 40 162 58 154 L66 200 Z M168 200 C168 178 160 162 142 154 L134 200 Z" fill="#f4f1ea" /><path d="M86 143 L100 160 L114 143" fill="none" stroke="#f4f1ea" strokeWidth="5" strokeLinejoin="round" /><text x="100" y="192" textAnchor="middle" fontSize="24" fontWeight="900" fill="#f4f1ea" fontFamily="Georgia, serif">D</text></>;
    case "outfit-suit": return <>{base("#252d3b")}<path d="M86 143 L100 200 L114 143 Z" fill="#f8fafc" /><path d="M96 152 L104 152 L106 182 L100 190 L94 182 Z" fill={color} /><path d="M86 143 L76 170 L92 168 L100 200 M114 143 L124 170 L108 168 L100 200" fill="#1c2230" stroke="#1c2230" strokeWidth="1" /></>;
    case "outfit-astronaut": return <>{base("#eef2f7")}<path d="M74 146 C84 156 116 156 126 146" fill="none" stroke="#b7c2d1" strokeWidth="8" strokeLinecap="round" /><rect x="76" y="166" width="48" height="28" rx="6" fill="#cfd8e4" /><circle cx="88" cy="180" r="5" fill="#ef4444" /><circle cx="100" cy="180" r="5" fill="#3b82f6" /><circle cx="112" cy="180" r="5" fill="#22c55e" /><path d="M40 176 L56 172 M160 176 L144 172" stroke="#b7c2d1" strokeWidth="3" /></>;
    case "outfit-labcoat": return <>{base("#f5f7fb")}<path d="M88 143 L100 172 L112 143 Z" fill={color} /><path d="M86 143 L78 170 L100 200 M114 143 L122 170 L100 200" fill="none" stroke="#d5dce8" strokeWidth="3" /><rect x="120" y="172" width="22" height="16" rx="3" fill="#e2e8f0" /><path d="M126 164 V178 M133 162 V178" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" /><path d="M133 162 V166" stroke="#ef4444" strokeWidth="3" strokeLinecap="round" /></>;
    case "outfit-smock": return <>{base(color)}{crew}<path d="M62 200 V164 C80 156 120 156 138 164 V200 Z" fill="#f8f6f1" />{[[82, 176, "#ef4444"], [108, 170, "#3b82f6"], [96, 190, "#f59e0b"], [122, 188, "#22c55e"]].map(([x, y, c], i) => <ellipse key={i} cx={x as number} cy={y as number} rx="5" ry="4" fill={c as string} />)}</>;
    case "outfit-jersey": return <>{base(color)}<path d="M32 200 C32 178 40 162 58 154 L62 200 Z M168 200 C168 178 160 162 142 154 L138 200 Z" fill={dk} /><path d="M84 143 L100 158 L116 143" fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" /><text x="100" y="194" textAnchor="middle" fontSize="28" fontWeight="900" fill="#fff" fontFamily="system-ui">24</text></>;
    case "outfit-cardigan": return <>{base("#f6f3ec")}{crew}<path d="M32 200 C32 170 54 150 84 143 L96 200 Z M168 200 C168 170 146 150 116 143 L104 200 Z" fill={color} />{[164, 178, 192].map((y) => <circle key={y} cx="92" cy={y} r="2.6" fill={dk} />)}</>;
    case "outfit-mathtee": return <>{base(color)}{crew}<text x="100" y="190" textAnchor="middle" fontSize="34" fontWeight="700" fill="#fff" fontFamily="Georgia, serif">π</text></>;
    case "outfit-xmas": return <>{base("#c8242f")}{[168, 186].map((y) => <path key={y} d={`M38 ${y} l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6`} stroke="#fff" strokeWidth="3" fill="none" strokeLinejoin="round" />)}<path d="M84 143 C88 154 112 154 116 143" fill="none" stroke="#17703d" strokeWidth="7" strokeLinecap="round" /></>;
    case "outfit-puffer": return <>{base(color)}{[156, 172, 188].map((y) => <path key={y} d={`M36 ${y} C70 ${y + 5} 130 ${y + 5} 164 ${y}`} stroke={dk} strokeWidth="3" fill="none" />)}<path d="M80 136 C84 148 116 148 120 136 L122 146 C112 156 88 156 78 146 Z" fill={dk} /><path d="M100 150 V200" stroke={lt} strokeWidth="3" /></>;
    case "outfit-band": return <>{base("#1f2229")}<path d="M86 143 C90 152 110 152 114 143" fill="none" stroke="#3a3f4b" strokeWidth="5" strokeLinecap="round" /><path d="M78 164 L100 158 L122 164 L118 190 L100 196 L82 190 Z" fill={color} /><path d="M92 172 L100 182 L108 172" stroke="#1f2229" strokeWidth="4" fill="none" strokeLinejoin="round" /></>;
    default: void skin; return base(color);
  }
}

/* ---------------------------------------------------------------- face */

function Face({ id, skin }: { id: string; skin: string }) {
  const brow = mix(skin, -0.45);
  const blush = <><ellipse cx="78" cy="108" rx="8" ry="4.5" fill="#ff7d8a" opacity=".28" /><ellipse cx="122" cy="108" rx="8" ry="4.5" fill="#ff7d8a" opacity=".28" /></>;
  const brows = (lift = 0) => <path d={`M78 ${78 - lift} Q85 ${74 - lift} 92 ${77 - lift} M108 ${77 - lift} Q115 ${74 - lift} 122 ${78 - lift}`} stroke={brow} strokeWidth="3.2" fill="none" strokeLinecap="round" />;
  const eye = (x: number) => <g key={x}><ellipse cx={x} cy="92" rx="5" ry="6.2" fill={INK} /><circle cx={x + 1.8} cy="89.6" r="1.9" fill="#fff" /></g>;
  const eyes = <>{eye(86)}{eye(114)}</>;
  const closed = (x: number) => <path key={x} d={`M${x - 6} 93 Q${x} 87 ${x + 6} 93`} stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />;
  const nose = <path d="M98 100 Q100 103 102 100" stroke={mix(skin, -0.25)} strokeWidth="2.4" fill="none" strokeLinecap="round" />;
  switch (id) {
    case "grin": return <>{brows()}{eyes}{blush}{nose}<path d="M88 108 Q100 124 112 108 Z" fill={INK} /><path d="M91 109 Q100 113 109 109 L108 111 Q100 114 92 111 Z" fill="#fff" /><path d="M94 116 Q100 119 106 116" stroke="#ff8a8a" strokeWidth="3" fill="none" strokeLinecap="round" /></>;
    case "calm": return <>{brows(-1)}{closed(86)}{closed(114)}{blush}{nose}<path d="M93 111 Q100 115 107 111" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" /></>;
    case "wink": return <>{brows()}{eye(86)}{closed(114)}{blush}{nose}<path d="M90 109 Q100 118 110 109" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" /></>;
    case "surprised": return <>{brows(3)}<circle cx="86" cy="92" r="5.6" fill={INK} /><circle cx="114" cy="92" r="5.6" fill={INK} /><circle cx="88" cy="90" r="1.8" fill="#fff" /><circle cx="116" cy="90" r="1.8" fill="#fff" />{blush}{nose}<ellipse cx="100" cy="113" rx="4.5" ry="5.5" fill={INK} /></>;
    case "cool": return <>{brows()}<path d="M79 93 H93 M107 93 H121" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />{blush}{nose}<path d="M92 112 Q102 115 110 108" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" /></>;
    case "face-starry": return <>{brows(1)}{[86, 114].map((x) => <path key={x} d={`M${x} 84 l2.4 4.9 5.4.8 -3.9 3.8.9 5.4 -4.8 -2.6 -4.8 2.6.9 -5.4 -3.9 -3.8 5.4 -.8z`} fill="#f5b301" />)}{blush}{nose}<path d="M88 108 Q100 120 112 108" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" /></>;
    case "face-blush": return <>{brows()}{eyes}<ellipse cx="78" cy="108" rx="10" ry="5.5" fill="#ff6f8f" opacity=".5" /><ellipse cx="122" cy="108" rx="10" ry="5.5" fill="#ff6f8f" opacity=".5" />{nose}<path d="M94 111 Q100 115 106 111" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" /></>;
    default: return <>{brows()}{eyes}{blush}{nose}<path d="M90 108 Q100 118 110 108" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" /></>;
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
    case "acc-roundglasses": return <g fill="none" stroke="#2a2f3a" strokeWidth="3"><circle cx="86" cy="93" r="11" fill="#ffffff" fillOpacity=".18" /><circle cx="114" cy="93" r="11" fill="#ffffff" fillOpacity=".18" /><path d="M97 92 Q100 89 103 92 M75 91 L62 87 M125 91 L138 87" /></g>;
    case "acc-sunglasses": return <><path d="M73 86 H97 V96 C97 102 92 105 86 105 C79 105 73 101 73 95 Z M103 86 H127 V95 C127 101 121 105 114 105 C108 105 103 102 103 96 Z" fill="#14161c" /><path d="M97 89 H103 M73 88 L62 85 M127 88 L138 85" stroke="#14161c" strokeWidth="3" /><path d="M78 90 L84 90 M108 90 L114 90" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" strokeLinecap="round" /></>;
    case "acc-star": return <path d="M130 50 l3.6 7.3 8 1.2 -5.8 5.6 1.4 8 -7.2 -3.8 -7.2 3.8 1.4 -8 -5.8 -5.6 8 -1.2z" fill="#fde047" stroke="#eab308" strokeWidth="1.5" strokeLinejoin="round" />;
    case "acc-scarf": return <><path d="M72 138 C84 150 116 150 128 138 L132 152 C116 164 84 164 68 152 Z" fill="#f59e0b" /><path d="M110 154 L118 186 L104 186 L100 158 Z" fill="#d97706" />{[160, 170, 180].map((y) => <path key={y} d={`M${103 + (y - 160) * 0.2} ${y} H${115 + (y - 160) * 0.12}`} stroke="#fbbf24" strokeWidth="2" />)}</>;
    case "acc-goggles": return <><path d="M58 64 H142" stroke="#334155" strokeWidth="6" /><rect x="70" y="54" width="26" height="18" rx="8" fill="#99f6e4" stroke="#334155" strokeWidth="3" /><rect x="104" y="54" width="26" height="18" rx="8" fill="#99f6e4" stroke="#334155" strokeWidth="3" /><path d="M76 59 H82 M110 59 H116" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /></>;
    case "acc-pencil": return <g transform="rotate(-38 142 70)"><rect x="137" y="44" width="10" height="44" rx="2" fill="#fbbf24" /><path d="M137 88 L142 98 L147 88 Z" fill="#fde7c7" /><path d="M140.5 95 L142 98 L143.5 95 Z" fill="#2b2233" /><rect x="137" y="40" width="10" height="6" fill="#f472b6" /><rect x="137" y="46" width="10" height="3" fill="#cbd5e1" /></g>;
    case "acc-paint": return <><path d="M114 112 C120 106 132 108 132 114 C132 120 120 120 116 118 Z" fill="#3b82f6" opacity=".85" /><circle cx="72" cy="118" r="3" fill="#ef4444" /><circle cx="78" cy="122" r="2" fill="#f59e0b" /></>;
    case "acc-whistle": return <><path d="M82 143 C88 166 112 166 118 143" fill="none" stroke="#ef4444" strokeWidth="2.5" /><rect x="96" y="164" width="18" height="10" rx="5" fill="#cbd5e1" /><circle cx="106" cy="169" r="2.5" fill="#94a3b8" /></>;
    case "acc-pipin": return <><circle cx="132" cy="172" r="11" fill="#6366f1" stroke="#fff" strokeWidth="2.5" /><text x="132" y="177" textAnchor="middle" fontSize="14" fontWeight="700" fill="#fff" fontFamily="Georgia, serif">π</text></>;
    case "acc-earrings": return <><circle cx="60" cy="108" r="4" fill="#fbbf24" stroke="#d97706" strokeWidth="1.2" /><circle cx="140" cy="108" r="4" fill="#fbbf24" stroke="#d97706" strokeWidth="1.2" /></>;
    case "acc-bandaid": return <g transform="rotate(-24 124 106)"><rect x="112" y="101" width="24" height="10" rx="5" fill="#f6c9a0" /><rect x="120" y="101" width="8" height="10" fill="#eab48a" />{[[121.5, 104], [126.5, 104], [121.5, 108], [126.5, 108]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" fill="#c98f62" />)}</g>;
    case "acc-freckles": return <>{[[74, 102], [80, 106], [76, 110], [120, 102], [126, 106], [124, 110]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.7" fill="#b9733f" opacity=".75" />)}</>;
    case "acc-bubble": return <><circle cx="100" cy="116" r="14" fill="#f9a8d4" /><circle cx="95" cy="111" r="4" fill="#fff" opacity=".6" /><path d="M86 116 Q100 112 114 116" stroke="#ec4899" strokeWidth="1.5" fill="none" opacity=".6" /></>;
    case "acc-rosette": return <><path d="M122 176 L116 198 L125 192 L130 200 L132 178 Z M138 176 L144 198 L135 192 L130 200 L128 178 Z" fill="#2563eb" />{Array.from({ length: 12 }, (_, k) => <circle key={k} cx={130 + Math.cos((k * Math.PI) / 6) * 10} cy={170 + Math.sin((k * Math.PI) / 6) * 10} r="5" fill="#fbbf24" />)}<circle cx="130" cy="170" r="9" fill="#f59e0b" /><text x="130" y="174" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff" fontFamily="system-ui">1</text></>;
    default: return null;
  }
}
/** Pieces worn on the chest: their thumbnails show the whole body. */
const ON_CHEST = new Set(["acc-whistle", "acc-pipin", "acc-rosette"]);
/** Head-and-shoulders thumbnail, or the whole avatar, for a piece. */
export const bustFor = (part: string, id: string) => part !== "bg" && part !== "outfit" && !ON_CHEST.has(artId(id));
/** Extras that sit behind the hair (they go on the ear or the chest). */
const UNDER_HAIR = new Set(["acc-earrings", "acc-scarf", "acc-whistle", "acc-pipin", "acc-rosette"]);

/** A whole avatar. `bust` frames head and shoulders (thumbnails); `round`
 * crops to a circle (profile pictures). */
export function AvatarArt({ config, className, round = false, bust = false }: { config?: Partial<AvatarConfig> | null; className?: string; round?: boolean; bust?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const a = { ...DEFAULT_AVATAR, ...(config ?? {}) };
  const hair = artId(a.hair);
  const hat = a.hat ? artId(a.hat) : null;
  const acc = a.acc ? artId(a.acc) : null;
  const outfit = artId(a.outfit);
  const skinShade = mix(a.skin, -0.14);
  const skinDeep = mix(a.skin, -0.24);
  // Long hair hides under a hat's brim; tall hair styles give way to hats.
  const hairShown = hat && ["hair-mohawk", "bun"].includes(hair) ? "short" : hair;
  return (
    <svg viewBox={bust ? "22 6 156 156" : "0 0 200 200"} className={cn("block", className)} role="img" aria-label="Avatar">
      <defs>
        <clipPath id={`${uid}face`}><path d={FACE} /></clipPath>
        {round && <clipPath id={`${uid}round`}><circle cx={bust ? 100 : 100} cy={bust ? 84 : 100} r={bust ? 78 : 100} /></clipPath>}
      </defs>
      <g clipPath={round ? `url(#${uid}round)` : undefined}>
        <Background id={artId(a.bg)} uid={uid} />
        <HairBack id={hairShown} c={a.hairColor} />
        <OutfitBack id={outfit} color={a.outfitColor} />
        {/* neck, with the chin's shadow */}
        <path d="M86 112 V146 C92 152 108 152 114 146 V112 Z" fill={skinShade} />
        <path d="M86 118 C92 130 108 130 114 118 V112 H86 Z" fill={skinDeep} opacity=".6" />
        <Outfit id={outfit} color={a.outfitColor} skin={a.skin} />
        {acc && UNDER_HAIR.has(acc) && <Extra id={acc} />}
        {/* ears */}
        {[61, 139].map((x) => <g key={x}><ellipse cx={x} cy="94" rx="8" ry="10.5" fill={a.skin} /><ellipse cx={x + (x < 100 ? 1.5 : -1.5)} cy="95" rx="3.6" ry="5.4" fill={skinShade} /></g>)}
        {/* head, with the shadow hair and hat cast on it */}
        <path d={FACE} fill={a.skin} />
        <g clipPath={`url(#${uid}face)`}>
          <path d="M62 86 C62 110 76 127 100 129 C80 124 70 108 68 90 Z" fill={skinShade} opacity=".55" />
          <g transform="translate(2 5)" opacity=".5"><HairFront id={hairShown} c={skinDeep} flat />{hat && <Hat id={hat} c={skinDeep} flat />}</g>
        </g>
        <Face id={artId(a.face)} skin={a.skin} />
        <HairFront id={hairShown} c={a.hairColor} />
        {acc && !UNDER_HAIR.has(acc) && <Extra id={acc} />}
        {hat && <Hat id={hat} />}
      </g>
    </svg>
  );
}
