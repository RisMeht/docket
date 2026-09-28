"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/theme-provider";

/*
 * Performance model: an SVG that animates any child gets repainted in full
 * on every frame, and a full-screen scene with blurred clouds/aurora is
 * expensive enough to make low-end devices stutter. So nothing here
 * animates inside a shared SVG. Static art is drawn once into plain SVG
 * layers; everything that moves is its own element (a sprite or a
 * full-size layer) animated with transform/opacity only, which the browser
 * can run on the compositor without repainting. Blurs are baked into a
 * sprite's own SVG so they're rasterized once, not per frame.
 *
 * Positions use scene units (the 1440x900 space the art was drawn in)
 * scaled by --u, matching what an SVG viewBox with "slice" would do.
 */

const VB_W = 1440;
const VB_H = 900;
const VIEWBOX = `0 0 ${VB_W} ${VB_H}`;

const ux = (x: number) => `calc(50% + ${x - VB_W / 2} * var(--u))`;
const uy = (y: number) => `calc(50% + ${y - VB_H / 2} * var(--u))`;
const ulen = (n: number) => `calc(${n} * var(--u))`;

function StaticLayer({ children }: { children: ReactNode }) {
  return (
    <svg className="scene-layer" viewBox={VIEWBOX} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {children}
    </svg>
  );
}

function Sky({ id, glowX = 720, glowY = 560 }: { id: string; glowX?: number; glowY?: number }) {
  return (
    <StaticLayer>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--scene-sky-top)" />
          <stop offset="100%" stopColor="var(--scene-sky-bottom)" />
        </linearGradient>
        <radialGradient id={`${id}-horizon`} cx={glowX} cy={glowY} r={900} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--scene-sun-glow)" stopOpacity="0.55" />
          <stop offset="55%" stopColor="var(--scene-sun-glow)" stopOpacity="0.12" />
          <stop offset="100%" stopColor="var(--scene-sun-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={VB_W} height={VB_H} fill={`url(#${id})`} />
      <rect width={VB_W} height={VB_H} fill={`url(#${id}-horizon)`} />
    </StaticLayer>
  );
}

/** Soft god-rays fanning out from the sun; the whole sprite rotates very
 * slowly around the sun's center (compositor transform). */
