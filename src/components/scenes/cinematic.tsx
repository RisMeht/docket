/*
 * The cinematic kit: the pieces that make a scene read like painted key
 * art instead of a vector illustration. Same performance rules as every
 * scene: static art is drawn once (blurs baked into each layer's own SVG),
 * and anything that moves is a small element animated with transform or
 * opacity only (CSS under "Cinematic kit" in globals.css).
 */
import { VB_W, VB_H, ux, uy, ulen, rand } from "@/components/scenes/kit";

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Volumetric light shafts fanning down from the sun. One blurred SVG,
 * gently breathing (opacity only). */
export function GodRays({ id, x, y, count = 7, spread = 70, length = 900, strength = 1 }: { id: string; x: number; y: number; count?: number; spread?: number; length?: number; strength?: number }) {
  const shafts = Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const ang = ((90 - spread / 2 + spread * t + (rand(i, 3) - 0.5) * 6) * Math.PI) / 180;
    const w = 0.012 + rand(i, 7) * 0.03;
    const len = length * (0.7 + rand(i, 5) * 0.5);
    const a1 = ang - w;
    const a2 = ang + w;
    return { d: `M${x},${y} L${r1(x + Math.cos(a1) * len)},${r1(y + Math.sin(a1) * len)} L${r1(x + Math.cos(a2) * len)},${r1(y + Math.sin(a2) * len)} Z`, o: 0.35 + rand(i, 9) * 0.5 };
  });
  return (
    <svg className="scene-layer scene-godrays" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ opacity: strength }}>
      <defs>
        <radialGradient id={`${id}-g`} cx={x} cy={y} r={length} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--scene-ray, var(--scene-sun-glow))" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="var(--scene-ray, var(--scene-sun-glow))" stopOpacity="0.16" />
          <stop offset="1" stopColor="var(--scene-ray, var(--scene-sun-glow))" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-b`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <g filter={`url(#${id}-b)`} fill={`url(#${id}-g)`}>
        {shafts.map((s, i) => (
          <path key={i} d={s.d} opacity={s.o} />
        ))}
      </g>
    </svg>
  );
}

type FgKind = "grass" | "pines" | "rocks" | "ferns" | "blossom" | "reeds" | "dunes";

