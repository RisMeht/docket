"use client";

import { usePathname } from "next/navigation";
import { useTheme, type Scene } from "@/components/theme-provider";
import { customBackgroundStyle } from "@/lib/image-theme";
import { VB_W, VB_H, VIEWBOX, ux, uy, ulen, StaticLayer, Stars, SunBody } from "@/components/scenes/kit";
import { Landscape, ridgeAt, type Ridge } from "@/components/scenes/landscape";
import { GodRays, Foreground, DistantBirds, Lights, Lighthouse, Cliff } from "@/components/scenes/cinematic";
import { RacingScene, SynthwaveScene, CityScene, AlpineScene, ReefScene, RainScene, GardenScene } from "@/components/scenes/new-scenes";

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

/** Shared finish on every scene: a fine static film grain (one SVG noise
 * tile, drawn once) and a soft vignette. This is what takes the art from
 * "vector illustration" to "wallpaper". Both are static layers. */
function Atmosphere() {
  return (
    <>
      <div className="scene-grade" aria-hidden="true" />
      <div className="scene-vignette-soft" aria-hidden="true" />
      <svg className="scene-grain" aria-hidden="true">
        <filter id="scene-grain-f">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#scene-grain-f)" />
      </svg>
    </>
  );
}

/** Twinkling stars, dark mode only. Each is a tiny element of its own so
 * its twinkle is a compositor animation. */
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

// Sea cliffs in late-morning light: a headland with a lighthouse, the
// sun's glitter path on the water, a near cliff edge in the foreground.
const HEADLAND: [number, number][] = [[860, 590], [905, 560], [930, 528], [968, 506], [1010, 492], [1046, 486], [1080, 489], [1120, 482], [1170, 488], [1220, 476], [1280, 482], [1340, 470], [1400, 476], [1460, 468]];
const NEAR_CLIFF: [number, number][] = [[-20, 640], [60, 646], [130, 660], [190, 672], [240, 700], [280, 742], [306, 800], [322, 860], [330, 920]];

function OceanScene() {
  const light = { x: 1080, y: 230 };
  return (
    <>
      <Sky id="ocean-sky" glowX={1080} glowY={430} />
      <Stars seed={11} bandHeight={480} />
      <ShootingStar x={300} y={120} delay={-3} />
      <Clouds id="ocean-cloud" y={140} />
      <SunGlow id="ocean-sun" cx={1080} cy={230} glowR={170} />
      <StaticLayer>
        <SunBody id="ocean-sun" cx={1080} cy={230} r={46} />
      </StaticLayer>
      <GodRays id="ocean-rays" x={1080} y={230} count={8} spread={80} length={820} strength={0.75} />
      <DistantBirds y={300} count={6} duration={140} delay={-40} />
      <DistantBirds y={230} count={3} duration={170} delay={-110} size={0.8} />
      <Landscape id="coast-land" light={light} ridges={[{ y: 584, amp: 9, seed: 133, scale: 2.4, color: "var(--land-far, var(--land-1))", haze: 50 }]} />
      <Cliff id="coast-head" points={HEADLAND} color="var(--land-1)" light={light} bottom={597} />
      <Lighthouse x={1046} y={487} />
      <WaveLayer color="var(--scene-wave-1)" baseY={592} amplitude={8} waveLength={480} duration={40} opacity={0.65} />
      {/* The sun's glitter path across the water. */}
      <Lights
        color="#ffffff"
        twinkle={0.9}
        points={Array.from({ length: 24 }, (_, i) => [1080 + (((i * 73) % 120) - 60) * (1 + i / 10), 606 + i * 10, 1.1 + (i % 3) * 0.5] as [number, number, number])}
      />
      <WaveLayer color="var(--scene-wave-2)" baseY={660} amplitude={14} waveLength={360} duration={26} opacity={0.75} />
      <WaveLayer color="var(--scene-wave-3)" baseY={750} amplitude={18} waveLength={288} duration={18} />
      <Cliff id="coast-near" points={NEAR_CLIFF} color="var(--land-2, var(--land-1))" light={light} />
    </>
  );
}