function SunRays({ id, cx, cy, r }: { id: string; cx: number; cy: number; r: number }) {
  const size = r * 2;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const w = 0.07;
    const p1 = [r + Math.cos(a - w) * r, r + Math.sin(a - w) * r];
    const p2 = [r + Math.cos(a + w) * r, r + Math.sin(a + w) * r];
    return `M${r},${r} L${p1[0]},${p1[1]} L${p2[0]},${p2[1]} Z`;
  });
  return (
    <svg
      className="scene-sprite scene-rays"
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      style={{ left: ux(cx - r), top: uy(cy - r), width: ulen(size), height: ulen(size) }}
    >
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          <stop offset="10%" stopColor="var(--scene-sun-glow)" stopOpacity="0.5" />
          <stop offset="100%" stopColor="var(--scene-sun-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g fill={`url(#${id})`}>
        {rays.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** A small flock of gull silhouettes drifting across the sky, each wing
 * pair gently flapping. Daytime only. */
function Birds({ y, duration, delay = 0, scale = 1 }: { y: number; duration: number; delay?: number; scale?: number }) {
  const flock = [
    { x: 0, y: 0, s: 1 },
    { x: 34, y: 14, s: 0.8 },
    { x: 62, y: -8, s: 0.7 },
    { x: 18, y: 30, s: 0.6 },
  ];
  return (
    <div
      className="scene-day-only scene-birds"
      aria-hidden="true"
      style={{ top: uy(y), left: 0, width: ulen(100 * scale), height: ulen(50 * scale), animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
    >
      <svg viewBox="0 0 100 50" className="size-full overflow-visible">
        {flock.map((b, i) => (
          <path
            key={i}
            className="scene-wing"
            style={{ animationDelay: `${-i * 0.23}s`, transformOrigin: `${b.x + 8 * b.s}px ${b.y + 10}px` }}
            d={`M${b.x},${b.y + 10} q${4 * b.s},${-5 * b.s} ${8 * b.s},0 q${4 * b.s},${-5 * b.s} ${8 * b.s},0`}
            fill="none"
            stroke="var(--scene-bird, rgba(30, 50, 70, 0.55))"
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
}

function Sailboat({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const w = 60 * scale;
  const h = 70 * scale;
  return (
    <svg
      className="scene-sprite scene-bob"
      viewBox="0 0 60 70"
      aria-hidden="true"
      style={{ left: ux(x - w / 2), top: uy(y - h), width: ulen(w), height: ulen(h) }}
    >
      <path d="M30 4 L30 52 L8 52 Z" fill="var(--scene-sail, #ffffff)" opacity="0.95" />
      <path d="M33 14 L33 52 L50 52 Z" fill="var(--scene-sail, #ffffff)" opacity="0.8" />
      <path d="M6 55 L54 55 L46 64 L14 64 Z" fill="var(--scene-hull, #1e3a5f)" />
    </svg>
  );
}

/** Wide, soft fog bank baked blurred into its own sprite; drifts slowly. */
function Mist({ id, y, width, duration, delay, opacity }: { id: string; y: number; width: number; duration: number; delay: number; opacity: number }) {
  const h = 120;
  return (
    <svg
      className="scene-sprite scene-mist"
      viewBox={`0 0 ${width} ${h}`}
      aria-hidden="true"
      style={{ left: ux(-width / 4), top: uy(y - h / 2), width: ulen(width), height: ulen(h), opacity, animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
    >
      <defs>
        <filter id={id} filterUnits="userSpaceOnUse" x={0} y={0} width={width} height={h}>
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>
      <g fill="var(--scene-mist, #ffffff)" filter={`url(#${id})`}>
        <ellipse cx={width * 0.25} cy={h / 2} rx={width * 0.2} ry={22} />
        <ellipse cx={width * 0.55} cy={h / 2 + 8} rx={width * 0.24} ry={18} />
        <ellipse cx={width * 0.82} cy={h / 2 - 4} rx={width * 0.16} ry={20} />
      </g>
    </svg>
  );
}

/** Night-only glowing dots that drift and pulse. */
function Fireflies({ seed, count, top, bottom }: { seed: number; count: number; top: number; bottom: number }) {
  const flies = Array.from({ length: count }, (_, i) => ({
    x: (i * 131 + seed * 67) % VB_W,
    y: top + ((i * 71 + seed * 29) % (bottom - top)),
    d: 5 + ((i * 13) % 7),
    delay: -((i * 17) % 9),
  }));
  return (
    <div className="scene-stars" aria-hidden="true">
      {flies.map((f, i) => (
        <span
          key={i}
          className="scene-firefly"
          style={{ left: ux(f.x), top: uy(f.y), animationDuration: `${f.d}s, ${f.d * 0.45}s`, animationDelay: `${f.delay}s` }}
        />
      ))}
    </div>
  );
}

function ShootingStar({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <div className="scene-stars" aria-hidden="true">
      <span className="scene-shooting" style={{ left: ux(x), top: uy(y), animationDelay: `${delay}s` }} />
    </div>
  );
}

/** A smooth, evenly-tiling sine-like wave path. `waveLength` must divide
 * evenly into VB_W so a copy shifted left by exactly VB_W lines up with
 * the original — that's what makes the CSS scroll loop seamless. */
function wavePath(waveLength: number, amplitude: number, baseY: number, phase: 0 | 1 = 0, open = false) {
  const totalWidth = VB_W * 2;
  const segments = Math.ceil(totalWidth / waveLength);
  const flip = phase ? -1 : 1;
  let d = `M0,${baseY}`;
  for (let i = 0; i < segments; i++) {
    const x0 = i * waveLength;
    const xMid = x0 + waveLength / 2;
    const xEnd = x0 + waveLength;
    // Same crest-then-trough every segment, so the shape repeats every
    // waveLength and the 1440-unit scroll loop lands on an identical frame.
    const dir = flip;
    d += ` C ${x0 + waveLength * 0.25},${baseY - amplitude * dir} ${xMid - waveLength * 0.25},${baseY - amplitude * dir} ${xMid},${baseY}`;
    d += ` C ${xMid + waveLength * 0.25},${baseY + amplitude * dir} ${xEnd - waveLength * 0.25},${baseY + amplitude * dir} ${xEnd},${baseY}`;
  }
  if (open) return d;
  d += ` L ${totalWidth},${VB_H} L 0,${VB_H} Z`;
  return d;
}

function WaveLayer({ color, baseY, amplitude, waveLength, duration, opacity = 1 }: { color: string; baseY: number; amplitude: number; waveLength: number; duration: number; opacity?: number }) {
  return (
    <svg
      className="scene-layer scene-wave"
      viewBox={VIEWBOX}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ animationDuration: `${duration}s`, opacity }}
    >
      <path d={wavePath(waveLength, amplitude, baseY)} fill={color} />
      <path
        d={wavePath(waveLength, amplitude, baseY, 0, true)}
        fill="none"
        stroke="var(--scene-foam, rgba(255,255,255,0.5))"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The pulsing corona behind a sun/moon — the one animated part of it. Its
 * own small sprite so the pulse is a compositor transform. The scale
 * origin is the scene's center (that's what the original in-SVG animation
 * scaled around), so the glow drifts slightly as it breathes. */
function SunGlow({ id, cx, cy, glowR }: { id: string; cx: number; cy: number; glowR: number }) {
  const gid = `${id}-glow-a`;
  const x0 = cx - glowR;
  const y0 = cy - glowR;
  const size = glowR * 2;
  return (
    <svg
      className="scene-sprite scene-sun-glow"
      viewBox={`${x0} ${y0} ${size} ${size}`}
      aria-hidden="true"
      style={{
        left: ux(x0),
        top: uy(y0),
        width: ulen(size),
        height: ulen(size),
        transformOrigin: `${ulen(VB_W / 2 - x0)} ${ulen(VB_H / 2 - y0)}`,
      }}
    >
      <defs>
        <radialGradient id={gid} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--scene-sun-glow)" stopOpacity="0.55" />
          <stop offset="45%" stopColor="var(--scene-sun-glow)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--scene-sun-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={glowR} fill={`url(#${gid})`} />
    </svg>
  );
}

/** A layered, glossy sphere rather than a flat filled circle: gradient
 * orb (off-center highlight), soft limb-darkened rim for roundness, a
 * few low-opacity "surface" spots (craters in moon mode, sunspots in
 * sun mode — same trick, reads as either), a small glint, and a
 * multi-stop corona instead of one blurred blob. Static; the animated
 * corona is <SunGlow>. */
function SunBody({ id, cx, cy, r }: { id: string; cx: number; cy: number; r: number }) {
  const glowId = `${id}-glow`;
  const orbId = `${id}-orb`;
  const rimId = `${id}-rim`;
  return (
    <g>
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--scene-sun-glow)" stopOpacity="0.55" />
          <stop offset="45%" stopColor="var(--scene-sun-glow)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--scene-sun-glow)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={orbId} cx="33%" cy="30%" r="78%">
          <stop offset="0%" stopColor="var(--scene-sun-highlight)" />
          <stop offset="30%" stopColor="var(--scene-sun)" />
          <stop offset="75%" stopColor="var(--scene-sun)" />
          <stop offset="100%" stopColor="var(--scene-sun-shade)" />
        </radialGradient>
        <radialGradient id={rimId} cx="33%" cy="30%" r="78%">
          <stop offset="80%" stopColor="var(--scene-sun-shade)" stopOpacity="0" />
          <stop offset="96%" stopColor="var(--scene-sun-shade)" stopOpacity="0.4" />
          <stop offset="100%" stopColor="var(--scene-sun-shade)" stopOpacity="0.65" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r * 1.5} fill={`url(#${glowId})`} opacity={0.55} />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${orbId})`} />
      <g opacity={0.26} fill="var(--scene-sun-shade)">
        <ellipse cx={cx + r * 0.3} cy={cy + r * 0.14} rx={r * 0.15} ry={r * 0.11} />
        <ellipse cx={cx - r * 0.08} cy={cy + r * 0.44} rx={r * 0.1} ry={r * 0.075} />
        <ellipse cx={cx + r * 0.44} cy={cy - r * 0.26} rx={r * 0.075} ry={r * 0.06} />
        <ellipse cx={cx - r * 0.36} cy={cy + r * 0.1} rx={r * 0.06} ry={r * 0.05} />
      </g>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${rimId})`} />
      <circle cx={cx - r * 0.33} cy={cy - r * 0.37} r={r * 0.1} fill="var(--scene-sun-highlight)" opacity={0.85} />
      <circle cx={cx - r * 0.18} cy={cy - r * 0.2} r={r * 0.035} fill="var(--scene-sun-highlight)" opacity={0.6} />
    </g>
  );
}

/** Twinkling stars, dark mode only. Each is a tiny element of its own so
 * its twinkle is a compositor animation. */
function Stars({ seed, bandHeight }: { seed: number; bandHeight: number }) {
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

const CLOUD_SPECS = [
  { cx: 220, dy: 0, scale: 1, duration: 80, delay: 0 },
  { cx: 860, dy: 46, scale: 1.3, duration: 105, delay: -35 },
  { cx: 1500, dy: 14, scale: 0.8, duration: 130, delay: -70 },
];

const CLOUD_BAND_HEIGHT = 300;

/** One blurred cloud as its own small sprite. The blur lives inside the
 * sprite's SVG, so it's rasterized once and only the sprite's position
 * animates. */
function Cloud({ id, cx, cy, scale, duration, delay, bandTop }: { id: string; cx: number; cy: number; scale: number; duration: number; delay: number; bandTop: number }) {
  const pad = 60;
  const x0 = cx - 101 * scale - pad;
  const x1 = cx + 112 * scale + pad;
  const y0 = cy - 27 * scale - pad;
  const y1 = cy + 24 * scale + pad;
  const w = x1 - x0;
  const h = y1 - y0;
  return (
    <svg
      className="scene-sprite scene-cloud"
      viewBox={`${x0} ${y0} ${w} ${h}`}
      aria-hidden="true"
      style={{
        // Starts fully off the left edge and travels until it's fully past
        // the right one, so the loop restart is never on screen.
        left: ux(-w),
        top: ulen(y0 - bandTop),
        width: ulen(w),
        height: ulen(h),
        ["--travel" as string]: VB_W + w,
        animationDuration: `${duration}s`,
        animationDelay: `${delay}s`,
      }}
    >
      <defs>
        <filter id={id} filterUnits="userSpaceOnUse" x={x0} y={y0} width={w} height={h}>
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <g fill="#ffffff" filter={`url(#${id})`}>
        <ellipse cx={cx} cy={cy} rx={80 * scale} ry={24 * scale} />
        <ellipse cx={cx + 60 * scale} cy={cy - 8 * scale} rx={52 * scale} ry={19 * scale} />
        <ellipse cx={cx - 55 * scale} cy={cy + 4 * scale} rx={46 * scale} ry={16 * scale} />
      </g>
    </svg>
  );
}

function Clouds({ id, y }: { id: string; y: number }) {
  const bandTop = y - 100;
  return (
    <div className="scene-clouds" aria-hidden="true" style={{ top: uy(bandTop), height: ulen(CLOUD_BAND_HEIGHT) }}>
      {CLOUD_SPECS.map((c, i) => (
        <Cloud key={i} id={`${id}-${i}`} cx={c.cx} cy={y + c.dy} scale={c.scale} duration={c.duration} delay={c.delay} bandTop={bandTop} />
      ))}
    </div>
  );
}

function OceanScene() {
  return (
    <>
      <Sky id="ocean-sky" glowX={1180} glowY={420} />
      <Stars seed={11} bandHeight={480} />
      <ShootingStar x={300} y={120} delay={-3} />
      <SunRays id="ocean-rays" cx={1180} cy={210} r={330} />
      <Clouds id="ocean-cloud" y={140} />
      <Birds y={250} duration={70} delay={-20} />
      <Birds y={180} duration={95} delay={-60} scale={0.7} />
      <SunGlow id="ocean-sun" cx={1180} cy={210} glowR={150} />
      <StaticLayer>
        <SunBody id="ocean-sun" cx={1180} cy={210} r={44} />
      </StaticLayer>
      <WaveLayer color="var(--scene-wave-1)" baseY={560} amplitude={18} waveLength={480} duration={34} opacity={0.55} />
      <Sailboat x={420} y={585} scale={0.9} />
      <WaveLayer color="var(--scene-wave-2)" baseY={630} amplitude={22} waveLength={360} duration={24} opacity={0.7} />
      <WaveLayer color="var(--scene-wave-3)" baseY={710} amplitude={26} waveLength={288} duration={16} />
    </>
  );
}

function pineTree(cx: number, baseY: number, scale: number) {
  const w = 90 * scale;
  const h = 190 * scale;
  const trunkH = 26 * scale;
  return `M${cx - 6 * scale},${baseY} L${cx - 6 * scale},${baseY - trunkH} L${cx + 6 * scale},${baseY - trunkH} L${cx + 6 * scale},${baseY} Z
    M${cx},${baseY - trunkH - h} L${cx + w / 2},${baseY - trunkH - h * 0.35} L${cx + w / 3},${baseY - trunkH - h * 0.35} L${cx + w / 1.7},${baseY - trunkH} L${cx - w / 1.7},${baseY - trunkH} L${cx - w / 3},${baseY - trunkH - h * 0.35} L${cx - w / 2},${baseY - trunkH - h * 0.35} Z`;
}

/** A row of trees that sways as one, rotating around the bottom-center of
 * its bounding box — the layer itself rotates (compositor), the trees are
 * drawn once. */
function TreeRow({ color, baseY, spacing, scale, count, offset }: { color: string; baseY: number; spacing: number; scale: number; count: number; offset: number }) {
  const trees = Array.from({ length: count }, (_, i) => i * spacing + offset);
  const halfWidth = (90 * scale) / 1.7;
  const originX = (trees[0] - halfWidth + trees[trees.length - 1] + halfWidth) / 2;
  return (
    <svg
      className="scene-layer scene-sway"
      viewBox={VIEWBOX}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ transformOrigin: `${ux(originX)} ${uy(baseY)}` }}
    >
      <g fill={color}>
        {trees.map((cx, i) => (
          <path key={i} d={pineTree(cx, baseY, scale)} />
        ))}
      </g>
    </svg>
  );
}

function ForestScene() {
  const leaves = [
    { left: "8%", size: 10, duration: 16, delay: -2 },
    { left: "22%", size: 7, duration: 21, delay: -9 },
    { left: "38%", size: 9, duration: 18, delay: -4 },
    { left: "55%", size: 8, duration: 24, delay: -14 },
    { left: "70%", size: 11, duration: 19, delay: -1 },
    { left: "85%", size: 7, duration: 22, delay: -11 },
  ];
  return (
    <>
      <Sky id="forest-sky" glowX={1150} glowY={420} />
      <Stars seed={29} bandHeight={420} />
      <ShootingStar x={200} y={90} delay={-7} />
      <SunRays id="forest-rays" cx={1150} cy={190} r={360} />
      <Birds y={230} duration={80} delay={-10} />
      <SunGlow id="forest-sun" cx={1150} cy={190} glowR={170} />
      <StaticLayer>
        <SunBody id="forest-sun" cx={1150} cy={190} r={50} />
        <path
          d="M0,600 L120,520 240,580 400,470 560,560 720,500 900,570 1080,490 1260,565 1440,510 L1440,900 L0,900 Z"
          fill="var(--scene-tree-1)"
          opacity={0.35}
        />
      </StaticLayer>
      <TreeRow color="var(--scene-tree-1)" baseY={640} spacing={210} scale={1.1} count={9} offset={-60} />
      <Mist id="forest-mist-1" y={640} width={1400} duration={60} delay={-15} opacity={0.35} />
      <TreeRow color="var(--scene-tree-2)" baseY={710} spacing={190} scale={1.35} count={9} offset={60} />
      <Mist id="forest-mist-2" y={730} width={1200} duration={45} delay={-30} opacity={0.25} />
      <TreeRow color="var(--scene-tree-3)" baseY={800} spacing={230} scale={1.7} count={8} offset={-20} />
      <Fireflies seed={5} count={16} top={560} bottom={860} />
      {leaves.map((leaf, i) => (
        <span
          key={i}
          className="scene-leaf"
          style={{
            left: leaf.left,
            width: leaf.size,
            height: leaf.size,
            background: "var(--scene-leaf)",
            borderRadius: "0 60% 0 60%",
            animationDuration: `${leaf.duration}s`,
            animationDelay: `${leaf.delay}s`,
          }}
        />
      ))}
    </>
  );
}

function PalmTree({ x, y, scale }: { x: number; y: number; scale: number }) {
  const leafPaths = [-70, -35, 0, 35, 70].map((angle) => {
    const rad = (angle * Math.PI) / 180;
    const len = 130 * scale;
    const dx = Math.sin(rad) * len;
    const dy = -Math.cos(rad) * len * 0.7;
    return `M${x},${y} Q${x + dx * 0.5},${y + dy * 0.3} ${x + dx},${y + dy}`;
  });
  return (
    <g>
      <path
        d={`M${x + 6 * scale},${y} C${x + 30 * scale},${y - 40 * scale} ${x - 10 * scale},${y - 90 * scale} ${x},${y - 140 * scale}`}
        stroke="var(--scene-palm)"
        strokeWidth={10 * scale}
        fill="none"
        strokeLinecap="round"
      />
      {leafPaths.map((d, i) => (
        <path key={i} d={d} stroke="var(--scene-palm-leaf)" strokeWidth={14 * scale} fill="none" strokeLinecap="round" />
      ))}
    </g>
  );
}

function BeachScene() {
  const sparkles = [
    { cx: 860, cy: 640, r: 3, duration: 3.2, delay: -0.5 },
    { cx: 940, cy: 690, r: 2.5, duration: 2.6, delay: -1.4 },
    { cx: 1040, cy: 660, r: 3.5, duration: 3.8, delay: -2.1 },
    { cx: 1150, cy: 700, r: 2.5, duration: 3, delay: -0.2 },
    { cx: 1250, cy: 670, r: 3, duration: 2.9, delay: -1.8 },
  ];
  return (
    <>
      <Sky id="beach-sky" glowX={720} glowY={560} />
      <Stars seed={47} bandHeight={360} />
      <ShootingStar x={1000} y={100} delay={-2} />
      <SunRays id="beach-rays" cx={720} cy={520} r={460} />
      <Clouds id="beach-cloud" y={110} />
      <Birds y={200} duration={75} delay={-35} />
      <Birds y={290} duration={110} delay={-5} scale={0.75} />
      <SunGlow id="beach-sun" cx={720} cy={520} glowR={230} />
      <StaticLayer>
        <SunBody id="beach-sun" cx={720} cy={520} r={70} />
      </StaticLayer>
      <WaveLayer color="var(--scene-wave-1)" baseY={580} amplitude={16} waveLength={480} duration={30} opacity={0.6} />
      <Sailboat x={1080} y={600} scale={0.75} />
      <WaveLayer color="var(--scene-wave-2)" baseY={650} amplitude={20} waveLength={360} duration={20} opacity={0.75} />
      {sparkles.map((s, i) => (
        <span
          key={i}
          className="scene-star-dot"
          aria-hidden="true"
          style={{
            left: ux(s.cx - s.r),
            top: uy(s.cy - s.r),
            width: ulen(s.r * 2),
            height: ulen(s.r * 2),
            animationDuration: `${s.duration}s`,
            animationDelay: `${s.delay}s`,
            animationPlayState: "running",
          }}
        />
      ))}
      <WaveLayer color="var(--scene-wave-3)" baseY={730} amplitude={16} waveLength={288} duration={14} />
      <StaticLayer>
        <rect y={800} width={VB_W} height={100} fill="var(--scene-sand)" />
        <PalmTree x={110} y={800} scale={1} />
        <PalmTree x={1330} y={820} scale={0.8} />
      </StaticLayer>
    </>
  );
}

function SunsetScene() {
  return (
    <>
      <Sky id="sunset-sky" glowX={720} glowY={500} />
      <Stars seed={61} bandHeight={340} />
      <ShootingStar x={250} y={110} delay={-5} />
      <SunRays id="sunset-rays" cx={720} cy={480} r={520} />
      <Birds y={260} duration={65} delay={-25} />
      <Birds y={330} duration={90} delay={-50} scale={0.65} />
      <SunGlow id="sunset-sun" cx={720} cy={480} glowR={260} />
      <StaticLayer>
        <SunBody id="sunset-sun" cx={720} cy={480} r={80} />
        {/* Rolling hills reuse the wave-path generator — the same smooth,
            evenly-tiling undulation reads as a skyline instead of the sea
            simply by dropping the horizontal-scroll animation. */}
        <path d={wavePath(420, 60, 640)} fill="var(--scene-hill-1)" opacity={0.85} />
        <path d={wavePath(360, 70, 730)} fill="var(--scene-hill-2)" opacity={0.9} />
        <path d={wavePath(300, 55, 810)} fill="var(--scene-hill-3)" />
      </StaticLayer>
    </>
  );
}

/** A curtain of aurora light: a wavy lower edge that's brightest, fading
 * upward, broken into soft vertical rays — the way real aurora hangs.
 * The blur and rays are baked into the layer; only the layer's
 * transform/opacity animate (a slow sway and shimmer). */
function AuroraCurtain({
  id,
  baseY,
  height,
  amplitude,
  waveLength,
  low,
  high,
  duration,
  delay,
  rayGap = 16,
}: {
  id: string;
  baseY: number;
  height: number;
  amplitude: number;
  waveLength: number;
  low: string;
  high: string;
  duration: number;
  delay: number;
  rayGap?: number;
}) {
  const x0 = -200;
  const x1 = VB_W + 200;
  const steps = 60;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = baseY + Math.sin((x / waveLength) * Math.PI * 2) * amplitude + Math.sin((x / (waveLength * 0.37)) * Math.PI * 2) * amplitude * 0.35;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const top = pts
    .slice()
    .reverse()
    .map((p) => {
      const [x, y] = p.split(",").map(Number);
      return `${x},${(y - height).toFixed(1)}`;
    });
  const d = `M${pts.join(" L")} L${top.join(" L")} Z`;
  return (
    <svg
      className="scene-layer scene-curtain"
      viewBox={VIEWBOX}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ animationDuration: `${duration}s`, animationDelay: `${delay}s`, transformOrigin: `50% ${((baseY / VB_H) * 100).toFixed(0)}%` }}
    >
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor={low} stopOpacity="0" />
          <stop offset="6%" stopColor={low} stopOpacity="0.95" />
          <stop offset="30%" stopColor={low} stopOpacity="0.55" />
          <stop offset="65%" stopColor={high} stopOpacity="0.28" />
          <stop offset="100%" stopColor={high} stopOpacity="0" />
        </linearGradient>
        <pattern id={`${id}-rays`} width={rayGap} height="10" patternUnits="userSpaceOnUse">
          <rect width={rayGap} height="10" fill="#fff" fillOpacity="0.4" />
          <rect x={rayGap * 0.2} width={rayGap * 0.35} height="10" fill="#fff" />
        </pattern>
        <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x={x0} y="0" width={x1 - x0} height={VB_H}>
          <rect x={x0} y="0" width={x1 - x0} height={VB_H} fill={`url(#${id}-rays)`} />
        </mask>
        <filter id={`${id}-f`} filterUnits="userSpaceOnUse" x={x0} y="0" width={x1 - x0} height={VB_H}>
          <feGaussianBlur stdDeviation="3.5 7" />
        </filter>
      </defs>
      <g filter={`url(#${id}-f)`}>
        <path d={d} fill={`url(#${id}-g)`} mask={`url(#${id}-m)`} />
        <path d={pts.length ? `M${pts.join(" L")}` : ""} fill="none" stroke={low} strokeOpacity="0.9" strokeWidth="5" />
      </g>
    </svg>
  );
}

function AuroraScene() {
  return (
    <>
      <Sky id="aurora-sky" glowX={720} glowY={640} />
      <Stars seed={83} bandHeight={520} />
      <ShootingStar x={260} y={80} delay={-1} />
      <ShootingStar x={900} y={140} delay={-6} />
      <SunGlow id="aurora-moon" cx={1200} cy={180} glowR={140} />
      <StaticLayer>
        <SunBody id="aurora-moon" cx={1200} cy={180} r={40} />
      </StaticLayer>
      <AuroraCurtain id="aur-a" baseY={420} height={330} amplitude={46} waveLength={640} low="var(--scene-aurora-1)" high="var(--scene-aurora-3)" duration={16} delay={0} />
      <AuroraCurtain id="aur-b" baseY={330} height={260} amplitude={36} waveLength={520} low="var(--scene-aurora-2)" high="var(--scene-aurora-3)" duration={21} delay={-7} rayGap={12} />
      <AuroraCurtain id="aur-c" baseY={500} height={200} amplitude={28} waveLength={760} low="var(--scene-aurora-1)" high="var(--scene-aurora-2)" duration={13} delay={-4} rayGap={20} />
      <StaticLayer>
        <path d={jaggedRange(700, [[80, 610], [190, 660], [320, 540], [440, 650], [560, 590], [700, 660], [830, 520], [950, 640], [1090, 580], [1230, 650], [1350, 560]])} fill="var(--scene-mountain-1)" />
                <path d={jaggedRange(790, [[60, 720], [220, 760], [380, 680], [540, 760], [700, 710], [880, 770], [1040, 690], [1200, 760], [1360, 700]])} fill="var(--scene-mountain-2)" />
        <path d={wavePath(280, 25, 860)} fill="var(--scene-mountain-3)" />
      </StaticLayer>
    </>
  );
}

/** The classic dragon silhouette: two big bat wings raised in a V, a
 * solid body, curved neck and horned head, and a long tail ending in a
 * spade. The wings flap around the shoulders (compositor transform). */
function Dragon({ y, duration, delay = 0, scale = 1 }: { y: number; duration: number; delay?: number; scale?: number }) {
  return (
    <div
      className="scene-dragon"
      aria-hidden="true"
      style={{ top: uy(y), left: 0, width: ulen(240 * scale), height: ulen(96 * scale), opacity: 0.85, animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
    >
      <svg viewBox="0 0 200 80" className="size-full overflow-visible" fill="var(--scene-dragon)">
        <g className="scene-dragon-wing" style={{ transformOrigin: "124px 44px", animationDelay: "-0.12s" }} opacity={0.75}>
          <path d="M120 44 C128 28 142 14 164 4 C152 20 144 32 138 48 Z" />
        </g>
        <path d="M0 58 C30 56 62 50 92 44 C112 40 128 40 142 34 C152 29 160 22 170 18 L184 19 L172 26 C162 34 152 46 134 52 C114 58 92 58 70 60 C44 63 20 64 0 58 Z" />
        <g className="scene-dragon-wing" style={{ transformOrigin: "108px 46px" }}>
          <path d="M112 44 C104 28 90 12 64 2 C80 18 90 32 96 50 Z" />
        </g>
      </svg>
    </div>
  );
}

function Embers() {
  const embers = Array.from({ length: 16 }, (_, i) => ({
    left: `${(i * 37 + 11) % 100}%`,
    size: 2 + (i % 3),
    duration: 9 + ((i * 7) % 8),
    delay: -((i * 13) % 14),
  }));
  return (
    <>
      {embers.map((e, i) => (
        <span
          key={i}
          className="scene-ember"
          style={{ left: e.left, width: e.size, height: e.size, animationDuration: `${e.duration}s`, animationDelay: `${e.delay}s` }}
        />
      ))}
    </>
  );
}

function jaggedRange(baseY: number, peaks: [number, number][]) {
  return `M0,${VB_H} L0,${baseY} ${peaks.map(([x, y]) => `L${x},${y}`).join(" ")} L${VB_W},${baseY} L${VB_W},${VB_H} Z`;
}

function DragonScene() {
  return (
    <>
      <Sky id="dragon-sky" glowX={720} glowY={900} />
      <Stars seed={97} bandHeight={380} />
      <SunGlow id="dragon-sun" cx={1080} cy={250} glowR={220} />
      <StaticLayer>
        <SunBody id="dragon-sun" cx={1080} cy={250} r={78} />
      </StaticLayer>
      <Dragon y={110} duration={44} delay={-12} scale={1.25} />
      <Dragon y={300} duration={66} delay={-45} scale={0.6} />
      <StaticLayer>
        <path d={jaggedRange(640, [[90, 560], [180, 610], [300, 470], [410, 590], [520, 520], [640, 600], [760, 430], [860, 560], [980, 500], [1120, 590], [1240, 480], [1360, 580]])} fill="var(--scene-mountain-1)" opacity={0.9} />
        <path d={jaggedRange(740, [[60, 660], [210, 720], [340, 600], [470, 700], [600, 640], [760, 720], [900, 610], [1040, 700], [1180, 630], [1330, 710]])} fill="var(--scene-mountain-2)" />
        <path d={jaggedRange(830, [[120, 780], [280, 820], [420, 760], [620, 820], [780, 770], [960, 830], [1120, 780], [1300, 820]])} fill="var(--scene-mountain-3)" />
      </StaticLayer>
      <Embers />
    </>
  );
}

function BlossomTree({ x, y, scale }: { x: number; y: number; scale: number }) {
  const clusters = [
    [0, -150, 60], [-60, -120, 48], [60, -118, 50], [-100, -80, 40], [100, -80, 42], [-30, -190, 44], [40, -180, 40], [0, -95, 46],
  ];
  return (
    <g>
      <path
        d={`M${x - 8 * scale},${y} C${x - 4 * scale},${y - 50 * scale} ${x - 12 * scale},${y - 80 * scale} ${x},${y - 120 * scale} M${x},${y - 90 * scale} C${x + 30 * scale},${y - 100 * scale} ${x + 60 * scale},${y - 90 * scale} ${x + 80 * scale},${y - 80 * scale} M${x - 2 * scale},${y - 70 * scale} C${x - 30 * scale},${y - 80 * scale} ${x - 60 * scale},${y - 75 * scale} ${x - 85 * scale},${y - 70 * scale}`}
        stroke="var(--scene-trunk)"
        strokeWidth={12 * scale}
        strokeLinecap="round"
        fill="none"
      />
      {clusters.map(([dx, dy, r], i) => (
        <circle key={i} cx={x + dx * scale} cy={y + dy * scale} r={r * scale} fill={i % 3 === 0 ? "var(--scene-blossom-2)" : "var(--scene-blossom)"} opacity={0.92} />
      ))}
    </g>
  );
}

function SakuraScene() {
  const petals = Array.from({ length: 12 }, (_, i) => ({
    left: `${(i * 29 + 5) % 100}%`,
    size: 7 + (i % 4),
    duration: 13 + ((i * 5) % 10),
    delay: -((i * 7) % 18),
  }));
  return (
    <>
      <Sky id="sakura-sky" glowX={380} glowY={420} />
      <Stars seed={53} bandHeight={400} />
      <SunGlow id="sakura-sun" cx={380} cy={220} glowR={170} />
      <StaticLayer>
        <SunBody id="sakura-sun" cx={380} cy={220} r={52} />
      </StaticLayer>
      <Birds y={260} duration={85} delay={-30} scale={0.8} />
      <StaticLayer>
        <path d={wavePath(480, 40, 650)} fill="var(--scene-hill-1)" opacity={0.85} />
        <BlossomTree x={1120} y={700} scale={1.25} />
        <path d={wavePath(360, 45, 740)} fill="var(--scene-hill-2)" />
        <BlossomTree x={180} y={800} scale={1.45} />
        <path d={wavePath(300, 30, 830)} fill="var(--scene-hill-3)" />
      </StaticLayer>
      {petals.map((leaf, i) => (
        <span
          key={i}
          className="scene-leaf"
          style={{
            left: leaf.left,
            width: leaf.size,
            height: leaf.size * 0.8,
            background: "var(--scene-petal)",
            borderRadius: "70% 0 70% 0",
            animationDuration: `${leaf.duration}s`,
            animationDelay: `${leaf.delay}s`,
          }}
        />
      ))}
    </>
  );
}

/** Long-necked sauropod silhouette walking slowly across; vague shape,
 * gentle bob. */
function Sauropod({ y, duration, delay = 0, scale = 1 }: { y: number; duration: number; delay?: number; scale?: number }) {
  return (
    <div
      className="scene-walker"
      aria-hidden="true"
      style={{ top: uy(y - 120 * scale), left: 0, width: ulen(260 * scale), height: ulen(130 * scale), animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
    >
      <svg viewBox="0 0 260 130" className="scene-walker-bob size-full overflow-visible" fill="var(--scene-dino)">
        <path d="M0 96 C30 94 56 86 80 78 C96 62 130 58 156 66 C170 70 180 64 188 50 C196 34 204 18 214 10 C222 4 234 6 238 12 C232 14 224 16 220 24 C212 40 204 60 196 76 C190 90 178 98 164 100 L166 128 L154 128 L150 104 L112 104 L110 128 L98 128 L96 102 C80 104 50 104 0 96 Z" />
      </svg>
    </div>
  );
}

function Pterodactyl({ y, duration, delay = 0, scale = 1 }: { y: number; duration: number; delay?: number; scale?: number }) {
  return (
    <div
      className="scene-dragon"
      aria-hidden="true"
      style={{ top: uy(y), left: 0, width: ulen(110 * scale), height: ulen(46 * scale), animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
    >
      <svg viewBox="0 0 110 46" className="size-full overflow-visible" fill="var(--scene-ptero)">
        <g className="scene-dragon-wing" style={{ transformOrigin: "55px 26px" }}>
          <path d="M55 26 C44 16 26 8 2 6 C18 14 30 22 40 30 Z M55 26 C66 16 84 8 108 6 C92 14 80 22 70 30 Z" />
        </g>
        <path d="M44 28 C50 24 60 24 66 26 L80 22 L70 30 C62 34 52 34 44 28 Z" />
      </svg>
    </div>
  );
}

function Fern({ x, y, scale }: { x: number; y: number; scale: number }) {
  const fronds = [-60, -35, -12, 12, 35, 60].map((deg) => {
    const r = (deg * Math.PI) / 180;
    const len = 90 * scale;
    const ex = x + Math.sin(r) * len;
    const ey = y - Math.cos(r) * len;
    return `M${x},${y} Q${x + Math.sin(r) * len * 0.4},${y - Math.cos(r) * len * 0.8} ${ex},${ey}`;
  });
  return (
    <g stroke="var(--scene-hill-3)" strokeWidth={10 * scale} strokeLinecap="round" fill="none">
      {fronds.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </g>
  );
}

function DinoScene() {
  const smoke = Array.from({ length: 6 }, (_, i) => ({ size: 40 + i * 6, duration: 9 + (i % 3) * 2, delay: -i * 1.7 }));
  return (
    <>
      <Sky id="dino-sky" glowX={1040} glowY={520} />
      <Stars seed={71} bandHeight={360} />
      <SunGlow id="dino-sun" cx={1040} cy={230} glowR={200} />
      <StaticLayer>
        <SunBody id="dino-sun" cx={1040} cy={230} r={64} />
        <path d="M430 620 L600 380 L630 372 L660 380 L830 620 Z" fill="var(--scene-volcano)" />
        <path d="M600 380 L615 400 L630 386 L645 402 L660 380 Z" fill="var(--scene-sun)" opacity={0.7} />
      </StaticLayer>
      <div className="absolute inset-0" aria-hidden="true">
        {smoke.map((p, i) => (
          <span
            key={i}
            className="scene-smoke"
            style={{ left: ux(630 - p.size / 2), top: uy(360 - p.size / 2), width: ulen(p.size), height: ulen(p.size), animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }}
          />
        ))}
      </div>
      <Pterodactyl y={140} duration={40} delay={-8} />
      <Pterodactyl y={210} duration={55} delay={-30} scale={0.7} />
      <StaticLayer>
        <path d={wavePath(480, 35, 610)} fill="var(--scene-hill-1)" />
      </StaticLayer>
      <Sauropod y={660} duration={120} delay={-40} scale={0.9} />
      <StaticLayer>
        <path d={wavePath(360, 40, 700)} fill="var(--scene-hill-2)" />
        <Fern x={120} y={760} scale={1.3} />
        <Fern x={1320} y={780} scale={1.1} />
        <Fern x={900} y={800} scale={0.8} />
        <path d={wavePath(300, 25, 810)} fill="var(--scene-hill-3)" />
      </StaticLayer>
    </>
  );
}

function GalaxyStars({ count, seed }: { count: number; seed: number }) {
  const stars = Array.from({ length: count }, (_, i) => ({
    x: (i * 97 + seed * 131) % VB_W,
    y: (i * 57 + seed * 43) % VB_H,
    r: 0.6 + ((i * 31 + seed) % 10) / 9,
    d: 2.5 + ((i * 17) % 10) / 2.5,
    delay: -((i * 23) % 12),
  }));
  return (
    <div className="absolute inset-0" aria-hidden="true">
      {stars.map((st, i) => (
        <span
          key={i}
          className="scene-twinkle"
          style={{ left: ux(st.x - st.r), top: uy(st.y - st.r), width: ulen(st.r * 2), height: ulen(st.r * 2), animationDuration: `${st.d}s`, animationDelay: `${st.delay}s` }}
        />
      ))}
    </div>
  );
}

/** A Gargantua-style black hole: glow, a lensed ring bent over the top,
 * the event horizon with a bright photon ring, and a flattened accretion
 * disk that swirls (rotating conic gradient inside a squashed ring). */
function BlackHole({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const size = r * 6;
  return (
    <div
      className="scene-sprite"
      aria-hidden="true"
      style={{ left: ux(cx - size / 2), top: uy(cy - size / 2), width: ulen(size), height: ulen(size) }}
    >
      <div className="bh-glow absolute inset-0 rounded-full" />
      <div className="bh-lens absolute rounded-full" style={{ inset: "22%" }}>
        <span className="bh-swirl" />
      </div>
      <div className="bh-disk absolute inset-0">
        <div className="bh-disk-ring absolute rounded-full" style={{ inset: "8%" }}>
          <span className="bh-swirl bh-swirl-fast" />
        </div>
      </div>
      <div className="bh-horizon absolute rounded-full" style={{ inset: `${50 - (100 / 6)}%` }} />
      <div className="bh-disk bh-disk-front absolute inset-0">
        <div className="bh-disk-ring absolute rounded-full" style={{ inset: "8%" }}>
          <span className="bh-swirl bh-swirl-fast" />
        </div>
      </div>
    </div>
  );
}

function SpaceScene() {
  return (
    <>
      <Sky id="galaxy-sky" glowX={900} glowY={380} />
      <StaticLayer>
        <defs>
          <radialGradient id="gal-core" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="var(--scene-nebula-1)" stopOpacity="0.5" />
            <stop offset="60%" stopColor="var(--scene-nebula-2)" stopOpacity="0.15" />
            <stop offset="100%" stopColor="var(--scene-nebula-2)" stopOpacity="0" />
          </radialGradient>
          <filter id="gal-blur" filterUnits="userSpaceOnUse" x="-200" y="-200" width="1840" height="1300">
            <feGaussianBlur stdDeviation="28" />
          </filter>
        </defs>
        <g filter="url(#gal-blur)" opacity={0.85}>
          <ellipse cx={330} cy={640} rx={420} ry={120} fill="url(#gal-core)" transform="rotate(-18 330 640)" />
          <path d="M-100 820 C200 700 420 760 620 640 S 900 420 1200 470" stroke="var(--scene-nebula-2)" strokeWidth={90} strokeOpacity={0.35} fill="none" />
          <path d="M-60 300 C240 200 520 330 760 220" stroke="var(--scene-nebula-1)" strokeWidth={110} strokeOpacity={0.28} fill="none" />
          <ellipse cx={1200} cy={760} rx={260} ry={120} fill="var(--scene-nebula-1)" opacity={0.25} />
        </g>
        <g opacity={0.8}>
          <ellipse cx={220} cy={180} rx={46} ry={14} fill="var(--scene-nebula-2)" opacity={0.5} transform="rotate(-25 220 180)" />
          <circle cx={220} cy={180} r={5} fill="#fff" opacity={0.9} />
        </g>
      </StaticLayer>
      <GalaxyStars count={90} seed={7} />
      <BlackHole cx={1230} cy={250} r={72} />
      <ShootingStar x={200} y={120} delay={-2} />
      <ShootingStar x={600} y={700} delay={-6} />
    </>
  );
}

/** Always-on scene for places outside the app shell (the landing page),
 * independent of the viewer's saved scene. Wrap it in an element with
 * data-scene set so the palette tokens resolve. */
export function StaticScene({ scene, className }: { scene: "ocean" | "forest" | "beach" | "sunset" | "aurora" | "dragon" | "sakura" | "dino" | "space"; className?: string }) {
  return (
    <div className={`scene-backdrop scene-contained ${className ?? ""}`} aria-hidden="true">
      <div className="scene-stage">
        {scene === "ocean" && <OceanScene />}
        {scene === "forest" && <ForestScene />}
        {scene === "beach" && <BeachScene />}
        {scene === "sunset" && <SunsetScene />}
        {scene === "aurora" && <AuroraScene />}
        {scene === "dragon" && <DragonScene />}
        {scene === "sakura" && <SakuraScene />}
        {scene === "dino" && <DinoScene />}
        {scene === "space" && <SpaceScene />}
      </div>
    </div>
  );
}

export function SceneBackground() {
  const { scene, customTheme } = useTheme();
  const pathname = usePathname();
  if (scene === "classic" || pathname === "/") return null;

  if (scene === "custom") {
    if (!customTheme) return null;
    return (
      <div
        className="scene-backdrop"
        aria-hidden="true"
        style={{
          backgroundImage: `url(${customTheme.image})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          // A slight blur + dim reads as the photo sitting behind frosted
          // glass panels rather than competing with foreground text —
          // the same "wallpaper behind Control Center" effect this is
          // modeled on. filter, not backdrop-filter: nothing sits behind
          // this div for it to sample.
          filter: customTheme.isDark ? "blur(3px) brightness(0.75)" : "blur(3px) brightness(0.95)",
          transform: "scale(1.03)",
        }}
      />
    );
  }

  return (
    <div className="scene-backdrop" aria-hidden="true">
      <div className="scene-stage">
        {scene === "ocean" && <OceanScene />}
        {scene === "forest" && <ForestScene />}
        {scene === "beach" && <BeachScene />}
        {scene === "sunset" && <SunsetScene />}
        {scene === "aurora" && <AuroraScene />}
        {scene === "dragon" && <DragonScene />}
        {scene === "sakura" && <SakuraScene />}
        {scene === "dino" && <DinoScene />}
        {scene === "space" && <SpaceScene />}
      </div>
    </div>
  );
}
