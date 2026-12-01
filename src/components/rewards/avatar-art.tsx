"use client";

import { useId, useMemo } from "react";
import { artId, CUSTOM_BACKDROPS, EYE_COLORS, upgradeAvatar, type AvatarConfig } from "@/lib/rewards/avatar";
import { cn } from "@/lib/utils";

/*
 * Docket's characters, drawn here (original art, no outside library). One
 * 200 x 200 box: a head-and-shoulders figure with soft, rounded shapes, no
 * outlines, and shade and light taken from each color so every piece sits
 * in the same light. Layers, back to front: background, hair behind, neck,
 * outfit, ears and head, face, hair in front, extras, glasses, hat.
 *
 * Fixed landmarks every piece is drawn against: head x 53-147, y 38-139;
 * eyes at (80, 94) and (120, 94); mouth around y 116; ears at x 54 and 146,
 * y 96; shoulders from y 148 down to the bottom edge.
 */

/* --------------------------------------------------------------- color */

function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
const dark = (c: string, t = 0.2) => mix(c, "#1a1020", t);
const light = (c: string, t = 0.25) => mix(c, "#ffffff", t);
const INK = "#2a2030";
const LIP = "#7a2f3a";

/* --------------------------------------------------------------- shapes */

const HEAD = "M100 38C130 38 147 60 147 88C147 117 131 139 100 139C69 139 53 117 53 88C53 60 70 38 100 38Z";
const BODY = "M22 200C22 171 43 153 76 148C85 154 115 154 124 148C157 153 178 171 178 200Z";
const NECK = "M87 122H113V149C107 155 93 155 87 149Z";

/** Little circles along an ellipse: curls, coils, fluffy edges. */
function bumps(cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number, r: number, fill: string, key = "b") {
  return Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * i) / Math.max(1, n - 1)) * Math.PI) / 180;
    const rr = r * (0.86 + 0.14 * ((i * 7) % 3) / 2);
    return <circle key={`${key}${i}`} cx={cx + rx * Math.cos(a)} cy={cy + ry * Math.sin(a)} r={rr} fill={fill} />;
  });
}
const mirror = (el: React.ReactNode, key: string) => <g key={key} transform="matrix(-1 0 0 1 200 0)">{el}</g>;

/* ----------------------------------------------------------------- hair */

type Hair = { back?: React.ReactNode; front?: React.ReactNode; over?: React.ReactNode };
/** The crown every short style starts from, with its own hairline. */
const CROWN = "M49 94C45 54 70 29 100 29C131 29 155 54 151 94";

