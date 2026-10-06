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

export function Landscape({ id, ridges }: { id: string; ridges: Ridge[] }) {
  return (
    <StaticLayer>
      <defs>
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
            {r.haze ? <rect x={0} y={r.y - r.haze} width={VB_W} height={r.haze + 40} fill={`url(#${id}-haze)`} /> : null}
            <path d={d} fill={`url(#${id}-g${i})`} />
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
            {r.extra?.(at)}
          </g>
        );
      })}
    </StaticLayer>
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