/** A dark, out-of-focus near layer along the bottom edge: depth of field. */
export function Foreground({ id, kind, seed = 1, height = 150, side = "both" }: { id: string; kind: FgKind; seed?: number; height?: number; side?: "both" | "left" | "right" }) {
  const base = VB_H + 10;
  const inSide = (x: number) => side === "both" || (side === "left" ? x < VB_W * 0.42 : x > VB_W * 0.58);
  const shapes: React.ReactNode[] = [];
  if (kind === "grass" || kind === "reeds") {
    for (let i = 0; i < 260; i++) {
      const x = r1(rand(i, seed) * VB_W);
      if (!inSide(x)) continue;
      const edge = side === "both" ? 0.35 + 0.65 * Math.abs(x / VB_W - 0.5) * 2 : 1;
      const h = height * (0.3 + rand(i, seed + 1) * 0.8) * edge * (kind === "reeds" ? 1.3 : 1);
      const lean = (rand(i, seed + 2) - 0.5) * (kind === "reeds" ? 18 : 40);
      shapes.push(<path key={i} d={`M${x - 2.5},${base} Q${r1(x + lean * 0.4)},${r1(base - h * 0.6)} ${r1(x + lean)},${r1(base - h)} Q${r1(x + lean * 0.4 + 1)},${r1(base - h * 0.55)} ${x + 2.5},${base} Z`} />);
    }
  } else if (kind === "pines") {
    for (let i = 0; i < 14; i++) {
      const x = r1((i / 13) * VB_W + (rand(i, seed) - 0.5) * 60);
      if (!inSide(x)) continue;
      const edge = side === "both" ? Math.max(0.15, Math.abs(x / VB_W - 0.5) * 2) : 1;
      const h = height * 2.2 * edge * (0.7 + rand(i, seed + 1) * 0.5);
      const w = h * 0.32;
      shapes.push(<path key={i} d={`M${x},${r1(base - h)} L${r1(x + w * 0.5)},${base} L${r1(x - w * 0.5)},${base} Z`} />);
    }
  } else if (kind === "rocks" || kind === "dunes") {
    const pts: string[] = [`M-20,${base}`];
    for (let x = -20; x <= VB_W + 20; x += 20) {
      const edge = side === "both" ? 0.25 + Math.abs(x / VB_W - 0.5) * 1.5 : inSide(x) ? 1 : 0.05;
      const yv = base - height * edge * (kind === "dunes" ? 0.5 + 0.25 * Math.sin(x / 140 + seed) : 0.45 + 0.35 * Math.abs(Math.sin(x / 70 + seed)) + 0.15 * rand(x, seed));
      pts.push(`L${x},${r1(yv)}`);
    }
    pts.push(`L${VB_W + 20},${base} Z`);
    shapes.push(<path key="r" d={pts.join(" ")} />);
  } else if (kind === "ferns") {
    for (let i = 0; i < 9; i++) {
      const cx = r1((i / 8) * VB_W + (rand(i, seed) - 0.5) * 80);
      if (!inSide(cx)) continue;
      const edge = side === "both" ? Math.max(0.2, Math.abs(cx / VB_W - 0.5) * 2) : 1;
      for (let k = -3; k <= 3; k++) {
        const a = ((-90 + k * 22) * Math.PI) / 180;
        const len = height * 1.4 * edge * (0.75 + rand(i * 7 + k, seed) * 0.4);
        const ex = r1(cx + Math.cos(a) * len);
        const ey = r1(base + Math.sin(a) * len);
        shapes.push(<path key={`${i}-${k}`} d={`M${cx},${base} Q${r1(cx + Math.cos(a) * len * 0.4 - k * 6)},${r1(base + Math.sin(a) * len * 0.7)} ${ex},${ey} Q${r1(cx + Math.cos(a) * len * 0.5 + 8)},${r1(base + Math.sin(a) * len * 0.5)} ${cx + 6},${base} Z`} />);
      }
    }
  } else if (kind === "blossom") {
    for (let i = 0; i < 70; i++) {
      const x = rand(i, seed) * VB_W;
      if (!inSide(x)) continue;
      const top = side === "right" || (side === "both" && x > VB_W / 2);
      const y = rand(i, seed + 1) * 220 - 30;
      const r = 14 + rand(i, seed + 2) * 34;
      shapes.push(<circle key={i} cx={r1(top ? x : x)} cy={r1(y)} r={r1(r)} opacity={0.55 + rand(i, seed + 3) * 0.45} />);
    }
  }
  const blossom = kind === "blossom";
  return (
    <svg className="scene-layer scene-foreground" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id={`${id}-dof`} x="-10%" y="-30%" width="120%" height="160%">
          <feGaussianBlur stdDeviation={blossom ? 9 : 5} />
        </filter>
      </defs>
      <g filter={`url(#${id}-dof)`} fill={blossom ? "var(--scene-petal, #f9a8d4)" : "var(--land-fg, rgba(8,12,20,0.92))"}>
        {shapes}
      </g>
    </svg>
  );
}

/** A loose flock of tiny far-away birds slowly crossing the sky. Specks,
 * not cartoons: they give the scene its scale. */