function hairFor(id: string, c: string): Hair {
  const d = dark(c, 0.28);
  const l = light(c, 0.22);
  const shine = <path key="shine" d="M74 42C86 35 104 34 116 38" stroke={l} strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".55" />;
  const longBack = (bottom = 172) => <path d={`M46 92C42 50 70 28 100 28C130 28 158 50 154 92L158 ${bottom}C142 ${bottom + 8} 122 ${bottom + 6} 114 ${bottom - 4}L86 ${bottom - 4}C78 ${bottom + 6} 58 ${bottom + 8} 42 ${bottom}Z`} fill={d} />;
  const sidePart = <><path d="M49 96C44 52 70 28 102 29C132 30 156 54 151 96C149 84 146 75 140 68C128 60 112 57 96 56C80 58 66 66 57 78C54 84 51 90 49 96Z" fill={c} /><path d="M96 56C84 50 76 44 72 36" stroke={d} strokeWidth="2.2" fill="none" opacity=".35" strokeLinecap="round" /></>;;
  const centerPart = <path d="M49 100C44 54 70 29 100 29C130 29 156 54 151 100C148 82 142 66 128 56C116 50 104 46 100 44C96 46 84 50 72 56C58 66 52 82 49 100Z" fill={c} />;
  switch (id) {
    case "short":
      return { front: <><path d={`${CROWN}C149 82 145 72 138 65C128 72 112 74 98 68C86 74 70 74 61 68C56 76 52 84 49 94Z`} fill={c} />{shine}</> };
    case "buzz":
      return { front: <><path d="M54 84C53 56 74 38 100 38C126 38 147 56 146 84C140 68 124 60 100 60C76 60 60 68 54 84Z" fill={c} opacity=".92" /><path d="M58 70C66 60 82 54 100 54" stroke={l} strokeWidth="2" opacity=".4" fill="none" strokeLinecap="round" /></> };
    case "bald":
      return { front: <ellipse cx="84" cy="50" rx="12" ry="5" fill="#fff" opacity=".22" transform="rotate(-18 84 50)" /> };
    case "coils":
      return {
        front: <>
          <path d="M52 90C48 56 70 32 100 32C130 32 152 56 148 90C140 74 124 66 100 66C76 66 60 74 52 90Z" fill={c} />
          {bumps(100, 70, 49, 40, 186, 354, 15, 10.5, c, "o")}
          {bumps(100, 70, 40, 31, 196, 344, 11, 6, d, "i").map((e, i) => <g key={`s${i}`} opacity=".35">{e}</g>)}
          {bumps(100, 64, 44, 30, 200, 340, 8, 3, l, "h").map((e, i) => <g key={`l${i}`} opacity=".5">{e}</g>)}
        </>,
      };
    case "curlytop":
      return {
        front: <>
          <path d="M54 86C53 58 74 40 100 40C126 40 147 58 146 86C140 72 124 64 100 64C76 64 60 72 54 86Z" fill={d} />
          {bumps(100, 56, 40, 24, 180, 360, 11, 12, c, "o")}
          {bumps(100, 50, 26, 12, 190, 350, 6, 9, c, "m")}
          {bumps(100, 50, 30, 14, 200, 340, 6, 3, l, "h").map((e, i) => <g key={`l${i}`} opacity=".55">{e}</g>)}
        </>,
      };
    case "sideswoop":
      return { front: <><path d={`${CROWN}C148 80 144 70 136 62C116 60 92 66 72 84C64 90 58 96 54 104C51 100 50 97 49 94Z`} fill={c} /><path d="M70 80C90 66 112 62 132 62" stroke={d} strokeWidth="2.5" fill="none" opacity=".4" strokeLinecap="round" />{shine}</> };
    case "waves":
      return {
        back: <path d="M46 92C42 50 70 28 100 28C130 28 158 50 154 92C158 112 154 124 160 138C152 150 138 148 132 140L68 140C62 148 48 150 40 138C46 124 42 112 46 92Z" fill={d} />,
        front: <>{sidePart}<path d="M50 96C46 112 52 124 48 136C56 132 60 120 58 100Z" fill={c} /><path d="M150 96C154 112 148 124 152 136C144 132 140 120 142 100Z" fill={c} /></>,
      };
    case "long":
      return {
        back: longBack(),
        front: <>
          <path d="M50 96C46 56 70 31 100 31C130 31 154 56 150 96C148 84 146 76 142 70L136 73C128 71 120 74 112 71C104 74 96 71 88 74C80 71 72 74 64 71L58 70C54 76 52 84 50 96Z" fill={c} />
          <path d="M50 88C47 110 49 130 54 148L63 148C58 126 58 104 60 82Z" fill={c} />
          <path d="M150 88C153 110 151 130 146 148L137 148C142 126 142 104 140 82Z" fill={c} />
          {shine}
        </>,
      };
    case "bob":
      return {
        back: <path d="M46 92C42 50 70 28 100 28C130 28 158 50 154 92L156 130C150 138 138 138 132 132L68 132C62 138 50 138 44 130Z" fill={d} />,
        front: <>{sidePart}<path d="M49 92C46 108 46 122 50 132C56 130 58 120 58 104Z" fill={c} /><path d="M151 92C154 108 154 122 150 132C144 130 142 120 142 104Z" fill={c} />{shine}</>,
      };
    case "bun":
      return {
        back: <><path d="M48 92C44 52 70 30 100 30C130 30 156 52 152 92L154 140C146 148 134 146 128 138L72 138C66 146 54 148 46 140Z" fill={d} /></>,
        front: <><circle cx="100" cy="24" r="14" fill={c} /><path d="M92 18C96 14 104 14 108 18" stroke={l} strokeWidth="2.5" fill="none" opacity=".6" strokeLinecap="round" /><path d="M90 34H110" stroke={d} strokeWidth="4" strokeLinecap="round" />{centerPart}</>,
      };
    case "ponytail":
      return {
        back: <path d="M138 58C172 62 178 104 166 150C160 160 150 160 150 150C156 120 152 92 136 80Z" fill={d} />,
        front: <><path d="M50 92C46 54 70 30 100 30C130 30 154 54 150 92C146 74 132 62 100 60C80 60 62 70 50 92Z" fill={c} /><path d="M70 50C86 40 112 38 134 46" stroke={d} strokeWidth="2.5" fill="none" opacity=".35" strokeLinecap="round" /><circle cx="144" cy="62" r="5" fill="#e85d75" />{shine}</>,
      };
    case "pigtails":
      return {
        front: centerPart,
        over: <>
          {[0, 1].map((k) => {
            const tail = <g key={k}><path d="M58 96C40 102 30 124 34 150C36 160 44 166 50 158C46 138 52 118 62 106Z" fill={c} /><path d="M40 120C38 132 40 144 44 152" stroke={d} strokeWidth="2.5" fill="none" opacity=".4" strokeLinecap="round" /><circle cx="58" cy="100" r="5" fill="#5b7cf0" /></g>;
            return k ? mirror(tail, "m") : tail;
          })}
        </>,
      };
    // ------------------------------------------------------------ shop
    case "hair-afro":
      return {
        back: <><ellipse cx="100" cy="80" rx="62" ry="56" fill={c} />{bumps(100, 80, 62, 56, 0, 348, 22, 15, c, "o")}{bumps(100, 74, 50, 44, 200, 340, 8, 4, l, "h").map((e, i) => <g key={`l${i}`} opacity=".4">{e}</g>)}</>,
        front: <>{bumps(100, 64, 46, 22, 196, 344, 11, 9, c, "f")}</>,
      };
    case "hair-curly":
      return {
        back: <><ellipse cx="100" cy="102" rx="60" ry="66" fill={d} />{bumps(100, 102, 60, 66, -60, 240, 20, 14, d, "o")}</>,
        front: <><path d="M50 86C46 56 70 34 100 34C130 34 154 56 150 86C140 72 124 66 100 66C76 66 60 72 50 86Z" fill={c} />{bumps(100, 64, 50, 30, 188, 352, 13, 10, c, "f")}{bumps(100, 58, 40, 22, 200, 340, 7, 3, l, "h").map((e, i) => <g key={`l${i}`} opacity=".5">{e}</g>)}</>,
      };
    case "hair-wavy":
      return {
        back: <path d="M46 92C42 50 70 28 100 28C130 28 158 50 154 92C150 112 160 126 154 144C160 160 152 172 156 182C140 188 124 180 118 170L82 170C76 180 60 188 44 182C48 172 40 160 46 144C40 126 50 112 46 92Z" fill={d} />,
        front: <>{sidePart}<path d="M50 94C44 114 54 128 46 146C56 150 62 132 58 104Z" fill={c} /><path d="M150 94C156 114 146 128 154 146C144 150 138 132 142 104Z" fill={c} />{shine}</>,
      };
    case "hair-locs":
      return {
        back: longBack(178),
        front: <><path d="M49 100C44 52 72 28 112 30C140 32 156 56 151 100C148 84 142 70 132 62C114 52 96 52 82 48C76 66 62 84 56 104C53 104 51 102 49 100Z" fill={c} /><path d="M52 96C46 118 50 140 56 156L64 152C58 130 58 112 62 92Z" fill={c} />{shine}</>,
      };
    case "hair-braids":
      return {
        front: sidePart,
        over: <>{Array.from({ length: 7 }, (_, i) => <ellipse key={i} cx={146 + (i % 2 ? 3 : -3) + i * 1.2} cy={108 + i * 12} rx="9" ry="8" fill={i % 2 ? c : d} />)}<path d="M146 184L152 196" stroke={c} strokeWidth="6" strokeLinecap="round" /><circle cx="152" cy="186" r="4" fill="#f59e0b" /></>,
      };
    case "hair-boxbraids":
      return {
        back: <>{Array.from({ length: 13 }, (_, i) => <rect key={i} x={44 + i * 8.6} y={40 + Math.abs(6 - i) * 3} width="8" height={136 - Math.abs(6 - i) * 2} rx="4" fill={i % 2 ? c : d} />)}</>,
        front: <>{centerPart}{[50, 58, 142, 150].map((x, i) => <rect key={x} x={x - 4} y={78} width="8" height={i % 3 ? 76 : 86} rx="4" fill={i % 2 ? d : c} />)}<circle cx="50" cy="162" r="3" fill="#f5c84c" /><circle cx="150" cy="162" r="3" fill="#f5c84c" /></>,
      };
    case "hair-dreadlocs":
      return {
        back: <>{Array.from({ length: 11 }, (_, i) => <rect key={i} x={44 + i * 10.4} y={44 + Math.abs(5 - i) * 4} width="11" height={110 - Math.abs(5 - i) * 2} rx="5.5" fill={i % 2 ? c : d} />)}</>,
        front: <><path d="M50 88C47 56 70 32 100 32C130 32 153 56 150 88C140 72 124 64 100 64C76 64 60 72 50 88Z" fill={c} />{bumps(100, 66, 46, 30, 192, 348, 10, 6.5, c, "t")}{[50, 150].map((x) => <rect key={x} x={x - 5.5} y="70" width="11" height="70" rx="5.5" fill={c} />)}<path d="M66 44C78 36 96 33 110 35" stroke={l} strokeWidth="3" fill="none" opacity=".45" strokeLinecap="round" /></>,
      };
    case "hair-spacebuns":
      return { front: <>{[66, 134].map((x) => <g key={x}><circle cx={x} cy="34" r="16" fill={c} /><path d={`M${x - 8} 30C${x - 4} 24 ${x + 4} 24 ${x + 8} 30`} stroke={l} strokeWidth="2.5" fill="none" opacity=".55" strokeLinecap="round" /></g>)}{centerPart}</> };
    case "hair-messybun":
      return { front: <><circle cx="102" cy="24" r="16" fill={c} /><path d="M92 14C98 8 110 10 114 18M88 26C84 18 88 12 94 10" stroke={d} strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".5" />{sidePart}<path d="M56 80C52 92 54 104 58 112M144 80C148 92 146 104 142 112" stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" /></> };
    case "hair-highpony":
      return {
        back: <path d="M104 28C150 18 176 52 168 96C164 124 156 146 150 160C144 166 136 162 140 152C148 126 150 96 138 70Z" fill={d} />,
        front: <><path d="M50 92C46 54 70 30 100 30C130 30 154 54 150 92C146 74 132 62 100 60C80 60 62 70 50 92Z" fill={c} /><circle cx="114" cy="28" r="6" fill="#ec4899" />{shine}</>,
      };
    case "hair-curtain":
      return {
        back: <path d="M46 92C42 50 70 28 100 28C130 28 158 50 154 92L156 150C148 158 136 156 130 150L70 150C64 156 52 158 44 150Z" fill={d} />,
        front: <><path d="M49 104C44 54 70 29 100 29C130 29 156 54 151 104C146 84 136 70 122 64C112 62 104 58 100 52C96 58 88 62 78 64C64 70 54 84 49 104Z" fill={c} /><path d="M100 52C94 64 84 72 72 76M100 52C106 64 116 72 128 76" stroke={d} strokeWidth="2.5" fill="none" opacity=".35" strokeLinecap="round" /></>,
      };
    case "hair-pixie":
      return { front: <><path d={`${CROWN}C148 82 144 74 140 68L132 76L126 66L116 76L110 64L100 76L94 64L84 74L80 64L70 74L66 66L58 76C54 82 51 88 49 94Z`} fill={c} />{shine}</> };
    case "hair-undercut":
      return { front: <><path d="M54 86C53 60 74 42 100 42C126 42 147 60 146 86C140 72 124 64 100 64C76 64 60 72 54 86Z" fill={c} opacity=".7" /><path d="M58 62C56 36 84 20 114 24C140 28 154 46 148 66C134 54 112 50 92 56C80 60 66 64 58 62Z" fill={c} /><path d="M70 46C86 34 112 32 130 38" stroke={l} strokeWidth="3" fill="none" opacity=".5" strokeLinecap="round" /></> };
    case "hair-spiky":
      return { front: <><path d="M49 92C46 66 54 46 66 38L62 22L78 30L84 12L96 26L104 8L112 26L124 14L126 32L142 26L138 42C150 54 154 72 151 92C146 80 138 70 128 66C110 72 90 72 72 66C62 70 54 80 49 92Z" fill={c} /><path d="M80 40L86 24M104 36V18M122 40L126 26" stroke={l} strokeWidth="2.5" opacity=".45" strokeLinecap="round" /></> };
    case "hair-mohawk":
      return { front: <><path d="M54 86C53 58 74 40 100 40C126 40 147 58 146 86C140 72 124 64 100 64C76 64 60 72 54 86Z" fill={d} opacity=".7" /><path d="M80 58L82 22L92 40L100 4L108 40L118 22L120 58C110 54 90 54 80 58Z" fill={c} /><path d="M100 12V46" stroke={l} strokeWidth="2.5" opacity=".45" strokeLinecap="round" /></> };
    case "hair-topknot":
      return { front: <><path d="M54 86C53 58 74 40 100 40C126 40 147 58 146 86C140 72 124 64 100 64C76 64 60 72 54 86Z" fill={c} opacity=".9" /><circle cx="100" cy="30" r="10" fill={c} /><path d="M92 40H108" stroke={d} strokeWidth="4" strokeLinecap="round" /></> };
    case "hair-flower":
      return { ...hairFor("long", c), over: <Flower x={62} y={66} petal="#f9a8d4" core="#fde047" r={7} /> };
    default:
      return hairFor("short", c);
  }
}

function Flower({ x, y, petal, core, r = 5 }: { x: number; y: number; petal: string; core: string; r?: number }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={x + r * Math.cos((a * Math.PI) / 180)} cy={y + r * Math.sin((a * Math.PI) / 180)} r={r * 0.72} fill={petal} />)}
      <circle cx={x} cy={y} r={r * 0.5} fill={core} />
    </g>
  );
}