// A Firewatch-style evening: layered pine ridges stepping back into haze,
// light pouring between them, a fire lookout on the far ridge.
const WOOD: Ridge[] = [
  { y: 450, amp: 120, seed: 3, sharp: true, scale: 1.4, color: "var(--land-1)", haze: 170, strata: true },
  { y: 560, amp: 50, seed: 8, scale: 1.2, color: "var(--land-2)", pines: 40, haze: 120 },
];
const TOWER = (() => {
  const at = ridgeAt(WOOD[0]);
  let best = { x: 400, y: 9999 };
  for (let x = 240; x <= 640; x += 8) if (at(x) < best.y) best = { x, y: at(x) };
  return { x: best.x, y: Math.round(best.y) };
})();

function ForestScene() {
  return (
    <>
      <Sky id="forest-sky" glowX={1040} glowY={430} />
      <Stars seed={29} bandHeight={420} />
      <ShootingStar x={200} y={90} delay={-7} />
      <SunGlow id="forest-sun" cx={1040} cy={300} glowR={210} />
      <StaticLayer>
        <SunBody id="forest-sun" cx={1040} cy={300} r={52} />
      </StaticLayer>
      <DistantBirds y={250} count={5} duration={150} delay={-30} />
      <Landscape id="forest-land" light={{ x: 1040, y: 300 }} ridges={WOOD} />
      {/* Fire lookout on stilts, with a lit cabin window. */}
      <StaticLayer>
        <g fill="var(--land-1)" stroke="var(--land-1)" strokeWidth={1.2}>
          <path d={`M${TOWER.x - 7},${TOWER.y + 4} L${TOWER.x - 4},${TOWER.y - 26} M${TOWER.x + 7},${TOWER.y + 4} L${TOWER.x + 4},${TOWER.y - 26} M${TOWER.x - 6},${TOWER.y - 8} L${TOWER.x + 6},${TOWER.y - 14} M${TOWER.x + 6},${TOWER.y - 8} L${TOWER.x - 6},${TOWER.y - 14}`} fill="none" />
          <rect x={TOWER.x - 8} y={TOWER.y - 36} width={16} height={10} />
          <path d={`M${TOWER.x - 10},${TOWER.y - 36} L${TOWER.x},${TOWER.y - 43} L${TOWER.x + 10},${TOWER.y - 36} Z`} />
        </g>
      </StaticLayer>
      <Lights points={[[TOWER.x, TOWER.y - 31, 1.6]]} twinkle={0} />
      <GodRays id="forest-rays" x={1040} y={300} count={9} spread={110} length={900} />
      <Mist id="forest-mist-1" y={590} width={1400} duration={70} delay={-15} opacity={0.5} />
      <Landscape
        id="forest-land-2"
        light={{ x: 1040, y: 300 }}
        ridges={[
          { y: 660, amp: 40, seed: 14, scale: 1, color: "var(--land-3)", pines: 72, haze: 100 },
          { y: 760, amp: 34, seed: 21, scale: 0.9, color: "var(--land-4)", pines: 112, haze: 60 },
        ]}
      />
      <Mist id="forest-mist-2" y={750} width={1200} duration={50} delay={-30} opacity={0.32} />
      <Landscape id="forest-land-3" light={{ x: 1040, y: 300 }} ridges={[{ y: 860, amp: 22, seed: 33, scale: 0.8, color: "var(--land-5)", pines: 190 }]} />
      <Fireflies seed={5} count={18} top={560} bottom={860} />
      <Foreground id="forest-fg" kind="pines" seed={7} height={130} />
    </>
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
      <SunGlow id="beach-sun" cx={720} cy={520} glowR={230} />
      <StaticLayer>
        <SunBody id="beach-sun" cx={720} cy={520} r={70} />
      </StaticLayer>
      <WaveLayer color="var(--scene-wave-1)" baseY={580} amplitude={16} waveLength={480} duration={30} opacity={0.6} />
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
      <Landscape
        id="beach-dunes"
        ridges={[
          { y: 812, amp: 18, seed: 151, scale: 1.8, color: "var(--land-2)", haze: 70 },
          { y: 868, amp: 14, seed: 153, scale: 1.3, color: "var(--land-3)" },
        ]}
      />
    </>
  );
}