export function DistantBirds({ y, count = 5, duration = 120, delay = 0, size = 1 }: { y: number; count?: number; duration?: number; delay?: number; size?: number }) {
  const birds = Array.from({ length: count }, (_, i) => ({ x: r1(rand(i, 41) * 90), y: r1(rand(i, 43) * 34), s: r1((0.7 + rand(i, 47) * 0.6) * size), flap: r1(0.9 + rand(i, 53) * 0.6) }));
  return (
    <div className="scene-sprite scene-flock" aria-hidden="true" style={{ top: uy(y), left: 0, width: ulen(140), height: ulen(50), animationDuration: `${duration}s`, animationDelay: `${delay}s` }}>
      <svg viewBox="0 0 140 50" className="size-full overflow-visible">
        {birds.map((b, i) => (
          <g key={i} className="scene-flap" style={{ transformOrigin: `${r1(b.x + 4 * b.s)}px ${r1(b.y + 2)}px`, animationDuration: `${b.flap}s`, animationDelay: `${-i * 0.23}s` }}>
            <path d={`M${r1(b.x)},${r1(b.y)} q${r1(2 * b.s)},${r1(-2 * b.s)} ${r1(4 * b.s)},${r1(1 * b.s)} q${r1(2 * b.s)},${r1(-3 * b.s)} ${r1(4 * b.s)},${r1(-1 * b.s)}`} stroke="var(--scene-bird, rgba(20,24,32,0.55))" strokeWidth={1.1} fill="none" strokeLinecap="round" />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Small warm lights (windows, lamps, far towns), each with a soft halo;
 * a few twinkle. */
export function Lights({ points, color = "var(--scene-lamp, #ffd88a)", twinkle = 0.3 }: { points: [number, number, number?][]; color?: string; twinkle?: number }) {
  return (
    <>
      {points.map(([x, y, r = 2], i) => (
        <span
          key={i}
          className={r1(rand(i, 61)) < twinkle ? "scene-sprite scene-lamp scene-lamp-twinkle" : "scene-sprite scene-lamp"}
          aria-hidden="true"
          style={{ left: ux(r1(x - r * 5)), top: uy(r1(y - r * 5)), width: ulen(r1(r * 10)), height: ulen(r1(r * 10)), background: `radial-gradient(closest-side, ${color} 0%, ${color} 18%, transparent)`, animationDelay: `${-r1(rand(i, 67) * 6)}s` }}
        />
      ))}
    </>
  );
}

/** A lighthouse far off: a speck of tower and a slow sweeping beam. */
export function Lighthouse({ x, y }: { x: number; y: number }) {
  return (
    <>
      <svg className="scene-layer" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path d={`M${x - 3},${y} L${x - 2},${y - 22} L${x + 2},${y - 22} L${x + 3},${y} Z`} fill="var(--land-tower, rgba(250,250,250,0.85))" />
        <rect x={x - 3} y={y - 26} width={6} height={4} rx={1} fill="var(--scene-lamp, #ffe7a3)" />
      </svg>
      <span className="scene-sprite scene-beam" aria-hidden="true" style={{ left: ux(x), top: uy(y - 24 - 6), width: ulen(260), height: ulen(12), transformOrigin: "0 50%" }} />
    </>
  );
}

/** Lava, glowing water, lit window rows: a stroke that emits light. */
export function Glow({ d, color, width = 3, blur = 6 }: { d: string; color: string; width?: number; blur?: number }) {
  const id = `glow-${Math.abs(Math.round(d.length * 13 + width * 7))}`;
  return (
    <svg className="scene-layer" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation={blur} />
        </filter>
      </defs>
      <path d={d} stroke={color} strokeWidth={width * 4} fill="none" opacity={0.55} filter={`url(#${id})`} strokeLinecap="round" />
      <path d={d} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** A painted cliff or headland from a list of top-edge points: gradient
 * rock, soft strata, and a rim of light along the edge facing the sun. */
export function Cliff({ id, points, color, light, bottom = VB_H + 20 }: { id: string; points: [number, number][]; color: string; light: { x: number; y: number }; bottom?: number }) {
  const top = points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  const d = `${top} L${last[0]},${bottom} L${first[0]},${bottom} Z`;
  const minY = Math.min(...points.map((p) => p[1]));
  return (
    <svg className="scene-layer" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-f`} x1="0" y1={minY} x2="0" y2={bottom} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${color} 70%, black)`} />
        </linearGradient>
        <radialGradient id={`${id}-l`} cx={light.x} cy={light.y} r={900} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--land-rim, var(--scene-sun-glow))" stopOpacity="0.05" />
        </radialGradient>
        <clipPath id={`${id}-c`}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill={`url(#${id}-f)`} />
      <path d={d} fill={`url(#${id}-l)`} opacity={0.35} style={{ mixBlendMode: "screen" }} />
      <g clipPath={`url(#${id}-c)`} fill="none" strokeLinecap="round">
        {[16, 38, 64, 96, 132].map((off, k) => (
          <path key={k} d={points.map(([x, y], i) => `${i ? "L" : "M"}${x},${r1(y + off + 5 * Math.sin(x / 47 + k))}`).join(" ")} stroke={k % 2 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"} strokeWidth={6 + k * 2} />
        ))}
      </g>
      <path d={top} fill="none" stroke={`url(#${id}-l)`} strokeWidth={7} strokeOpacity={0.25} strokeLinejoin="round" />
      <path d={top} fill="none" stroke={`url(#${id}-l)`} strokeWidth={1.8} strokeLinejoin="round" />
    </svg>
  );
}