/* ----------------------------------------------------------------- face */

function Eye({ x, y = 94, c, big = false, rim = false }: { x: number; y?: number; c: string; big?: boolean; rim?: boolean }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={big ? 6.4 : 5.4} ry={big ? 8.2 : 6.8} fill={c} {...(rim ? { stroke: "#fff", strokeOpacity: 0.28, strokeWidth: 1.4 } : {})} />
      <circle cx={x + 1.8} cy={y - 2.6} r={big ? 2.3 : 1.9} fill="#fff" />
      <circle cx={x - 1.7} cy={y + 2.5} r=".9" fill="#fff" opacity=".7" />
    </g>
  );
}
const closed = (x: number, up = true) => <path d={up ? `M${x - 6} ${96}Q${x} ${88} ${x + 6} ${96}` : `M${x - 6} ${93}Q${x} ${99} ${x + 6} ${93}`} stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" />;
const brow = (x: number, lift = 0, tilt = 0, c = INK) => <path d={`M${x - 7} ${80 - lift + tilt}Q${x} ${75 - lift} ${x + 7} ${80 - lift - tilt}`} stroke={c} strokeWidth="3.2" strokeLinecap="round" fill="none" />;
const smile = (w = 9, depth = 6, y = 115) => <path d={`M${100 - w} ${y}Q100 ${y + depth * 1.3} ${100 + w} ${y}`} stroke={LIP} strokeWidth="3" strokeLinecap="round" fill="none" />;
const openMouth = <g><path d="M88 113Q100 113 112 113Q110 127 100 127Q90 127 88 113Z" fill="#5e1f2d" /><path d="M90 113.5H110Q109 117.5 100 117.5Q91 117.5 90 113.5Z" fill="#fff" /><ellipse cx="100" cy="123.5" rx="5.5" ry="2.6" fill="#e2727e" /></g>;
function Star({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  });
  return <polygon points={pts.join(" ")} fill={fill} strokeLinejoin="round" />;
}

