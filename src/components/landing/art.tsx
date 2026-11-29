/*
 * Docket's illustrations: black ink line art with a few flat colours, in
 * one hand (2.5px round strokes, white fills, ink hair). Spot pictures sit
 * on a coloured disc and break out of it a little, like stickers.
 */
import type { SVGProps } from "react";

const INK = "#111111";
const line = { stroke: INK, strokeWidth: 2.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

type P = SVGProps<SVGSVGElement>;

/* ------------------------------------------------------------- characters */

/** A student peeking in from the left, pencil behind her ear. */
export function StudentPeek(props: P) {
  return (
    <svg viewBox="0 0 180 230" fill="none" aria-hidden {...props}>
      {/* shoulders and sweater */}
      <path d="M18 230c2-34 22-58 58-62h34c34 4 54 28 58 62" fill="#4c7eff" {...line} />
      <path d="M72 168c6 14 30 14 38 0" fill="#fff" {...line} />
      {/* neck */}
      <path d="M80 150v20M104 150v20" {...line} />
      {/* hair behind */}
      <path d="M44 92c-6-40 18-70 54-70 34 0 56 26 52 62-2 18-8 30-8 30H52s-6-8-8-22z" fill={INK} />
      {/* bun */}
      <circle cx="97" cy="16" r="15" fill={INK} />
      {/* face */}
      <path d="M58 86c0-26 16-42 38-42s38 16 38 42v12c0 30-18 52-38 52s-38-22-38-52V86z" fill="#fff" {...line} />
      {/* fringe */}
      <path d="M58 88c14-2 30-14 38-30 8 16 22 26 38 28-2-28-18-46-38-46-22 0-38 18-38 48z" fill={INK} />
      {/* ear */}
      <path d="M58 100c-8-2-12 4-10 12 2 6 6 9 11 8" fill="#fff" {...line} />
      {/* pencil behind the ear */}
      <g transform="rotate(-38 44 96)">
        <rect x="18" y="90" width="52" height="11" rx="2" fill="#f5c84b" {...line} />
        <path d="M70 90l12 5.5L70 101" fill="#fff" {...line} />
        <path d="M18 90h-6v11h6" fill="#f2777a" {...line} />
      </g>
      {/* eyes, looking right */}
      <circle cx="90" cy="104" r="3.2" fill={INK} />
      <circle cx="116" cy="104" r="3.2" fill={INK} />
      <path d="M84 94c4-3 9-3 12 0M110 94c4-3 9-3 12 0" {...line} strokeWidth={2} />
      {/* nose and smile */}
      <path d="M104 108c2 6 1 10-4 11" {...line} strokeWidth={2} />
      <path d="M94 128c6 5 15 5 20-1" {...line} />
      {/* cheek */}
      <circle cx="80" cy="120" r="5" fill="#f9b7b0" />
    </svg>
  );
}

/** A raised hand holding up a ticked-off card. */
export function HandWithCheck(props: P) {
  return (
    <svg viewBox="0 0 160 220" fill="none" aria-hidden {...props}>
      {/* sleeve */}
      <path d="M58 220l10-74h44l10 74" fill="#34d399" {...line} />
      <path d="M66 160h48" {...line} />
      {/* hand */}
      <path d="M70 148c-6-14-8-30-6-44 2-10 12-10 14 0l2 14V82c0-9 12-9 13 0v26-34c0-9 12-9 13 0v36-26c0-8 11-8 12 1l1 40c0 18-6 28-12 34" fill="#fff" {...line} />
      <path d="M64 120c-10-8-20-4-18 6 2 8 12 14 18 22" fill="#fff" {...line} />
      {/* the card */}
      <g transform="rotate(8 104 40)">
        <rect x="70" y="8" width="72" height="58" rx="8" fill="#fff" {...line} />
        <rect x="80" y="20" width="16" height="16" rx="4" fill="#34d399" {...line} />
        <path d="M83.5 28l3.5 3.5 6-7" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M104 24h28M104 32h18M80 50h50" {...line} strokeWidth={2} />
      </g>
    </svg>
  );
}

/** A student at a desk under a lamp, with a laptop and a stack of books. */
export function DeskScene(props: P) {
  return (
    <svg viewBox="0 0 420 260" fill="none" aria-hidden {...props}>
      {/* lamp */}
      <path d="M330 200l-30-90 34-38" {...line} />
      <path d="M318 62l40 26-26 22z" fill="#f5c84b" {...line} />
      <path d="M296 200h50" {...line} />
      <path d="M352 112c10 6 18 14 22 24" stroke="#f5c84b" strokeWidth={3} strokeLinecap="round" />
      {/* books */}
      <rect x="40" y="168" width="96" height="16" rx="3" fill="#f2777a" {...line} />
      <rect x="48" y="152" width="84" height="16" rx="3" fill="#4c7eff" {...line} />
      <rect x="44" y="136" width="90" height="16" rx="3" fill="#f5c84b" {...line} />
      {/* person: hair, head, body */}
      <path d="M170 92c-4-30 14-52 40-52 24 0 40 20 38 46l-4 22h-70z" fill={INK} />
      <path d="M180 92c0-20 12-32 28-32s28 12 28 32v8c0 22-12 38-28 38s-28-16-28-38z" fill="#fff" {...line} />
      <path d="M180 92c12 0 24-8 30-20 6 12 16 18 26 20-2-20-12-32-28-32-16 0-28 12-28 32z" fill={INK} />
      <path d="M200 110c3 2 6 2 8 0M220 110c3 2 6 2 8 0" {...line} strokeWidth={2} />
      <path d="M206 126c5 3 10 3 14 0" {...line} strokeWidth={2} />
      <path d="M156 200c2-32 22-52 52-56 30 4 50 24 52 56" fill="#34d399" {...line} />
      {/* laptop */}
      <path d="M186 200l10-48h80l-10 48z" fill="#fff" {...line} />
      <path d="M220 168l8 8 16-16" stroke="#4c7eff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      {/* desk */}
      <path d="M20 200h380" {...line} strokeWidth={3} />
      <path d="M50 200v52M370 200v52" {...line} />
      {/* mug */}
      <path d="M150 174h24v26h-24z" fill="#fff" {...line} />
      <path d="M174 180c8 0 8 14 0 14" {...line} />
      <path d="M158 164c-2-4 2-6 0-10M166 164c-2-4 2-6 0-10" {...line} strokeWidth={2} />
    </svg>
  );
}

/* --------------------------------------------------------------- doodles */

export function PaperPlane(props: P) {
  return (
    <svg viewBox="0 0 160 90" fill="none" aria-hidden {...props}>
      <path d="M4 78c30-6 52-18 70-38" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeDasharray="2 7" />
      <path d="M84 30l70-24-34 66-14-24z" fill="#fff" {...line} />
      <path d="M106 48l48-42" {...line} />
      <path d="M106 48l-2 22 16-12" fill="#4c7eff" {...line} />
    </svg>
  );
}

export function Sparkle({ color = "#f5c84b", ...props }: P & { color?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden {...props}>
      <path d="M20 3c2 10 7 15 17 17-10 2-15 7-17 17-2-10-7-15-17-17 10-2 15-7 17-17z" fill={color} {...line} />
    </svg>
  );
}

/** A hand-drawn underline. */
export function Squiggle({ color = "#34d399", ...props }: P & { color?: string }) {
  return (
    <svg viewBox="0 0 200 20" fill="none" preserveAspectRatio="none" aria-hidden {...props}>
      <path d="M4 14c26-10 44-10 64-2s40 6 62-4 46-6 66 2" stroke={color} strokeWidth={5} strokeLinecap="round" />
    </svg>
  );
}

/* --------------------------------------------------------- spot pictures */

/** A coloured disc with a drawn object breaking out of it. */
function Spot({ bg, children, ...props }: P & { bg: string }) {
  return (
    <svg viewBox="0 0 72 72" fill="none" aria-hidden {...props}>
      <circle cx="36" cy="38" r="28" fill={bg} {...line} />
      {children}
    </svg>
  );
}

export function SpotChecklist(props: P) {
  return (
    <Spot bg="#4c7eff" {...props}>
      <rect x="22" y="14" width="30" height="40" rx="4" fill="#fff" {...line} />
      <rect x="30" y="10" width="14" height="8" rx="3" fill="#f5c84b" {...line} />
      <path d="M28 27l3 3 5-6M28 38l3 3 5-6" {...line} strokeWidth={2.2} />
      <path d="M40 28h7M40 39h7M28 48h18" {...line} strokeWidth={2.2} />
    </Spot>
  );
}

export function SpotUpload(props: P) {
  return (
    <Spot bg="#f5c84b" {...props}>
      <path d="M22 10h20l10 10v34H22z" fill="#fff" {...line} />
      <path d="M42 10v10h10" {...line} />
      <path d="M37 46V28m-7 7l7-7 7 7" {...line} />
    </Spot>
  );
}

export function SpotMail(props: P) {
  return (
    <Spot bg="#f2777a" {...props}>
      <rect x="14" y="22" width="44" height="30" rx="4" fill="#fff" {...line} />
      <path d="M15 24l21 16 21-16" {...line} />
      <circle cx="56" cy="20" r="7" fill="#4c7eff" {...line} />
    </Spot>
  );
}

export function SpotAsk(props: P) {
  return (
    <Spot bg="#22b8cf" {...props}>
      <path d="M14 22c0-5 4-8 9-8h26c5 0 9 3 9 8v16c0 5-4 8-9 8H32l-10 9v-9h1c-5 0-9-3-9-8z" fill="#fff" {...line} />
      <path d="M36 22c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z" fill="#f5c84b" {...line} strokeWidth={2} />
    </Spot>
  );
}

export function SpotMoon(props: P) {
  return (
    <Spot bg="#1f2a44" {...props}>
      <path d="M44 18a18 18 0 1 0 12 30A15 15 0 0 1 44 18z" fill="#f5c84b" {...line} />
      <path d="M50 14h6l-6 6h6M58 24h4l-4 4h4" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Spot>
  );
}

export function SpotGrade(props: P) {
  return (
    <Spot bg="#34d399" {...props}>
      <path d="M20 12h32v44H20z" fill="#fff" {...line} />
      <path d="M26 22h16M26 30h20M26 38h12" {...line} strokeWidth={2.2} />
      <ellipse cx="44" cy="46" rx="12" ry="9" fill="#fff" stroke="#f2777a" strokeWidth={2.5} />
      <path d="M38 50l3-8 3 8M39 48h4M48 43v6M45 46h6" stroke="#f2777a" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Spot>
  );
}

export function SpotPalette(props: P) {
  return (
    <Spot bg="#f9b7b0" {...props}>
      <path d="M36 12c14 0 24 10 24 22 0 8-6 10-11 9-4-1-7 2-6 6 1 6-3 10-9 9-13-2-22-12-22-24 0-12 10-22 24-22z" fill="#fff" {...line} />
      <circle cx="26" cy="30" r="4" fill="#4c7eff" {...line} strokeWidth={2} />
      <circle cx="36" cy="22" r="4" fill="#f5c84b" {...line} strokeWidth={2} />
      <circle cx="47" cy="27" r="4" fill="#34d399" {...line} strokeWidth={2} />
      <circle cx="27" cy="42" r="4" fill="#f2777a" {...line} strokeWidth={2} />
    </Spot>
  );
}

export function SpotPlug(props: P) {
  return (
    <Spot bg="#4c7eff" {...props}>
      <path d="M26 12v10M42 12v10" {...line} />
      <path d="M20 22h28v10c0 8-6 14-14 14s-14-6-14-14z" fill="#fff" {...line} />
      <path d="M34 46v8c0 6 6 8 12 6" {...line} />
    </Spot>
  );
}

export function SpotEyes(props: P) {
  return (
    <Spot bg="#f5c84b" {...props}>
      <ellipse cx="26" cy="36" rx="10" ry="12" fill="#fff" {...line} />
      <ellipse cx="46" cy="36" rx="10" ry="12" fill="#fff" {...line} />
      <circle cx="29" cy="38" r="4" fill={INK} />
      <circle cx="49" cy="38" r="4" fill={INK} />
    </Spot>
  );
}

export function SpotPencil(props: P) {
  return (
    <Spot bg="#34d399" {...props}>
      <g transform="rotate(-40 36 36)">
        <rect x="14" y="30" width="38" height="12" rx="2" fill="#f5c84b" {...line} />
        <path d="M52 30l12 6-12 6z" fill="#fff" {...line} />
        <path d="M14 30H8v12h6" fill="#f2777a" {...line} />
      </g>
    </Spot>
  );
}

/** Two speech bubbles: a question, and a quick answer. */
export function QuestionBubbles(props: P) {
  return (
    <svg viewBox="0 0 240 180" fill="none" aria-hidden {...props}>
      <path d="M20 30c0-10 8-18 18-18h96c10 0 18 8 18 18v54c0 10-8 18-18 18H70l-28 24v-24h-4c-10 0-18-8-18-18z" fill="#fff" {...line} />
      <path d="M68 46c0-12 10-20 22-20s20 8 20 18c0 14-18 14-18 28" stroke="#f2777a" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="92" cy="88" r="4.5" fill="#f2777a" />
      <path d="M128 92c0-9 7-16 16-16h64c9 0 16 7 16 16v34c0 9-7 16-16 16h-6v20l-22-20h-36c-9 0-16-7-16-16z" fill="#34d399" {...line} />
      <path d="M160 110l9 9 18-18" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
