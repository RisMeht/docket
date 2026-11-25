"use client";

import { useId } from "react";
import { artId, DEFAULT_AVATAR, type AvatarConfig } from "@/lib/rewards/avatar";
import { cn } from "@/lib/utils";

/*
 * The Docket avatar, drawn as layered SVG in a 120 x 120 box: background,
 * back hair, body and outfit, neck, head, face, front hair, hat, extras.
 * Original artwork; every shop part is one small drawing here, keyed by its
 * art id (the shop id without "av-").
 */

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
};

function Background({ id, uid }: { id: string; uid: string }) {
  const g = `${uid}-bg`;
  const solid: Record<string, string> = { sky: "#cfe3ff", mint: "#c9f2e1", peach: "#ffdcc8", lilac: "#e3d8ff" };
  if (solid[id]) return <rect width="120" height="120" fill={solid[id]} />;
  switch (id) {
    case "bg-sunset":
      return (<><defs><linearGradient id={g} x2="0" y2="1"><stop stopColor="#ffb17a" /><stop offset=".6" stopColor="#ff7aa8" /><stop offset="1" stopColor="#8b6cff" /></linearGradient></defs><rect width="120" height="120" fill={`url(#${g})`} /><circle cx="60" cy="96" r="26" fill="#ffe08a" opacity=".85" /></>);
    case "bg-galaxy":
      return (<><defs><radialGradient id={g} cx=".3" cy=".25" r=".9"><stop stopColor="#5b3ea8" /><stop offset=".6" stopColor="#1b1446" /><stop offset="1" stopColor="#0b0920" /></radialGradient></defs><rect width="120" height="120" fill={`url(#${g})`} />{[[14, 18, 1.4], [98, 14, 1.8], [104, 46, 1.1], [20, 60, 1.2], [88, 30, 0.9], [30, 30, 0.8], [110, 80, 1.4], [8, 92, 1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff" />)}<circle cx="100" cy="22" r="6" fill="#ffd36b" opacity=".9" /></>);
    case "bg-notebook":
      return (<><rect width="120" height="120" fill="#fffdf5" />{Array.from({ length: 9 }, (_, i) => <line key={i} x1="0" x2="120" y1={14 + i * 13} y2={14 + i * 13} stroke="#9ec5ff" strokeWidth="1" />)}<line x1="18" x2="18" y1="0" y2="120" stroke="#ff8a8a" strokeWidth="1.4" /></>);
    case "bg-confetti":
      return (<><rect width="120" height="120" fill="#fff4d6" />{[[12, 14, "#ef4444"], [30, 28, "#5b7cf0"], [96, 16, "#22c55e"], [104, 40, "#ec4899"], [16, 70, "#f59e0b"], [100, 76, "#8b5cf6"], [24, 100, "#0ea5e9"], [92, 104, "#ef4444"], [70, 12, "#f59e0b"]].map(([x, y, c], i) => <rect key={i} x={x as number} y={y as number} width="6" height="3" rx="1.5" fill={c as string} transform={`rotate(${(i * 37) % 90} ${x} ${y})`} />)}</>);
    case "bg-aurora":
      return (<><defs><linearGradient id={g} x2="0" y2="1"><stop stopColor="#0b1430" /><stop offset="1" stopColor="#1e3a5f" /></linearGradient><linearGradient id={`${g}a`} x1="0" x2="1"><stop stopColor="#34d399" stopOpacity="0" /><stop offset=".5" stopColor="#34d399" stopOpacity=".8" /><stop offset="1" stopColor="#a78bfa" stopOpacity="0" /></linearGradient></defs><rect width="120" height="120" fill={`url(#${g})`} /><path d="M-10 40 C30 10 70 50 130 20 L130 34 C80 60 40 26 -10 56Z" fill={`url(#${g}a)`} opacity=".8" /></>);
    case "bg-graph":
      return (<><rect width="120" height="120" fill="#f4f7ff" />{Array.from({ length: 13 }, (_, i) => <g key={i}><line x1={i * 10} x2={i * 10} y1="0" y2="120" stroke="#c7d4f5" strokeWidth=".8" /><line y1={i * 10} y2={i * 10} x1="0" x2="120" stroke="#c7d4f5" strokeWidth=".8" /></g>)}<path d="M6 104 C30 90 40 40 64 46 S96 20 116 12" fill="none" stroke="#6366f1" strokeWidth="2.4" /></>);
    case "bg-stage":
      return (<><rect width="120" height="120" fill="#3b0d1e" /><path d="M0 0 H34 C30 40 22 80 0 120Z M120 0 H86 C90 40 98 80 120 120Z" fill="#b91c3a" /><ellipse cx="60" cy="118" rx="60" ry="14" fill="#ffe7a3" opacity=".35" /></>);
    case "bg-snow":
      return (<><rect width="120" height="120" fill="#dbe8ff" />{[[14, 20], [40, 12], [80, 26], [104, 14], [24, 50], [96, 54], [10, 86], [110, 92], [60, 8]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.2" fill="#fff" />)}<path d="M0 104 C40 94 80 110 120 98 V120 H0Z" fill="#fff" /></>);
    default:
      return <rect width="120" height="120" fill="#cfe3ff" />;
  }
}

function HairBack({ id, c }: { id: string; c: string }) {
  switch (id) {
    case "long": return <path d="M33 50 C31 28 45 20 60 20 C75 20 89 28 87 50 L89 92 C80 96 72 92 70 84 L50 84 C48 92 40 96 31 92 Z" fill={c} />;
    case "bob": return <path d="M34 50 C32 28 45 21 60 21 C75 21 88 28 86 50 L87 72 C81 76 75 74 73 70 L47 70 C45 74 39 76 33 72 Z" fill={c} />;
    case "ponytail": return <path d="M79 38 C98 44 98 78 86 88 C89 70 88 54 76 46 Z" fill={c} />;
    case "hair-afro": return <circle cx="60" cy="42" r="33" fill={c} />;
    case "hair-braids": return <>{[36, 84].map((x) => <g key={x}>{[58, 68, 78, 88].map((y) => <ellipse key={y} cx={x} cy={y} rx="5" ry="6" fill={c} />)}<circle cx={x} cy="96" r="3" fill="#f472b6" /></g>)}</>;
    case "hair-wavy": return <path d="M33 50 C31 28 45 20 60 20 C75 20 89 28 87 50 C90 62 84 70 89 80 C84 90 76 84 72 88 L48 88 C44 84 36 90 31 80 C36 70 30 62 33 50 Z" fill={c} />;
    case "hair-spacebuns": return <><circle cx="40" cy="25" r="10" fill={c} /><circle cx="80" cy="25" r="10" fill={c} /></>;
    default: return null;
  }
}

function HairFront({ id, c }: { id: string; c: string }) {
  const hi = shade(c.startsWith("#") ? c : "#000000", 0.12);
  switch (id) {
    case "buzz": return <path d="M37 46 C39 31 49 26 60 26 C71 26 81 31 83 46 C76 39 68 36 60 36 C52 36 44 39 37 46 Z" fill={c} opacity=".9" />;
    case "short": return <><path d="M36 48 C35 30 47 23 60 23 C74 23 86 30 84 48 C80 39 72 34 62 35 C55 35 47 38 41 44 C40 46 38 47 36 48 Z" fill={c} /><path d="M52 27 C58 25 66 26 70 29" stroke={hi} strokeWidth="2" fill="none" strokeLinecap="round" /></>;
    case "long": return <path d="M36 52 C34 30 47 23 60 23 C74 23 86 30 84 52 C80 40 70 34 60 34 C56 40 48 44 40 46 C38 48 37 50 36 52 Z" fill={c} />;
    case "bob": return <path d="M36 50 C36 31 48 24 60 24 C72 24 84 31 84 50 C82 44 80 40 76 37 C66 39 56 37 50 32 C46 38 41 44 36 50 Z" fill={c} />;
    case "bun": return <><circle cx="60" cy="20" r="9" fill={c} /><path d="M36 48 C35 30 47 24 60 24 C73 24 85 30 84 48 C78 39 70 35 60 35 C50 35 42 39 36 48 Z" fill={c} /></>;
    case "ponytail": return <path d="M36 48 C35 30 47 23 60 23 C73 23 85 30 84 48 C78 40 70 36 60 36 C50 36 42 40 36 48 Z" fill={c} />;
    case "hair-curly": return <>{[[38, 42], [42, 32], [50, 26], [60, 23], [70, 26], [78, 32], [82, 42], [46, 36], [56, 30], [66, 30], [74, 36]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill={c} />)}</>;
    case "hair-afro": return <path d="M37 50 C36 40 44 34 52 36 C56 32 64 32 68 36 C76 34 84 40 83 50 C78 44 70 42 60 42 C50 42 42 44 37 50 Z" fill={c} />;
    case "hair-braids": return <path d="M36 50 C35 30 47 23 60 23 C73 23 85 30 84 50 C80 40 70 34 60 34 C50 34 40 40 36 50 Z M60 23 L60 34" fill={c} stroke={shade("#000000", 0.2)} strokeOpacity=".15" />;
    case "hair-mohawk": return <><path d="M38 46 C40 34 48 30 60 30 C72 30 80 34 82 46 C76 40 68 38 60 38 C52 38 44 40 38 46 Z" fill={c} opacity=".55" /><path d="M54 40 C52 26 54 14 60 8 C66 14 68 26 66 40 Z" fill={c} /></>;
    case "hair-spacebuns": return <path d="M36 48 C35 30 47 24 60 24 C73 24 85 30 84 48 C78 40 70 35 60 35 C50 35 42 40 36 48 Z" fill={c} />;
    case "hair-wavy": return <path d="M36 52 C34 30 47 23 60 23 C74 23 86 30 84 52 C82 44 78 40 72 37 C64 40 54 36 48 32 C44 38 40 44 36 52 Z" fill={c} />;
    case "hair-pixie": return <path d="M36 50 C35 30 47 22 62 23 C76 24 86 32 84 46 C78 42 72 40 66 40 C58 41 50 46 44 44 C42 46 39 48 36 50 Z" fill={c} />;
    case "hair-sidepart": return <path d="M36 48 C35 30 48 23 61 23 C75 23 85 31 84 46 C80 38 74 34 68 33 C60 40 48 44 40 44 C38 45 37 47 36 48 Z" fill={c} />;
    default: return null;
  }
}

function Outfit({ id, color }: { id: string; color: string }) {
  const body = "M22 120 C22 96 38 84 60 84 C82 84 98 96 98 120 Z";
  const dark = shade(color, -0.12);
  switch (id) {
    case "tee": return <><path d={body} fill={color} /><path d="M50 85 C54 92 66 92 70 85" fill="none" stroke={dark} strokeWidth="2.4" /></>;
    case "hoodie": return <><path d="M38 90 C40 80 50 78 60 80 C70 78 80 80 82 90" fill={dark} /><path d={body} fill={color} /><path d="M54 88 L53 102 M66 88 L67 102" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><path d="M46 112 H74 V120 H46Z" fill={dark} opacity=".6" /></>;
    case "outfit-varsity": return <><path d={body} fill={color} /><path d="M22 120 C22 104 28 94 38 89 L44 120Z M98 120 C98 104 92 94 82 89 L76 120Z" fill="#f8fafc" /><path d="M50 85 L60 96 L70 85" fill="none" stroke="#f8fafc" strokeWidth="3" /><text x="60" y="114" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f8fafc" fontFamily="system-ui">D</text></>;
    case "outfit-sweater": return <><path d={body} fill={color} />{[98, 106, 114].map((y) => <path key={y} d={`M26 ${y} H94`} stroke={dark} strokeWidth="2" strokeDasharray="4 3" />)}<path d="M50 85 C54 90 66 90 70 85" fill="none" stroke={dark} strokeWidth="3" /></>;
    case "outfit-denim": return <><path d={body} fill="#3b6fb6" /><path d="M48 85 L60 104 L72 85" fill="#f8fafc" /><path d="M60 104 V120" stroke="#2a5591" strokeWidth="1.5" /><circle cx="56" cy="110" r="1.4" fill="#e2c37a" /><circle cx="64" cy="110" r="1.4" fill="#e2c37a" /><path d="M44 86 L52 100 M76 86 L68 100" stroke="#2a5591" strokeWidth="3" /></>;
    case "outfit-suit": return <><path d={body} fill="#1f2937" /><path d="M50 85 L60 120 L70 85 Z" fill="#f8fafc" /><path d="M58 92 L62 92 L63 108 L60 112 L57 108 Z" fill={color} /><path d="M50 85 L56 100 M70 85 L64 100" stroke="#111827" strokeWidth="2" /></>;
    case "outfit-astronaut": return <><path d={body} fill="#f1f5f9" /><path d="M42 98 H78 V114 H42Z" fill="#cbd5e1" rx="3" /><circle cx="50" cy="106" r="3" fill="#ef4444" /><circle cx="60" cy="106" r="3" fill="#3b82f6" /><circle cx="70" cy="106" r="3" fill="#22c55e" /><path d="M46 86 C52 92 68 92 74 86" fill="none" stroke="#94a3b8" strokeWidth="4" /></>;
    case "outfit-overalls": return <><path d={body} fill={color} /><path d="M40 120 V98 C48 102 72 102 80 98 V120Z" fill="#3b6fb6" /><path d="M44 99 L42 88 M76 99 L78 88" stroke="#3b6fb6" strokeWidth="4" strokeLinecap="round" /><circle cx="46" cy="100" r="1.8" fill="#e2c37a" /><circle cx="74" cy="100" r="1.8" fill="#e2c37a" /></>;
    case "outfit-labcoat": return <><path d={body} fill="#f8fafc" /><path d="M48 85 L60 120 L72 85 C68 88 52 88 48 85Z" fill={color} /><path d="M60 92 V120" stroke="#cbd5e1" strokeWidth="1.5" /><rect x="70" y="100" width="12" height="9" rx="2" fill="#e2e8f0" /><path d="M73 96 V104 M77 95 V104" stroke="#3b82f6" strokeWidth="1.6" /><path d="M77 95 V97" stroke="#ef4444" strokeWidth="1.6" /></>;
    case "outfit-smock": return <><path d={body} fill={color} /><path d="M40 120 V96 C50 92 70 92 80 96 V120Z" fill="#f8fafc" />{[[50, 104, "#ef4444"], [66, 100, "#3b82f6"], [58, 112, "#f59e0b"], [72, 112, "#22c55e"]].map(([x, y, c], i) => <circle key={i} cx={x as number} cy={y as number} r="3" fill={c as string} />)}</>;
    case "outfit-jersey": return <><path d={body} fill={color} /><path d="M22 120 C22 104 28 94 38 89 L40 120Z M98 120 C98 104 92 94 82 89 L80 120Z" fill={dark} /><text x="60" y="114" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff" fontFamily="system-ui">24</text><path d="M50 85 C54 92 66 92 70 85" fill="none" stroke="#fff" strokeWidth="2.4" /></>;
    case "outfit-cardigan": return <><path d={body} fill="#f8fafc" /><path d="M22 120 C22 96 38 84 52 84 L58 120Z M98 120 C98 96 82 84 68 84 L62 120Z" fill={color} />{[96, 104, 112].map((y) => <circle key={y} cx="60" cy={y} r="1.6" fill="#94a3b8" />)}</>;
    case "outfit-mathtee": return <><path d={body} fill={color} /><text x="60" y="112" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff" fontFamily="Georgia, serif">π</text><path d="M50 85 C54 92 66 92 70 85" fill="none" stroke={dark} strokeWidth="2.4" /></>;
    case "outfit-xmas": return <><path d={body} fill="#c0262d" />{[100, 112].map((y) => <path key={y} d={`M26 ${y} l6 -4 l6 4 l6 -4 l6 4 l6 -4 l6 4 l6 -4 l6 4 l6 -4 l6 4 l6 -4`} stroke="#fff" strokeWidth="2" fill="none" />)}<path d="M50 85 C54 90 66 90 70 85" fill="none" stroke="#166534" strokeWidth="4" /></>;
    default: return <path d={body} fill={color} />;
  }
}

function Face({ id, skin }: { id: string; skin: string }) {
  const ink = "#2b2220";
  const brows = <path d="M46 44 Q51 42 55 44 M65 44 Q69 42 74 44" stroke={shade(skin, -0.35)} strokeWidth="2" fill="none" strokeLinecap="round" />;
  const cheeks = <><ellipse cx="45" cy="59" rx="4.5" ry="2.6" fill="#ff8f8f" opacity=".35" /><ellipse cx="75" cy="59" rx="4.5" ry="2.6" fill="#ff8f8f" opacity=".35" /></>;
  const eyes = <><ellipse cx="51" cy="51" rx="2.8" ry="3.4" fill={ink} /><ellipse cx="69" cy="51" rx="2.8" ry="3.4" fill={ink} /><circle cx="52" cy="50" r=".9" fill="#fff" /><circle cx="70" cy="50" r=".9" fill="#fff" /></>;
  switch (id) {
    case "grin": return <>{brows}{eyes}{cheeks}<path d="M51 59 Q60 70 69 59 Z" fill={ink} /><path d="M53 60 Q60 63 67 60" fill="#fff" /></>;
    case "calm": return <>{brows}<path d="M47 52 Q51 49 55 52 M65 52 Q69 49 73 52" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />{cheeks}<path d="M55 61 Q60 64 65 61" stroke={ink} strokeWidth="2" fill="none" strokeLinecap="round" /></>;
    case "wink": return <>{brows}<ellipse cx="51" cy="51" rx="2.8" ry="3.4" fill={ink} /><path d="M65 52 Q69 49 73 52" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />{cheeks}<path d="M53 60 Q60 66 67 60" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" /></>;
    case "surprised": return <><path d="M46 42 Q51 39 55 42 M65 42 Q69 39 74 42" stroke={shade(skin, -0.35)} strokeWidth="2" fill="none" strokeLinecap="round" /><circle cx="51" cy="51" r="3.4" fill={ink} /><circle cx="69" cy="51" r="3.4" fill={ink} />{cheeks}<ellipse cx="60" cy="62" rx="3" ry="3.6" fill={ink} /></>;
    case "cool": return <>{brows}<path d="M47 51 H55 M65 51 H73" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />{cheeks}<path d="M54 61 Q61 64 67 59" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" /></>;
    case "face-starry": return <>{brows}{[51, 69].map((x) => <path key={x} d={`M${x} 47 l1.4 2.8 3 .4 -2.2 2.1 .6 3 -2.8 -1.5 -2.8 1.5 .6 -3 -2.2 -2.1 3 -.4z`} fill="#f59e0b" />)}{cheeks}<path d="M52 59 Q60 68 68 59" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" /></>;
    case "face-blush": return <>{brows}{eyes}<ellipse cx="45" cy="59" rx="6" ry="3.4" fill="#ff6f8f" opacity=".55" /><ellipse cx="75" cy="59" rx="6" ry="3.4" fill="#ff6f8f" opacity=".55" /><path d="M55 61 Q60 65 65 61" stroke={ink} strokeWidth="2" fill="none" strokeLinecap="round" /></>;
    default: return <>{brows}{eyes}{cheeks}<path d="M53 60 Q60 66 67 60" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" /></>;
  }
}

function Hat({ id, c }: { id: string; c: string }) {
  switch (id) {
    case "hat-beanie": return <><path d="M35 42 C35 24 47 17 60 17 C73 17 85 24 85 42 Z" fill="#ef4444" /><rect x="33" y="38" width="54" height="9" rx="4.5" fill="#b91c1c" /><circle cx="60" cy="15" r="6" fill="#fde68a" /></>;
    case "hat-cap": return <><path d="M36 40 C36 25 47 19 60 19 C73 19 84 25 84 40 Z" fill="#2563eb" /><path d="M58 39 C70 36 86 37 96 42 C88 45 72 45 58 44 Z" fill="#1d4ed8" /><circle cx="60" cy="19" r="2" fill="#1e40af" /></>;
    case "hat-crown": return <><path d="M38 34 L44 18 L52 30 L60 14 L68 30 L76 18 L82 34 Z" fill="#fbbf24" stroke="#d97706" strokeWidth="1.5" strokeLinejoin="round" /><rect x="38" y="32" width="44" height="7" rx="2" fill="#f59e0b" /><circle cx="60" cy="35.5" r="2.4" fill="#ef4444" /><circle cx="48" cy="35.5" r="1.8" fill="#3b82f6" /><circle cx="72" cy="35.5" r="1.8" fill="#22c55e" /></>;
    case "hat-wizard": return <><path d="M40 40 L64 2 L80 40 Z" fill="#4c1d95" /><ellipse cx="60" cy="40" rx="30" ry="6" fill="#5b21b6" />{[[60, 22], [68, 30], [56, 32]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 3} l1 2 2.2.3 -1.6 1.5.4 2.2 -2 -1 -2 1 .4 -2.2 -1.6 -1.5 2.2 -.3z`} fill="#fde047" />)}</>;
    case "hat-beret": return <><ellipse cx="56" cy="30" rx="27" ry="11" fill="#be123c" transform="rotate(-10 56 30)" /><circle cx="58" cy="19" r="2.4" fill="#9f1239" /></>;
    case "hat-headphones": return <><path d="M34 54 C32 26 46 16 60 16 C74 16 88 26 86 54" fill="none" stroke="#1f2937" strokeWidth="5" strokeLinecap="round" /><rect x="28" y="46" width="11" height="17" rx="5" fill="#ec4899" /><rect x="81" y="46" width="11" height="17" rx="5" fill="#ec4899" /></>;
    case "hat-flowers": return <>{[[38, 36, "#f472b6"], [46, 28, "#fde047"], [56, 24, "#a78bfa"], [66, 24, "#f472b6"], [75, 28, "#60a5fa"], [82, 36, "#fde047"]].map(([x, y, col], i) => <g key={i}>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={(x as number) + Math.cos((a * Math.PI) / 180) * 3} cy={(y as number) + Math.sin((a * Math.PI) / 180) * 3} r="2.6" fill={col as string} />)}<circle cx={x as number} cy={y as number} r="1.8" fill="#fff7cc" /></g>)}</>;
    case "hat-bucket": return <><path d="M40 38 L44 20 C50 16 70 16 76 20 L80 38 Z" fill="#84cc16" /><ellipse cx="60" cy="39" rx="28" ry="6" fill="#65a30d" /></>;
    case "hat-gradcap": return <><path d="M60 14 L92 26 L60 38 L28 26 Z" fill="#111827" /><path d="M44 32 V40 C52 44 68 44 76 40 V32" fill="#1f2937" /><path d="M88 27 V44" stroke="#fbbf24" strokeWidth="2" /><circle cx="88" cy="46" r="2.6" fill="#fbbf24" /></>;
    case "hat-santa": return <><path d="M36 40 C38 22 52 14 66 18 C78 22 86 32 92 46 L84 46 C82 38 78 34 74 32 L84 40 Z" fill="#dc2626" /><rect x="33" y="37" width="54" height="9" rx="4.5" fill="#f8fafc" /><circle cx="90" cy="47" r="5" fill="#f8fafc" /></>;
    case "hat-halo": return <ellipse cx="60" cy="14" rx="18" ry="5" fill="none" stroke="#fde047" strokeWidth="3.5" />;
    default: return <circle cx="0" cy="0" r="0" fill={c} />;
  }
}

function Extra({ id }: { id: string }) {
  switch (id) {
    case "acc-roundglasses": return <g fill="none" stroke="#1f2937" strokeWidth="2"><circle cx="51" cy="51" r="6.5" /><circle cx="69" cy="51" r="6.5" /><path d="M57.5 51 H62.5 M44.5 50 L38 48 M75.5 50 L82 48" /></g>;
    case "acc-sunglasses": return <><rect x="42" y="46" width="15" height="10" rx="4" fill="#111827" /><rect x="63" y="46" width="15" height="10" rx="4" fill="#111827" /><path d="M57 50 H63" stroke="#111827" strokeWidth="2" /><path d="M45 48 L49 48" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" /><path d="M66 48 L70 48" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" /></>;
    case "acc-star": return <path d="M80 28 l2.4 4.8 5.3.8 -3.8 3.7.9 5.3 -4.8 -2.5 -4.8 2.5.9 -5.3 -3.8 -3.7 5.3 -.8z" fill="#fde047" stroke="#f59e0b" strokeWidth="1" />;
    case "acc-scarf": return <><path d="M40 80 C48 86 72 86 80 80 L82 88 C72 94 48 94 38 88 Z" fill="#f59e0b" /><path d="M70 88 L74 106 L66 106 L64 90 Z" fill="#d97706" /></>;
    case "acc-goggles": return <><path d="M36 37 H84" stroke="#334155" strokeWidth="4" /><rect x="42" y="31" width="15" height="11" rx="5" fill="#99f6e4" stroke="#334155" strokeWidth="2" /><rect x="63" y="31" width="15" height="11" rx="5" fill="#99f6e4" stroke="#334155" strokeWidth="2" /></>;
    case "acc-pencil": return <g transform="rotate(-35 84 44)"><rect x="80" y="30" width="6" height="26" rx="1" fill="#fbbf24" /><path d="M80 56 L83 62 L86 56 Z" fill="#fde7c7" /><rect x="80" y="28" width="6" height="4" fill="#f472b6" /></g>;
    case "acc-paint": return <><ellipse cx="76" cy="62" rx="5" ry="2.6" fill="#3b82f6" opacity=".8" transform="rotate(-20 76 62)" /><circle cx="44" cy="64" r="1.6" fill="#ef4444" /></>;
    case "acc-whistle": return <><path d="M48 84 C52 96 68 96 72 84" fill="none" stroke="#ef4444" strokeWidth="1.6" /><rect x="58" y="94" width="10" height="6" rx="3" fill="#cbd5e1" /></>;
    case "acc-pipin": return <><circle cx="76" cy="100" r="6" fill="#6366f1" /><text x="76" y="103" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff" fontFamily="Georgia, serif">π</text></>;
    case "acc-earrings": return <><circle cx="37" cy="60" r="2.4" fill="#fde047" /><circle cx="83" cy="60" r="2.4" fill="#fde047" /></>;
    case "acc-rosette": return <><path d="M70 100 L66 116 L72 112 L76 117 L77 101 Z M80 100 L84 116 L78 112 L74 117 L73 101 Z" fill="#2563eb" />{Array.from({ length: 10 }, (_, k) => <circle key={k} cx={75 + Math.cos((k * Math.PI) / 5) * 6} cy={97 + Math.sin((k * Math.PI) / 5) * 6} r="3" fill="#fbbf24" />)}<circle cx="75" cy="97" r="5" fill="#f59e0b" /><text x="75" y="99.5" textAnchor="middle" fontSize="6" fontWeight="900" fill="#fff" fontFamily="system-ui">1</text></>;
    case "acc-bandaid": return <><rect x="70" y="58" width="10" height="4" rx="2" fill="#fcd9b6" transform="rotate(-20 75 60)" /></>;
    default: return null;
  }
}

/** A whole avatar. `round` crops it to a circle (profile pictures). */
export function AvatarArt({ config, className, round = false, bust = false }: { config?: Partial<AvatarConfig> | null; className?: string; round?: boolean; bust?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const a = { ...DEFAULT_AVATAR, ...(config ?? {}) };
  const hair = artId(a.hair);
  const skinDark = shade(a.skin, -0.08);
  return (
    <svg viewBox={bust ? "18 6 84 84" : "0 0 120 120"} className={cn("block", className)} role="img" aria-label="Avatar">
      {round && (
        <defs>
          <clipPath id={`${uid}-clip`}><circle cx="60" cy="60" r="60" /></clipPath>
        </defs>
      )}
      <g clipPath={round ? `url(#${uid}-clip)` : undefined}>
        <Background id={artId(a.bg)} uid={uid} />
        <HairBack id={hair} c={a.hairColor} />
        <Outfit id={artId(a.outfit)} color={a.outfitColor} />
        <rect x="54" y="70" width="12" height="15" rx="5" fill={skinDark} />
        <circle cx="37" cy="53" r="5" fill={a.skin} />
        <circle cx="83" cy="53" r="5" fill={a.skin} />
        <circle cx="60" cy="50" r="24" fill={a.skin} />
        <Face id={artId(a.face)} skin={a.skin} />
        <HairFront id={hair} c={a.hairColor} />
        {a.acc && <Extra id={artId(a.acc)} />}
        {a.hat && <Hat id={artId(a.hat)} c={a.hairColor} />}
      </g>
    </svg>
  );
}