function Face({ id, eye, browC, skin }: { id: string; eye: string; browC: string; skin: string }) {
  // Deep skin tones: a faint light rim keeps the eyes readable at small sizes.
  const rim = parseInt(skin.slice(1, 3), 16) < 0xa0;
  const b = (x: number, lift = 0, tilt = 0) => brow(x, lift, tilt, browC);
  switch (artId(id)) {
    case "grin":
      return <>{b(80)}{b(120)}<Eye rim={rim} x={80} c={eye} /><Eye rim={rim} x={120} c={eye} />{openMouth}</>;
    case "calm":
      return <>{b(80, -1)}{b(120, -1)}{closed(80, false)}{closed(120, false)}{smile(7, 4)}</>;
    case "wink":
      return <>{b(80)}{b(120, 2)}<Eye rim={rim} x={80} c={eye} />{closed(120)}<path d="M90 116Q101 123 111 113" stroke={LIP} strokeWidth="3" strokeLinecap="round" fill="none" /></>;
    case "surprised":
      return <>{b(80, 5)}{b(120, 5)}<Eye rim={rim} x={80} c={eye} big /><Eye rim={rim} x={120} c={eye} big /><ellipse cx="100" cy="119" rx="4.6" ry="5.6" fill="#5e1f2d" /></>;
    case "cool":
      return <>{b(80, -2, 1)}{b(120, -2, -1)}<Eye rim={rim} x={80} c={eye} /><Eye rim={rim} x={120} c={eye} />{[80, 120].map((x) => <path key={x} d={`M${x - 7.5} 85H${x + 7.5}V93.5Q${x} 91 ${x - 7.5} 93.5Z`} fill={skin} />)}{[80, 120].map((x) => <path key={`l${x}`} d={`M${x - 6.5} 93.3Q${x} 91 ${x + 6.5} 93.3`} stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />)}<path d="M92 117Q103 120 110 112" stroke={LIP} strokeWidth="3" strokeLinecap="round" fill="none" /></>;
    case "face-blush":
      return <>{b(80, 1, -2)}{b(120, 1, 2)}<Eye rim={rim} x={80} y={96} c={eye} /><Eye rim={rim} x={120} y={96} c={eye} /><ellipse cx="70" cy="110" rx="9" ry="5" fill="#ff7a8a" opacity=".5" /><ellipse cx="130" cy="110" rx="9" ry="5" fill="#ff7a8a" opacity=".5" />{smile(5, 3, 116)}</>;
    case "face-tongue":
      return <>{b(80, 2)}{b(120)}<Eye rim={rim} x={80} c={eye} /><path d="M114 89L125 94L114 99" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />{smile(10, 5, 114)}<path d="M95 118Q95 128 101 128Q107 128 107 118Z" fill="#e2727e" /><path d="M101 119V125" stroke="#c4566a" strokeWidth="1.5" strokeLinecap="round" /></>;
    case "face-side":
      return <>{b(80, -1, 2)}{b(120, 2, -1)}{[80, 120].map((x) => <g key={x}><ellipse cx={x} cy="94" rx="6.8" ry="5.6" fill="#fff" /><circle cx={x + 3.2} cy="94.5" r="3.8" fill={eye} /><circle cx={x + 4.2} cy="93" r="1.2" fill="#fff" /></g>)}<path d="M93 117Q97 115 100 117Q103 119 107 117" stroke={LIP} strokeWidth="3" strokeLinecap="round" fill="none" /></>;
    case "face-focused":
      return <><path d="M72 80L88 85" stroke={browC} strokeWidth="3.4" strokeLinecap="round" /><path d="M128 80L112 85" stroke={browC} strokeWidth="3.4" strokeLinecap="round" /><Eye rim={rim} x={80} y={95} c={eye} /><Eye rim={rim} x={120} y={95} c={eye} /><path d="M93 117Q100 114.5 107 117" stroke={LIP} strokeWidth="3" strokeLinecap="round" fill="none" /></>;
    case "face-starry":
      return <>{b(80, 4)}{b(120, 4)}<Star x={80} y={94} r={9} fill="#ffc83d" /><Star x={120} y={94} r={9} fill="#ffc83d" /><circle cx="82" cy="91" r="1.8" fill="#fff" /><circle cx="122" cy="91" r="1.8" fill="#fff" />{openMouth}</>;
    default:
      return <>{b(80)}{b(120)}<Eye rim={rim} x={80} c={eye} /><Eye rim={rim} x={120} c={eye} />{smile()}</>;
  }
}

/* --------------------------------------------------------------- outfit */