// Alto-style dusk: a huge low sun, dunes and hills rimmed in gold, the
// whole sky fanned with light.
function SunsetScene() {
  const light = { x: 720, y: 470 };
  return (
    <>
      <Sky id="sunset-sky" glowX={720} glowY={520} />
      <Stars seed={61} bandHeight={340} />
      <ShootingStar x={250} y={110} delay={-5} />
      <SunGlow id="sunset-sun" cx={720} cy={470} glowR={300} />
      <StaticLayer>
        <SunBody id="sunset-sun" cx={720} cy={470} r={86} />
      </StaticLayer>
      <GodRays id="sunset-rays" x={720} y={470} count={11} spread={150} length={760} strength={0.9} />
      <DistantBirds y={330} count={7} duration={130} delay={-60} />
      <DistantBirds y={260} count={4} duration={160} delay={-10} size={0.75} />
      <Landscape
        id="dusk-land"
        light={light}
        ridges={[
          { y: 565, amp: 110, seed: 101, sharp: true, scale: 1.5, color: "var(--land-1)", haze: 220, strata: true },
          { y: 650, amp: 46, seed: 103, scale: 1.7, color: "var(--land-2)", haze: 140 },
          { y: 730, amp: 40, seed: 105, scale: 1.3, color: "var(--land-3)", haze: 100 },
          { y: 820, amp: 30, seed: 107, scale: 1.1, color: "var(--land-4)", haze: 60 },
        ]}
      />
      <Mist id="dusk-mist" y={700} width={1500} duration={80} delay={-20} opacity={0.35} />
      <Foreground id="dusk-fg" kind="grass" seed={3} height={120} />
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
      <Landscape
        id="aurora-land"
        ridges={[
          { y: 600, amp: 150, seed: 111, sharp: true, scale: 1.3, color: "var(--land-1)", snowLine: 560, haze: 160 },
          { y: 700, amp: 60, seed: 113, sharp: true, scale: 1, color: "var(--land-2)", haze: 110 },
          { y: 790, amp: 30, seed: 115, scale: 1.1, color: "var(--land-3)", pines: 70, haze: 70 },
          { y: 870, amp: 18, seed: 117, scale: 1, color: "var(--land-4)", pines: 130 },
        ]}
      />
    </>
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


function DragonScene() {
  return (
    <>
      <Sky id="dragon-sky" glowX={720} glowY={900} />
      <Stars seed={97} bandHeight={380} />
      <SunGlow id="dragon-sun" cx={1080} cy={250} glowR={220} />
      <StaticLayer>
        <SunBody id="dragon-sun" cx={1080} cy={250} r={78} />
      </StaticLayer>
      <Landscape
        id="ember-land"
        ridges={[
          { y: 560, amp: 150, seed: 121, sharp: true, scale: 1.2, color: "var(--land-1)", haze: 220 },
          { y: 670, amp: 110, seed: 123, sharp: true, scale: 0.9, color: "var(--land-2)", haze: 150 },
          { y: 770, amp: 70, seed: 125, sharp: true, scale: 0.7, color: "var(--land-3)", haze: 100 },
          { y: 860, amp: 30, seed: 127, sharp: true, scale: 0.6, color: "var(--land-4)" },
        ]}
      />
      <Embers />
    </>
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
      <Landscape
        id="sakura-land"
        ridges={[
          {
            y: 600,
            amp: 30,
            seed: 81,
            scale: 2,
            color: "var(--land-1)",
            haze: 170,
            extra: () => (
              <>
                {/* A distant snow-capped cone, Fuji-style. */}
                <path d="M640 610 C760 520 880 380 940 330 L990 330 C1050 380 1170 520 1290 610 Z" fill="var(--land-1)" />
                <path d="M940 330 C918 352 900 372 884 392 C904 388 914 400 930 394 C946 406 958 392 972 398 C986 390 1000 400 1012 392 C1028 396 1040 390 1048 394 C1032 372 1012 350 990 330 Z" fill="var(--land-snow)" />
              </>
            ),
          },
          { y: 680, amp: 34, seed: 83, scale: 1.3, color: "var(--land-2)", haze: 110 },
          { y: 760, amp: 26, seed: 85, scale: 0.16, color: "var(--land-3)", haze: 80 },
          { y: 850, amp: 22, seed: 87, scale: 0.9, color: "var(--land-4)" },
        ]}
      />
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

function DinoScene() {
  const smoke = Array.from({ length: 6 }, (_, i) => ({ size: 40 + i * 6, duration: 9 + (i % 3) * 2, delay: -i * 1.7 }));
  return (
    <>
      <Sky id="dino-sky" glowX={1040} glowY={520} />
      <Stars seed={71} bandHeight={360} />
      <SunGlow id="dino-sun" cx={1040} cy={230} glowR={200} />
      <StaticLayer>
        <SunBody id="dino-sun" cx={1040} cy={230} r={64} />
      </StaticLayer>
      <Landscape
        id="dino-far"
        ridges={[
          {
            y: 560,
            amp: 70,
            seed: 61,
            sharp: true,
            scale: 1.7,
            color: "var(--land-1)",
            haze: 180,
            extra: () => (
              <>
                {/* The volcano: a broad cone with a glowing crater. */}
                <path d="M380 640 C470 560 560 420 604 372 L656 372 C700 420 790 560 880 640 Z" fill="var(--land-1)" />
                <path d="M604 372 L618 392 L630 380 L644 394 L656 372 Z" fill="var(--scene-sun)" opacity={0.75} />
              </>
            ),
          },
        ]}
      />
      <div className="absolute inset-0" aria-hidden="true">
        {smoke.map((p, i) => (
          <span
            key={i}
            className="scene-smoke"
            style={{ left: ux(630 - p.size / 2), top: uy(360 - p.size / 2), width: ulen(p.size), height: ulen(p.size), animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }}
          />
        ))}
      </div>
      <Landscape id="dino-mid" ridges={[{ y: 640, amp: 26, seed: 63, scale: 0.18, color: "var(--land-2)", haze: 110 }]} />
      <Landscape
        id="dino-near"
        ridges={[
          { y: 730, amp: 24, seed: 67, scale: 0.24, color: "var(--land-3)", haze: 80 },
          {
            y: 830,
            amp: 22,
            seed: 71,
            scale: 0.9,
            color: "var(--land-4)",
          },
        ]}
      />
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
      {/* A planet's limb along the bottom, with a thin lit atmosphere. */}
      <StaticLayer>
        <defs>
          <radialGradient id="planet-body" cx="720" cy="2150" r="1420" gradientUnits="userSpaceOnUse">
            <stop offset="0.9" stopColor="#120c2e" />
            <stop offset="1" stopColor="#2c2167" />
          </radialGradient>
          <radialGradient id="planet-air" cx="720" cy="2150" r="1480" gradientUnits="userSpaceOnUse">
            <stop offset="0.93" stopColor="var(--scene-nebula-2)" stopOpacity="0" />
            <stop offset="0.965" stopColor="var(--scene-nebula-2)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--scene-nebula-2)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={720} cy={2150} r={1480} fill="url(#planet-air)" />
        <circle cx={720} cy={2150} r={1420} fill="url(#planet-body)" />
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
export function StaticScene({ scene, className }: { scene: Exclude<Scene, "classic" | "custom">; className?: string }) {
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
        <NewScenes scene={scene} />
        <Atmosphere />
      </div>
    </div>
  );
}

function NewScenes({ scene }: { scene: Scene }) {
  return (
    <>
      {scene === "racing" && <RacingScene />}
      {scene === "synthwave" && <SynthwaveScene />}
      {scene === "city" && <CityScene />}
      {scene === "alpine" && <AlpineScene />}
      {scene === "reef" && <ReefScene />}
      {scene === "rain" && <RainScene />}
      {scene === "garden" && <GardenScene />}
    </>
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
        style={customBackgroundStyle(customTheme)}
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
        <NewScenes scene={scene} />
        <Atmosphere />
      </div>
    </div>
  );
}
