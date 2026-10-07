import { VB_W, VB_H, StaticLayer, rand } from "@/components/scenes/kit";

/*
 * Layered-landscape kit (poster style). A scene is a stack of ridgelines,
 * far to near. Each layer is a seeded, smooth (or sharp, for peaks) line
 * filled with a vertical gradient, and colors step from the hazy horizon
 * to the dark foreground: atmospheric perspective, which is what makes it
 * read as depth rather than clip art. Everything here is static SVG drawn
 * once; motion stays in the scene's own sprites (see scene-background.tsx).
 *
 * Colors come from CSS variables so light/dark palettes live in
 * globals.css: --land-1 (farthest) … --land-6 (nearest), --land-snow,
 * --land-haze.
 */

export type Ridge = {
  /** Average height of the line, in scene units (0 top, 900 bottom). */
  y: number;
  /** How far it rises and falls. */
  amp: number;
  seed: number;
  /** Sharp peaks (mountains) instead of rolling hills. */
  sharp?: boolean;
  /** Feature width: bigger = broader hills. */
  scale?: number;
  /** CSS color for the layer (usually var(--land-N)). */
  color: string;
  /** Pines along the top edge: their height in scene units. */
  pines?: number;
  /** Snow above this y (mountains). */
  snowLine?: number;
  /** A haze band rising from this layer's base, to separate it from the next. */
  haze?: number;
  /** No rim light / sun wash on this layer (e.g. a backlit foreground). */
  flat?: boolean;
  /** Soft rock strata across the face (mountains, cliffs). */
  strata?: boolean;
  /** Optional extra silhouettes on the ridge (palms, ferns, flowers). */
  extra?: (at: (x: number) => number) => React.ReactNode;
};

/** Height of a ridge at x. */
export function ridgeAt(r: Ridge) {
  const s = r.scale ?? 1;
  const p = [rand(r.seed, 1) * 6.28, rand(r.seed, 2) * 6.28, rand(r.seed, 3) * 6.28, rand(r.seed, 4) * 6.28];
  return (x: number) => {
    const t = x / (260 * s);
    if (r.sharp) {
      // Ridged noise: sharp crests, soft valleys.
      const n = 0.62 * (1 - Math.abs(Math.sin(t * 0.9 + p[0]))) ** 1.6 + 0.28 * (1 - Math.abs(Math.sin(t * 2.1 + p[1]))) ** 2 + 0.1 * Math.sin(t * 5.3 + p[2]);
      return Math.round((r.y - r.amp * (n - 0.35) * 1.8) * 10) / 10;
    }
    const n = 0.55 * Math.sin(t * 0.8 + p[0]) + 0.28 * Math.sin(t * 1.9 + p[1]) + 0.12 * Math.sin(t * 4.1 + p[2]) + 0.05 * Math.sin(t * 9 + p[3]);
    return Math.round((r.y - r.amp * n) * 10) / 10;
  };
}

function crestPath(at: (x: number) => number, step = 8) {
  let d = `M-20,${at(-20).toFixed(1)}`;
  for (let x = -20; x <= VB_W + 20; x += step) d += ` L${x},${at(x).toFixed(1)}`;
  return d;
}

function linePath(at: (x: number) => number, step = 8) {
  let d = `M-20,${VB_H + 20} L-20,${at(-20).toFixed(1)}`;
  for (let x = -20; x <= VB_W + 20; x += step) d += ` L${x},${at(x).toFixed(1)}`;
  return `${d} L${VB_W + 20},${VB_H + 20} Z`;
}