function Outfit({ id, c, uid }: { id: string; c: string; uid: string }) {
  const d = dark(c, 0.22);
  const l = light(c, 0.3);
  const crew = (stroke: string, w = 4.5) => <path d="M80 149C86 159 114 159 120 149" stroke={stroke} strokeWidth={w} fill="none" strokeLinecap="round" />;
  const body = (fill: string) => <path d={BODY} fill={fill} />;
  const sheen = <path d={BODY} fill={`url(#${uid}sheen)`} />;
  const sleeves = (fill: string) => <><path d="M22 200C22 174 38 158 62 151L58 200Z" fill={fill} /><path d="M178 200C178 174 162 158 138 151L142 200Z" fill={fill} /></>;
  switch (artId(id)) {
    case "hoodie":
      return <>{body(c)}<path d="M70 150C78 160 92 166 100 166C108 166 122 160 130 150C124 156 112 160 100 160C88 160 76 156 70 150Z" fill={d} /><path d="M88 151L100 166L112 151Z" fill={d} /><path d="M93 160L91 182M107 160L109 182" stroke={l} strokeWidth="2.6" strokeLinecap="round" /><circle cx="91" cy="184" r="2.2" fill={l} /><circle cx="109" cy="184" r="2.2" fill={l} /><path d="M66 200C68 188 78 184 100 184C122 184 132 188 134 200" stroke={d} strokeWidth="2.5" fill="none" opacity=".5" />{sheen}</>;
    case "sweater":
      return <>{body(c)}<path d="M80 149C86 160 114 160 120 149" stroke={d} strokeWidth="8" fill="none" strokeLinecap="round" /><path d="M81 150C87 158 113 158 119 150" stroke={l} strokeWidth="1.6" fill="none" opacity=".6" /><path d="M48 168C52 180 52 192 50 200M152 168C148 180 148 192 150 200" stroke={d} strokeWidth="2" opacity=".4" fill="none" />{sheen}</>;
    case "fit-denim":
      return <>{body("#5d82bb")}<path d="M84 150L100 186L116 150Z" fill="#f3efe6" /><path d="M78 148L86 150L98 180L86 176L72 156Z" fill="#4a6da4" /><path d="M122 148L114 150L102 180L114 176L128 156Z" fill="#4a6da4" /><rect x="52" y="172" width="22" height="14" rx="3" fill="none" stroke="#3e5f94" strokeWidth="2" /><rect x="126" y="172" width="22" height="14" rx="3" fill="none" stroke="#3e5f94" strokeWidth="2" /><path d="M40 166C40 180 42 190 44 200M160 166C160 180 158 190 156 200" stroke="#f0c36a" strokeWidth="1.4" strokeDasharray="3 3" fill="none" opacity=".8" />{sheen}</>;
    case "fit-varsity":
      return <>{body("#1f2a4d")}{sleeves("#efe6d2")}<path d="M80 149C86 160 114 160 120 149" stroke="#efe6d2" strokeWidth="7" fill="none" strokeLinecap="round" /><path d="M80 149C86 160 114 160 120 149" stroke="#c2413b" strokeWidth="2" fill="none" strokeLinecap="round" />{[168, 182, 196].map((y) => <circle key={y} cx="100" cy={y} r="2.6" fill="#efe6d2" />)}<text x="70" y="192" fontSize="26" fontWeight="900" fill="#c2413b" stroke="#efe6d2" strokeWidth="2" paintOrder="stroke" fontFamily="system-ui, sans-serif" textAnchor="middle">D</text>{sheen}</>;
    case "fit-puffer":
      return <>{body(c)}{[166, 180, 194].map((y) => <path key={y} d={`M${30 + (y - 160) * 0.1} ${y}C70 ${y + 5} 130 ${y + 5} ${170 - (y - 160) * 0.1} ${y}`} stroke={d} strokeWidth="2.4" fill="none" opacity=".55" />)}<path d="M74 152C74 136 126 136 126 152L124 162C112 155 88 155 76 162Z" fill={l} /><path d="M100 158V200" stroke={d} strokeWidth="2.4" />{sheen}</>;
    case "fit-turtleneck":
      return <>{body(c)}<path d="M84 124H116V152C110 160 90 160 84 152Z" fill={c} /><path d="M84 124H116V130H84Z" fill={d} opacity=".5" />{[136, 144].map((y) => <path key={y} d={`M86 ${y}C94 ${y + 3} 106 ${y + 3} 114 ${y}`} stroke={d} strokeWidth="1.8" fill="none" opacity=".5" />)}{sheen}</>;
    case "fit-overalls":
      return <>{body(c)}{crew(d)}<path d="M68 200L71 166H129L132 200Z" fill="#4d74b0" /><path d="M75 168L66 150M125 168L134 150" stroke="#4d74b0" strokeWidth="8" strokeLinecap="round" /><circle cx="75" cy="168" r="3.2" fill="#f5c84c" /><circle cx="125" cy="168" r="3.2" fill="#f5c84c" /><path d="M89 176H111V188C105 192 95 192 89 188Z" fill="none" stroke="#3c5f96" strokeWidth="2" />{sheen}</>;
    case "fit-buttonup":
      return <>{body(c)}<path d="M86 146L100 160L84 168L76 150Z" fill={l} /><path d="M114 146L100 160L116 168L124 150Z" fill={l} /><path d="M100 160V200" stroke={d} strokeWidth="1.8" opacity=".5" />{[172, 186].map((y) => <circle key={y} cx="100" cy={y} r="2" fill={l} />)}{sheen}</>;
    case "fit-blazer":
      return <>{body("#2d3142")}<path d="M86 150L100 192L114 150Z" fill="#f4f4f6" /><path d="M97 156H103L106.5 184L100 192L93.5 184Z" fill={c} /><path d="M84 148L100 194L80 174L72 154Z" fill="#23273a" /><path d="M116 148L100 194L120 174L128 154Z" fill="#23273a" /><path d="M130 172H146" stroke="#f4f4f6" strokeWidth="2.4" strokeLinecap="round" />{sheen}</>;
    case "fit-starry":
      return <>{body("#1d2350")}<path d="M88 151L100 166L112 151Z" fill="#151a40" />{[[46, 176, 4], [70, 192, 3], [132, 170, 3.5], [154, 188, 4.5], [112, 194, 2.6], [58, 160, 2.4]].map(([x, y, r], i) => <Star key={i} x={x} y={y} r={r} fill="#ffe08a" />)}<circle cx="118" cy="178" r="8" fill="#ffe8a8" /><circle cx="122" cy="175" r="7" fill="#1d2350" />{sheen}</>;
    case "fit-astronaut":
      return <>{body("#eef1f6")}<path d="M70 153C70 139 130 139 130 153C121 162 79 162 70 153Z" fill="#c9d1de" /><path d="M72 151C78 145 122 145 128 151" stroke="#aab4c4" strokeWidth="2" fill="none" /><rect x="86" y="170" width="28" height="18" rx="4" fill="#d6dce7" />{[["#ef4444", 93], ["#3b82f6", 100], ["#f59e0b", 107]].map(([f, x]) => <circle key={x} cx={x as number} cy="179" r="2.6" fill={f as string} />)}<circle cx="52" cy="176" r="8" fill="#5b7cf0" /><path d="M48 176L51 179L56.5 172.5" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /><rect x="138" y="168" width="18" height="12" rx="2" fill="#ef4444" /><path d="M138 172H156M138 176H156" stroke="#fff" strokeWidth="1.6" /><path d={BODY} fill={`url(#${uid}sheen)`} /></>;
    case "outfit-labcoat":
      return <>{body("#f7f8fa")}<path d="M84 150L100 184L116 150Z" fill={c} /><path d="M80 148L100 190L78 176L70 154Z" fill="#e5e8ee" /><path d="M120 148L100 190L122 176L130 154Z" fill="#e5e8ee" /><rect x="128" y="176" width="18" height="16" rx="2" fill="none" stroke="#cfd5de" strokeWidth="2" /><path d="M133 178V168M139 178V170" stroke="#3b82f6" strokeWidth="2.6" strokeLinecap="round" /><path d="M139 178V170" stroke="#ef4444" strokeWidth="2.6" strokeLinecap="round" />{sheen}</>;
    case "outfit-smock":
      return <>{body("#e9d9bf")}{crew("#cdb78f")}<path d="M90 156L86 176M110 156L114 176" stroke="#cdb78f" strokeWidth="2.2" strokeLinecap="round" />{[["#ef4444", 56, 178, 5], ["#3b82f6", 136, 170, 4], ["#22c55e", 120, 192, 4.5], ["#f59e0b", 72, 194, 3.5], ["#ec4899", 150, 190, 3]].map(([f, x, y, r], i) => <g key={i}><circle cx={x as number} cy={y as number} r={r as number} fill={f as string} /><circle cx={(x as number) + (r as number)} cy={(y as number) + 2} r={(r as number) * 0.45} fill={f as string} /></g>)}{sheen}</>;
    case "outfit-mathtee":
      return <>{body(c)}{crew(d)}<text x="100" y="192" fontSize="30" fontWeight="800" fill={l} fontFamily="ui-serif, Georgia, serif" textAnchor="middle">π</text>{sheen}</>;
    case "outfit-cardigan":
      return <>{body(c)}<path d="M84 150L100 200L116 150Z" fill={l} />{crew(dark(l, 0.15), 3)}<path d="M84 150L100 200M116 150L100 200" stroke={d} strokeWidth="3" />{[164, 178, 192].map((y) => <g key={y}><circle cx={100 - (200 - y) * 0.3 - 4} cy={y} r="2.2" fill={d} /></g>)}{sheen}</>;
    case "outfit-jersey":
      return <>{body(c)}{sleeves(l)}<path d="M84 149L100 164L116 149" stroke="#fff" strokeWidth="4" fill="none" strokeLinejoin="round" /><text x="100" y="194" fontSize="24" fontWeight="900" fill="#fff" stroke={d} strokeWidth="2" paintOrder="stroke" fontFamily="system-ui, sans-serif" textAnchor="middle">07</text>{sheen}</>;
    case "fit-holiday":
      return <>{body("#b8262f")}<path d="M80 149C86 160 114 160 120 149" stroke="#1f7a4d" strokeWidth="7" fill="none" strokeLinecap="round" /><path d={`M30 178${Array.from({ length: 14 }, (_, i) => `L${36 + i * 10} ${i % 2 ? 178 : 170}`).join("")}`} stroke="#fff" strokeWidth="2.6" fill="none" strokeLinejoin="round" />{[46, 72, 100, 128, 154].map((x, i) => i % 2 ? <path key={x} d={`M${x} 184L${x + 6} 196H${x - 6}Z`} fill="#1f7a4d" /> : <g key={x}>{[0, 60, 120].map((a) => <path key={a} d={`M${x - 5} 190H${x + 5}`} stroke="#fff" strokeWidth="1.8" strokeLinecap="round" transform={`rotate(${a} ${x} 190)`} />)}</g>)}<path d="M30 200H170" stroke="#1f7a4d" strokeWidth="6" />{sheen}</>;
    case "fit-peacoat":
      return <>{body("#b98a5a")}<path d="M80 148L100 196L76 176L68 156Z" fill="#a37548" /><path d="M120 148L100 196L124 176L132 156Z" fill="#a37548" />{[172, 186].map((y) => <g key={y}><circle cx="88" cy={y} r="2.6" fill="#4b3424" /><circle cx="112" cy={y} r="2.6" fill="#4b3424" /></g>)}<path d="M74 146C80 162 120 162 126 146L127 158C117 170 83 170 73 158Z" fill="#c2413b" /><path d="M106 160L118 198L104 199L97 164Z" fill="#a8342f" /><path d="M108 172L112 188" stroke="#f3d6a6" strokeWidth="1.6" opacity=".7" />{sheen}</>;
    case "fit-finals":
      return <>{body("#2b2d36")}<path d="M88 151L100 166L112 151Z" fill="#1f2028" /><text x="100" y="190" fontSize="22" fontWeight="900" fill="#f5b544" fontFamily="system-ui, sans-serif" textAnchor="middle" letterSpacing="1">A+</text><path d="M60 196C72 198 128 198 140 196" stroke="#f5b544" strokeWidth="1.6" opacity=".6" />{sheen}</>;
    case "fit-sequin":
      return <>{body("#d9b45a")}{crew("#b8923e", 3)}{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={34 + ((i * 37) % 132)} cy={158 + ((i * 53) % 42)} r={i % 3 ? 1.6 : 2.4} fill={i % 4 ? "#fff3c4" : "#e9e1ff"} opacity=".85" />)}{sheen}</>;
    default: // tee
      return <>{body(c)}{crew(d)}<path d="M46 170C50 184 50 194 48 200M154 170C150 184 150 194 152 200" stroke={d} strokeWidth="2" opacity=".35" fill="none" />{sheen}</>;
  }
}

