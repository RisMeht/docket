import type { ReactNode } from "react";

/* Shared drawing kit for scenes. Art is drawn in a 1440x900 space; --u (set
   on .scene-stage) converts scene units to CSS px the way an SVG viewBox
   with "slice" would, so sprites can be positioned outside the SVG and
   animated on the compositor. See scene-background.tsx for the model. */

export const VB_W = 1440;
export const VB_H = 900;
export const VIEWBOX = `0 0 ${VB_W} ${VB_H}`;

export const ux = (x: number) => `calc(50% + ${x - VB_W / 2} * var(--u))`;
export const uy = (y: number) => `calc(50% + ${y - VB_H / 2} * var(--u))`;
export const ulen = (n: number) => `calc(${n} * var(--u))`;

/** Deterministic pseudo-random in [0, 1) so art is identical on server and client. */
export function rand(i: number, seed = 1) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  // Rounded so server and browser agree exactly (Math.sin can differ in
  // the last bits between engines, which caused hydration mismatches).
  return Math.round((x - Math.floor(x)) * 1e6) / 1e6;
}

export function StaticLayer({ children }: { children: ReactNode }) {
  return (
    <svg className="scene-layer" viewBox={VIEWBOX} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {children}
    </svg>
  );
}

export function Stars({ seed, bandHeight }: { seed: number; bandHeight: number }) {
  const stars = Array.from({ length: 36 }, (_, i) => {
    const x = (i * 97 + seed * 149) % VB_W;
    const y = (i * 53 + seed * 71) % bandHeight;
    const r = 0.7 + ((i * 31 + seed) % 10) / 10;
    const duration = 2.4 + ((i * 17) % 10) / 2.2;
    const delay = -((i * 23 + seed) % 12);
    return { x, y, r, duration, delay };
  });
  return (
    <div className="scene-stars" aria-hidden="true">
      {stars.map((s, i) => (
        <span
          key={i}
          className="scene-star-dot"
          style={{
            left: ux(s.x - s.r),
            top: uy(s.y - s.r),
            width: ulen(s.r * 2),
            height: ulen(s.r * 2),
            animationDuration: `${s.duration}s`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/** The sun (or moon) as light, not an object: a wide atmospheric bloom,
 * a tighter halo, and a bright disc whose edge melts into the halo. No
 * outlines or surface details, so it reads like a photo, not clip art.
 * Static; the slow breathing corona is <SunGlow>. */
export function SunBody({ id, cx, cy, r }: { id: string; cx: number; cy: number; r: number }) {
  const bloomId = `${id}-bloom`;
  const haloId = `${id}-halo`;
  const discId = `${id}-disc`;
  return (
    <g>
      <defs>
        <radialGradient id={bloomId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--scene-sun-glow)" stopOpacity="0.5" />
          <stop offset="35%" stopColor="var(--scene-sun-glow)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--scene-sun-glow)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--scene-sun-highlight, #ffffff)" stopOpacity="0.9" />
          <stop offset="40%" stopColor="var(--scene-sun)" stopOpacity="0.45" />
          <stop offset="100%" stopColor="var(--scene-sun)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={discId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--scene-sun-highlight, #ffffff)" />
          <stop offset="62%" stopColor="var(--scene-sun-highlight, #ffffff)" />
          <stop offset="88%" stopColor="var(--scene-sun)" />
          <stop offset="100%" stopColor="var(--scene-sun)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r * 6} fill={`url(#${bloomId})`} />
      <circle cx={cx} cy={cy} r={r * 2.2} fill={`url(#${haloId})`} />
      <circle cx={cx} cy={cy} r={r * 1.06} fill={`url(#${discId})`} />
    </g>
  );
}