/** Narrow pine silhouettes standing on the ridge, varied in height. */
/** Coordinates rounded to 0.1 so server and browser render identical
 * strings (Math.sin can differ in the last bits between engines, which
 * caused a hydration mismatch). */
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Narrow pine silhouettes standing on the ridge, varied in height. */
function pinesPath(at: (x: number) => number, height: number, seed: number) {
  const parts: string[] = [];
  let x = -20;
  let i = 0;
  while (x < VB_W + 20) {
    const h = height * (0.55 + rand(i, seed + 7) * 0.7);
    const w = h * (0.26 + rand(i, seed + 9) * 0.1);
    const base = at(x) + 4;
    // Three stacked tiers, slightly ragged, read as a conifer at any size.
    const pts: [number, number][] = [
      [x - w / 2, base], [x - w * 0.18, base - h * 0.42], [x - w * 0.36, base - h * 0.42], [x - w * 0.1, base - h * 0.72],
      [x - w * 0.24, base - h * 0.72], [x, base - h], [x + w * 0.24, base - h * 0.72], [x + w * 0.1, base - h * 0.72],
      [x + w * 0.36, base - h * 0.42], [x + w * 0.18, base - h * 0.42], [x + w / 2, base],
    ];
    parts.push("M" + pts.map(([px, py]) => `${r1(px)},${r1(py)}`).join(" L") + " Z");
    x += w * (0.55 + rand(i, seed + 11) * 0.7);
    i++;
  }
  return parts.join(" ");
}

/**
 * Painted lighting (the cinematic pass): every ridge gets a rim of light
 * along its crest that's brightest toward the sun, a warm wash on the
 * sun-facing side, and optional rock strata. `light` is where the sun or
 * moon sits in the scene; per-scene colors come from --land-rim (falls
 * back to the sun's glow).
 */
export function Landscape(props: { id: string; ridges: Ridge[]; light?: { x: number; y: number } }) {
  return (
    <StaticLayer>
      <LandscapeArt {...props} />
    </StaticLayer>
  );
}

/** A still lake: the same ridges mirrored below `waterline`, faded and
 * broken by a few bright ripple lines. */
export function Reflection({ id, ridges, light, waterline, opacity = 0.42 }: { id: string; ridges: Ridge[]; light?: { x: number; y: number }; waterline: number; opacity?: number }) {
  return (
    <StaticLayer>
      <defs>
        <clipPath id={`${id}-lake`}>
          <rect x={0} y={waterline} width={VB_W} height={VB_H - waterline} />
        </clipPath>
        <linearGradient id={`${id}-fade`} x1="0" y1={waterline} x2="0" y2={VB_H} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--scene-sky-bottom)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--scene-sky-bottom)" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}-lake)`}>
        <rect x={0} y={waterline} width={VB_W} height={VB_H - waterline} fill="var(--scene-water, var(--scene-sky-bottom))" />
        <g transform={`translate(0 ${waterline * 2}) scale(1 -1)`} opacity={opacity}>
          <LandscapeArt id={`${id}-m`} ridges={ridges} light={light} />
        </g>
        <rect x={0} y={waterline} width={VB_W} height={VB_H - waterline} fill={`url(#${id}-fade)`} />
        {Array.from({ length: 14 }, (_, k) => {
          const y = waterline + 8 + k * k * 1.6;
          const x = 80 + ((k * 397) % 1200);
          return <rect key={k} x={x} y={r1(y)} width={120 + ((k * 53) % 220)} height={1.2 + k * 0.08} rx={1} fill="#ffffff" opacity={0.18 - k * 0.008} />;
        })}
      </g>
    </StaticLayer>
  );
}