/** Outfits with a hood that sits behind the neck, and its color ("c" = the outfit color). */
const HOODED: Record<string, string> = { hoodie: "c", "fit-starry": "#1d2350", "fit-finals": "#2b2d36" };

/* ----------------------------------------------------------------- hats */

function Hat({ id }: { id: string }) {
  switch (artId(id)) {
    case "hat-beanie":
      return <><path d="M52 78C50 44 72 24 100 24C128 24 150 44 148 78Z" fill="#e0574f" /><path d="M47 74H153V90C120 83 80 83 47 90Z" fill="#c24038" />{[58, 70, 82, 94, 106, 118, 130, 142].map((x) => <path key={x} d={`M${x} 76V88`} stroke="#a8352e" strokeWidth="2" strokeLinecap="round" />)}<circle cx="100" cy="20" r="10" fill="#f6f0e6" /><path d="M70 40C82 32 100 30 114 32" stroke="#f08a80" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".6" /></>;
    case "hat-cap":
      return <><path d="M52 76C52 44 74 28 100 28C126 28 148 44 148 76Z" fill="#2f6fd6" /><path d="M48 72C80 62 140 64 170 80C152 88 110 84 48 80Z" fill="#1f56b0" /><circle cx="100" cy="29" r="3.4" fill="#1f56b0" /><path d="M100 30V74" stroke="#2860c0" strokeWidth="2" /><path d="M66 46C78 36 96 34 108 36" stroke="#5c8ff0" strokeWidth="3" fill="none" strokeLinecap="round" /></>;
    case "hat-bucket":
      return <><path d="M60 66C60 40 78 28 100 28C122 28 140 40 140 66Z" fill="#6fae5a" /><path d="M40 78C48 60 152 60 160 78C150 88 50 88 40 78Z" fill="#5b9748" /><path d="M60 64H140" stroke="#4c7f3c" strokeWidth="5" /></>;
    case "hat-flowers":
      return <><path d="M54 66C66 50 134 50 146 66" stroke="#5b9748" strokeWidth="4" fill="none" strokeLinecap="round" />{[[58, 64, "#f9a8d4"], [72, 54, "#fde68a"], [88, 49, "#fff"], [104, 48, "#f9a8d4"], [120, 50, "#c4b5fd"], [134, 56, "#fde68a"], [145, 66, "#fff"]].map(([x, y, p], i) => <Flower key={i} x={x as number} y={y as number} petal={p as string} core={i % 2 ? "#f59e0b" : "#fbbf24"} r={6} />)}</>;
    case "hat-headphones":
      return <><path d="M47 98C44 36 156 36 153 98" stroke="#2c2f3a" strokeWidth="9" fill="none" strokeLinecap="round" /><path d="M54 46C70 34 130 34 146 46" stroke="#4a4f5e" strokeWidth="3" fill="none" strokeLinecap="round" />{[38, 144].map((x) => <g key={x}><rect x={x} y="80" width="18" height="32" rx="8" fill="#e85d75" /><rect x={x === 38 ? x + 10 : x} y="84" width="8" height="24" rx="4" fill="#2c2f3a" /></g>)}</>;
    case "hat-santa":
      return <><path d="M52 76C54 42 76 26 104 26C134 26 152 52 162 98L150 100C144 74 136 62 128 58C138 66 146 72 148 76Z" fill="#d8343f" /><path d="M82 34C94 28 110 28 120 32" stroke="#ef6a72" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".6" /><path d="M45 70Q100 62 155 70V86Q100 78 45 86Z" fill="#fbf7f2" /><circle cx="156" cy="102" r="10" fill="#fbf7f2" /></>;
    case "hat-wizard":
      return <><path d="M58 72L108 2L144 72Z" fill="#5b46c9" /><path d="M108 2L144 72H126Z" fill="#4a37ad" /><Star x={96} y={40} r={6} fill="#ffd86b" /><Star x={118} y={56} r={4} fill="#ffd86b" /><circle cx="110" cy="24" r="2" fill="#ffd86b" /><path d="M34 76C58 60 142 60 166 76C142 88 58 88 34 76Z" fill="#4a37ad" /><path d="M60 70C86 64 118 64 142 70" stroke="#ffd86b" strokeWidth="3" fill="none" /></>;
    case "hat-catears":
      return <><path d="M54 72C60 42 140 42 146 72" stroke="#2c2f3a" strokeWidth="5" fill="none" strokeLinecap="round" />{[0, 1].map((k) => { const e = <g key={k}><path d="M58 58L62 24L88 44Z" fill="#2c2f3a" /><path d="M64 51L66 33L80 45Z" fill="#f9a8c4" /></g>; return k ? mirror(e, "m") : e; })}</>;
    case "hat-bandana":
      return <><path d="M50 76C50 44 72 30 100 30C128 30 150 44 150 76C120 66 80 66 50 76Z" fill="#d6453d" />{[[70, 50], [90, 42], [112, 44], [130, 54], [80, 64], [104, 58], [124, 66]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#fff" opacity=".85" />)}<path d="M148 70L164 64L160 80Z" fill="#c03a33" /><path d="M148 72L162 86L152 88Z" fill="#c03a33" /></>;
    case "hat-gradcap":
      return <><path d="M64 60V78C84 86 116 86 136 78V60Z" fill="#2f333d" /><path d="M28 54L100 30L172 54L100 78Z" fill="#23262f" /><path d="M100 54L150 60V88" stroke="#f5c84c" strokeWidth="2.4" fill="none" /><path d="M146 86L154 86L156 100L144 100Z" fill="#f5c84c" /><circle cx="100" cy="54" r="3" fill="#f5c84c" /></>;
    case "hat-crown":
      return <><path d="M58 58L68 24L86 44L100 16L114 44L132 24L142 58Z" fill="#f2bd38" /><path d="M100 16L114 44L132 24L142 58H120Z" fill="#dc9f1e" /><rect x="56" y="52" width="88" height="14" rx="5" fill="#e3a823" />{[[76, "#ef4444"], [100, "#3b82f6"], [124, "#22c55e"]].map(([x, f]) => <circle key={x} cx={x as number} cy="59" r="4" fill={f as string} />)}{[68, 100, 132].map((x, i) => <circle key={x} cx={x} cy={i === 1 ? 16 : 24} r="3.4" fill="#fff3c4" />)}</>;
    case "hat-halo":
      return <><ellipse cx="100" cy="22" rx="38" ry="10" fill="#ffe9a3" opacity=".35" /><ellipse cx="100" cy="22" rx="32" ry="8" stroke="#ffd34d" strokeWidth="5" fill="none" /><ellipse cx="100" cy="20" rx="32" ry="8" stroke="#fff6cf" strokeWidth="1.6" fill="none" opacity=".8" /></>;
    case "hat-beret":
      return <><path d="M50 64C42 40 80 24 114 28C144 32 160 46 152 62C122 72 80 72 50 64Z" fill="#c2413b" /><path d="M112 28L116 18" stroke="#a8342f" strokeWidth="4" strokeLinecap="round" /><path d="M56 60C86 66 124 66 148 58" stroke="#a8342f" strokeWidth="3" fill="none" /></>;
    case "hat-earmuffs":
      return <><path d="M48 96C44 30 156 30 152 96" stroke="#f3f4f6" strokeWidth="6" fill="none" strokeLinecap="round" />{[50, 150].map((x) => <g key={x}>{bumps(x, 96, 8, 8, 0, 330, 12, 6, "#f9c5d4", `e${x}`)}<circle cx={x} cy="96" r="11" fill="#fbd5e0" /></g>)}</>;
    case "hat-antlers":
      return <><path d="M54 72C60 44 140 44 146 72" stroke="#8b5a3c" strokeWidth="5" fill="none" strokeLinecap="round" />{[0, 1].map((k) => { const e = <g key={k} stroke="#9a6a46" strokeWidth="6" strokeLinecap="round" fill="none"><path d="M70 52C66 36 60 26 50 16" /><path d="M64 34L48 32" /><path d="M58 26L60 12" /></g>; return k ? mirror(e, "m") : e; })}<circle cx="100" cy="112" r="0" /></>;
    case "hat-party":
      return <g transform="translate(0 6) rotate(12 100 40)"><path d="M78 46L100 -2L122 46Z" fill="#8b5cf6" /><path d="M86 30L114 30L118 38L82 38Z" fill="#f5c84c" /><path d="M93 14L107 14L110 22L90 22Z" fill="#ec4899" /><circle cx="100" cy="-2" r="6" fill="#f5c84c" /><path d="M76 46Q100 52 124 46" stroke="#f5c84c" strokeWidth="3" fill="none" /></g>;
    default:
      return null;
  }
}

/* -------------------------------------------------------------- glasses */

function Glasses({ id }: { id: string }) {
  const arms = (c: string, w = 3) => <path d="M66 92L55 90M134 92L145 90" stroke={c} strokeWidth={w} strokeLinecap="round" />;
  switch (artId(id)) {
    case "acc-roundglasses":
      return <>{[80, 120].map((x) => <circle key={x} cx={x} cy="94" r="12" fill="#fff" fillOpacity=".14" stroke="#2c2f3a" strokeWidth="3" />)}<path d="M92 92Q100 88 108 92" stroke="#2c2f3a" strokeWidth="3" fill="none" />{arms("#2c2f3a")}</>;
    case "acc-wayfarers":
      return <>{[66, 106].map((x) => <rect key={x} x={x} y="84" width="28" height="20" rx="6" fill="#fff" fillOpacity=".12" stroke="#1f2230" strokeWidth="3.6" />)}<path d="M94 90H106" stroke="#1f2230" strokeWidth="3.6" />{arms("#1f2230", 3.6)}</>;
    case "acc-sunglasses":
      return <>{[66, 106].map((x) => <path key={x} d={`M${x} 86H${x + 28}V96C${x + 28} 104 ${x + 20} 107 ${x + 14} 107C${x + 7} 107 ${x} 103 ${x} 96Z`} fill="#1d1f2b" />)}{[72, 112].map((x) => <path key={x} d={`M${x} 90L${x + 8} 90`} stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".55" />)}<path d="M94 89H106" stroke="#1d1f2b" strokeWidth="3.4" />{arms("#1d1f2b", 3.4)}</>;
    case "acc-prescription":
      return <>{[66, 106].map((x) => <path key={x} d={`M${x} 94H${x + 28}C${x + 28} 102 ${x + 22} 106 ${x + 14} 106C${x + 6} 106 ${x} 102 ${x} 94Z`} fill="none" stroke="#b08a3c" strokeWidth="2.4" />)}<path d="M94 94H106" stroke="#b08a3c" strokeWidth="2.4" />{arms("#b08a3c", 2.4)}</>;
    case "acc-kurt":
      return <>{[79, 121].map((x) => <circle key={x} cx={x} cy="95" r="15" fill="#fff" fillOpacity=".12" stroke="#8a5a3b" strokeWidth="3.6" />)}<path d="M94 92Q100 89 106 92" stroke="#8a5a3b" strokeWidth="3.4" fill="none" /></>;
    case "acc-goggles":
      return <><path d="M50 94H150" stroke="#2f7a6a" strokeWidth="7" strokeLinecap="round" />{[64, 104].map((x) => <rect key={x} x={x} y="82" width="32" height="24" rx="10" fill="#bfeee6" fillOpacity=".55" stroke="#2f7a6a" strokeWidth="3.4" />)}{[70, 110].map((x) => <path key={x} d={`M${x} 88L${x + 6} 88`} stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".7" />)}</>;
    case "acc-starshades":
      return <>{[80, 120].map((x) => <Star key={x} x={x} y={94} r={15} fill="#ec4899" />)}<path d="M93 92H107" stroke="#be185d" strokeWidth="3" />{[76, 116].map((x) => <circle key={x} cx={x} cy="90" r="2.4" fill="#fff" opacity=".6" />)}</>;
    case "acc-heartshades":
      return <>{[80, 120].map((x) => <path key={x} d={`M${x} 106C${x - 18} 96 ${x - 14} 82 ${x - 6} 84C${x - 2} 85 ${x} 88 ${x} 90C${x} 88 ${x + 2} 85 ${x + 6} 84C${x + 14} 82 ${x + 18} 96 ${x} 106Z`} fill="#ef4444" />)}<path d="M92 92H108" stroke="#b91c1c" strokeWidth="3" />{arms("#b91c1c")}</>;
    default:
      return null;
  }
}

/* --------------------------------------------------------------- extras */

function Extra({ id, skin, hair }: { id: string; skin: string; hair: string }) {
  const sd = dark(skin, 0.3);
  switch (artId(id)) {
    case "acc-freckles":
      return <>{[[68, 106], [74, 109], [70, 112], [126, 106], [132, 109], [128, 112]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill={sd} />)}</>;
    case "acc-blush":
      return <><ellipse cx="70" cy="110" rx="9" ry="5" fill="#ff7a8a" opacity=".45" /><ellipse cx="130" cy="110" rx="9" ry="5" fill="#ff7a8a" opacity=".45" /></>;
    case "acc-birthmark":
      return <circle cx="126" cy="111" r="1.8" fill={dark(skin, 0.5)} />;
    case "acc-moustache":
      return <path d="M85 111C90 104 97 105 100 109C103 105 110 104 115 111C109 114 104 113 100 111C96 113 91 114 85 111Z" fill={dark(hair, 0.15)} />;
    case "acc-bandaid":
      return <g transform="rotate(-24 128 104)"><rect x="118" y="100" width="20" height="8" rx="4" fill="#f2c79b" /><rect x="125" y="100" width="6" height="8" fill="#e8b384" />{[121, 135].map((x) => <circle key={x} cx={x} cy="104" r=".8" fill="#c99464" />)}</g>;
    case "acc-earrings":
      return <>{[54, 146].map((x) => <circle key={x} cx={x} cy="106" r="3" fill="#f5c84c" />)}</>;
    case "acc-hoops":
      return <>{[54, 146].map((x) => <circle key={x} cx={x} cy="112" r="6.5" fill="none" stroke="#e8b22e" strokeWidth="2.2" />)}</>;
    case "acc-star":
      return <Star x={128} y={56} r={8} fill="#ffcf3d" />;
    case "acc-pencil":
      return <g transform="rotate(-38 150 78)"><rect x="146" y="50" width="8" height="44" rx="1.5" fill="#f5c84c" /><rect x="146" y="50" width="8" height="7" rx="1.5" fill="#f08aa0" /><rect x="146" y="57" width="8" height="3" fill="#c0c6cf" /><path d="M146 94L150 102L154 94Z" fill="#e9cfa6" /><path d="M149 99L150 102L151 99Z" fill="#2c2f3a" /></g>;
    case "acc-paint":
      return <><path d="M66 112C64 106 72 104 76 108C80 104 84 110 80 114C78 118 70 118 66 112Z" fill="#5b7cf0" opacity=".85" /><circle cx="134" cy="104" r="3" fill="#ec4899" opacity=".85" /></>;
    case "acc-pipin":
      return <>{[9, 6.5, 4, 1.8].map((r, i) => <circle key={r} cx="134" cy="176" r={r} fill={i % 2 ? "#fff" : "#ef4444"} />)}</>;
    case "acc-whistle":
      return <><path d="M128 158L134 172L140 158" stroke="#3b82f6" strokeWidth="4" fill="none" /><circle cx="134" cy="178" r="7" fill="#c0c6cf" /><circle cx="134" cy="178" r="4.4" fill="#e5e7eb" /></>;
    case "acc-rosette":
      return <><path d="M92 156L100 174L108 156" stroke="#ef4444" strokeWidth="5" fill="none" /><circle cx="100" cy="182" r="10" fill="#f2bd38" /><circle cx="100" cy="182" r="6.5" fill="#fbd96b" /><text x="100" y="186" fontSize="9" fontWeight="900" fill="#b4801a" textAnchor="middle" fontFamily="system-ui, sans-serif">1</text></>;
    case "acc-snowflake":
      return <g stroke="#ffffff" strokeWidth="2" strokeLinecap="round">{[0, 60, 120].map((a) => <path key={a} d="M128 50V66" transform={`rotate(${a} 128 58)`} />)}</g>;
    default:
      return null;
  }
}

/* ---------------------------------------------------------- background */

function Background({ id, uid }: { id: string; uid: string }) {
  const g = `${uid}bg`;
  const custom = CUSTOM_BACKDROPS[id];
  if (custom) return <><defs><radialGradient id={g} cx=".5" cy=".42" r=".75"><stop stopColor={custom[1]} /><stop offset="1" stopColor={custom[0]} /></radialGradient></defs><rect width="200" height="200" fill={`url(#${g})`} /></>;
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


/** Kept so callers don't change: every piece is framed the same way. */
export const bustFor = (...piece: [part: string, id: string]) => piece.length > 0;

/** A whole character. `bust` frames head and shoulders a little tighter
 * (thumbnails); `round` crops to a circle (profile pictures). */
export function AvatarArt({ config, className, round = false, bust = false, focus }: { config?: Partial<AvatarConfig> | null; className?: string; round?: boolean; bust?: boolean; focus?: "body" }) {
  const uid = useId().replace(/:/g, "");
  const a = useMemo(() => upgradeAvatar(config), [config]);
  const hair = hairFor(artId(a.hair), a.hairColor);
  const skin = a.skin;
  const sd = dark(skin, 0.16);
  const eye = mix(a.eyeColor ?? EYE_COLORS[0], INK, 0.4);
  const browC = dark(a.hairColor, a.hair === "bald" || a.hair === "buzz" ? 0.35 : 0.2);
  // "body" frames the outfit (thumbnails of clothes); bust frames the head.
  const box = focus === "body" ? "18 36 164 164" : bust ? "18 14 164 164" : "0 0 200 200";
  return (
    <svg viewBox={box} className={cn("block", className)} role="img" aria-label="Avatar">
      <defs>
        {round && <clipPath id={`${uid}round`}><circle cx="100" cy={bust ? 96 : 100} r={bust ? 82 : 100} /></clipPath>}
        <linearGradient id={`${uid}sheen`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".1" /></linearGradient>
        <radialGradient id={`${uid}face`} cx=".38" cy=".3" r=".8"><stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".06" /></radialGradient>
      </defs>
      <g clipPath={round ? `url(#${uid}round)` : undefined}>
        <Background id={artId(a.bg)} uid={uid} />
        {hair.back}
        {HOODED[artId(a.outfit)] && <path d="M60 158C56 136 76 126 100 126C124 126 144 136 140 158Z" fill={dark(HOODED[artId(a.outfit)] === "c" ? a.outfitColor : HOODED[artId(a.outfit)], 0.3)} />}
        <path d={NECK} fill={skin} />
        <path d="M87 126C94 136 106 136 113 126V138C106 145 94 145 87 138Z" fill={sd} />
        <Outfit id={a.outfit} c={a.outfitColor} uid={uid} />
        {[54, 146].map((x) => <g key={x}><ellipse cx={x} cy="96" rx="8.5" ry="10.5" fill={skin} /><ellipse cx={x + (x < 100 ? 1.5 : -1.5)} cy="96" rx="4" ry="6" fill={sd} /></g>)}
        <path d={HEAD} fill={skin} />
        <path d={HEAD} fill={`url(#${uid}face)`} />
        <ellipse cx="71" cy="111" rx="7.5" ry="4.2" fill="#ff8c94" opacity=".26" />
        <ellipse cx="129" cy="111" rx="7.5" ry="4.2" fill="#ff8c94" opacity=".26" />
        <Face id={a.face} eye={eye} browC={browC} skin={skin} />
        <path d="M97.5 105Q100 107.6 102.5 105" stroke={dark(skin, 0.32)} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        {hair.front}
        {hair.over}
        {a.acc && <Extra id={a.acc} skin={skin} hair={a.hairColor} />}
        {a.glasses && <Glasses id={a.glasses} />}
        {a.hat && <Hat id={a.hat} />}
      </g>
    </svg>
  );
}