function LandscapeArt({ id, ridges, light = { x: 1100, y: 200 } }: { id: string; ridges: Ridge[]; light?: { x: number; y: number } }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-rim`} cx={light.x} cy={light.y} r={1100} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.06" />
        </radialGradient>
        <radialGradient id={`${id}-wash`} cx={light.x} cy={light.y} r={900} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.42" />
          <stop offset="0.6" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.08" />
          <stop offset="1" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0" />
        </radialGradient>
        {ridges.map((r, i) => (
          <linearGradient key={i} id={`${id}-g${i}`} x1="0" y1={r1(r.y - r.amp * 1.2)} x2="0" y2={VB_H} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={r.color} />
            <stop offset="1" stopColor={`color-mix(in srgb, ${r.color} 78%, black)`} />
          </linearGradient>
        ))}
        <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--land-haze)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--land-haze)" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      {ridges.map((r, i) => {
        const at = ridgeAt(r);
        const d = linePath(at);
        return (
          <g key={i}>
            {r.haze ? (
              <>
                <linearGradient id={`${id}-hz${i}`} x1="0" y1={r.y - r.haze} x2="0" y2={r.y + 40} gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="var(--land-haze)" stopOpacity="0" />
                  <stop offset="1" stopColor="var(--land-haze)" stopOpacity="0.55" />
                </linearGradient>
                <rect x={0} y={r.y - r.haze} width={VB_W} height={VB_H - r.y + r.haze} fill={`url(#${id}-hz${i})`} />
              </>
            ) : null}
            <path d={d} fill={`url(#${id}-g${i})`} />
            {!r.flat && <path d={d} fill={`url(#${id}-wash)`} style={{ mixBlendMode: "screen" }} opacity={0.9 - i * 0.12} />}
            {r.strata && (
              <>
                <clipPath id={`${id}-sc${i}`}>
                  <path d={d} />
                </clipPath>
                <g clipPath={`url(#${id}-sc${i})`} fill="none" strokeLinecap="round">
                  {[18, 34, 52, 74, 100].map((off, k) => (
                    <path key={k} d={crestPath((x) => at(x) + off + 6 * Math.sin(x / (60 + k * 13) + r.seed + k))} stroke={k % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)"} strokeWidth={7 + k * 3} />
                  ))}
                </g>
              </>
            )}
            {r.snowLine != null && (
              <>
                <clipPath id={`${id}-c${i}`}>
                  <path d={d} />
                </clipPath>
                <g clipPath={`url(#${id}-c${i})`}>
                  {/* Snow, with its ragged lower edge and a sunlit side. */}
                  <rect x={0} y={0} width={VB_W} height={r.snowLine} fill="var(--land-snow)" />
                  <path
                    d={`M-20,${r.snowLine} ${Array.from({ length: 92 }, (_, k) => {
                      const x = -20 + k * 16;
                      return `L${x},${(r.snowLine! + 18 + 22 * Math.sin(x / 41 + r.seed) + 10 * Math.sin(x / 11 + r.seed * 3)).toFixed(1)}`;
                    }).join(" ")} L${VB_W + 20},${r.snowLine} Z`}
                    fill="var(--land-snow)"
                  />
                </g>
              </>
            )}
            {r.pines ? <path d={pinesPath(at, r.pines, r.seed)} fill={`url(#${id}-g${i})`} /> : null}
            {!r.flat && (
              <>
                {/* Rim light: a soft glow and a crisp line along the crest. */}
                <path d={crestPath(at)} fill="none" stroke={`url(#${id}-rim)`} strokeWidth={5 + i} strokeOpacity={0.22} strokeLinejoin="round" />
                {!r.pines && <path d={crestPath(at)} fill="none" stroke={`url(#${id}-rim)`} strokeWidth={1.1 + i * 0.2} strokeOpacity={0.6} strokeLinejoin="round" />}
              </>
            )}
            {r.extra?.(at)}
          </g>
        );
      })}
    </>
  );
}

/** A field of tiny flowers on a meadow layer (dots, not clip art). */
export function meadowFlowers(at: (x: number) => number, seed: number, count: number, depth: number, colors: string[]) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const x = rand(i, seed) * VB_W;
        const y = at(x) + 6 + rand(i, seed + 1) * depth;
        const r = 1.6 + rand(i, seed + 2) * 2.6 * (0.6 + (y - at(x)) / depth);
        return <circle key={i} cx={r1(x)} cy={r1(y)} r={r1(r)} fill={colors[i % colors.length]} opacity={0.75} />;
      })}
    </g>
  );
}
