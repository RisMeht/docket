"use client";
import villagePoints from "@/components/scenes/village-points.json";

import { memo, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { sceneAsset } from "@/lib/theme-scenes";
import { useTheme, type Scene } from "@/components/theme-provider";
import { customBackgroundStyle, type ExtractedTheme } from "@/lib/image-theme";
import { VB_W, VB_H, VIEWBOX, ux, uy, ulen, StaticLayer, Stars, SunBody } from "@/components/scenes/kit";
import { Landscape, Reflection, ridgeAt, type Ridge } from "@/components/scenes/landscape";
import { GodRays, Foreground, DistantBirds, Lights, Lighthouse, Cliff, Glow as Emissive } from "@/components/scenes/cinematic";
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
  const light = { x: 720, y: 520 };
  return (
    <>
      <Sky id="beach-sky" glowX={720} glowY={560} />
      <Stars seed={47} bandHeight={360} />
      <ShootingStar x={1000} y={100} delay={-2} />
      <Clouds id="beach-cloud" y={110} />
      <SunGlow id="beach-sun" cx={720} cy={520} glowR={260} />
      <StaticLayer>
        <SunBody id="beach-sun" cx={720} cy={520} r={74} />
      </StaticLayer>
      <GodRays id="beach-rays" x={720} y={520} count={12} spread={170} length={700} strength={0.85} />
      <DistantBirds y={300} count={6} duration={130} delay={-20} />
      <DistantBirds y={380} count={3} duration={180} delay={-90} size={0.7} />
      <WaveLayer color="var(--scene-wave-1)" baseY={584} amplitude={8} waveLength={480} duration={36} opacity={0.7} />
      {/* The sun's road across the water. */}
      <Lights color="#fff6dc" twinkle={0.9} points={Array.from({ length: 26 }, (_, i) => [720 + (((i * 71) % 110) - 55) * (1 + i / 9), 596 + i * 6.5, 1.2 + (i % 3) * 0.6] as [number, number, number])} />
      <WaveLayer color="var(--scene-wave-2)" baseY={660} amplitude={12} waveLength={360} duration={22} opacity={0.8} />
      <Landscape
        id="beach-dunes"
        light={light}
        ridges={[
          {
            y: 742,
            amp: 26,
            seed: 149,
            scale: 1.6,
            color: "var(--land-1, var(--land-2))",
            haze: 60,
            extra: (at) => (
              <g fill="var(--land-fg)" opacity={0.75}>
                {/* Two far palms on the dune crest: specks, not props. */}
                {[1192, 1214].map((x, i) => {
                  const y = at(x);
                  const h = 46 - i * 8;
                  return (
                    <g key={x}>
                      <path d={`M${x},${y} q${4 + i},${-h * 0.5} ${2 + i * 2},${-h}`} stroke="var(--land-fg)" strokeWidth={2.2} fill="none" />
                      {[-60, -25, 10, 45].map((a) => (
                        <path key={a} d={`M${x + 2 + i * 2},${Math.round(y - h)} q${Math.round(Math.cos(((a - 90) * Math.PI) / 180) * 9 + a / 6)},${-6} ${Math.round(Math.cos((a * Math.PI) / 180) * 16 * Math.sign(a || 1))},${Math.round(8 + Math.abs(a) / 10)}`} stroke="var(--land-fg)" strokeWidth={2} fill="none" strokeLinecap="round" />
                      ))}
                    </g>
                  );
                })}
              </g>
            ),
          },
          { y: 812, amp: 20, seed: 151, scale: 1.8, color: "var(--land-2)", haze: 70 },
          { y: 868, amp: 14, seed: 153, scale: 1.3, color: "var(--land-3)" },
        ]}
      />
      <Mist id="beach-haze" y={700} width={1500} duration={60} delay={-10} opacity={0.3} />
      <Foreground id="beach-fg" kind="grass" seed={9} height={90} side="right" />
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

const AUR: Ridge[] = [
  { y: 560, amp: 150, seed: 111, sharp: true, scale: 1.3, color: "var(--land-1)", snowLine: 520, haze: 160, strata: true },
  { y: 650, amp: 60, seed: 113, sharp: true, scale: 1, color: "var(--land-2)", haze: 110 },
];

function AuroraScene() {
  const light = { x: 1200, y: 180 };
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
      <AuroraCurtain id="aur-a" baseY={400} height={330} amplitude={46} waveLength={640} low="var(--scene-aurora-1)" high="var(--scene-aurora-3)" duration={16} delay={0} />
      <AuroraCurtain id="aur-b" baseY={310} height={260} amplitude={36} waveLength={520} low="var(--scene-aurora-2)" high="var(--scene-aurora-3)" duration={21} delay={-7} rayGap={12} />
      <AuroraCurtain id="aur-c" baseY={480} height={200} amplitude={28} waveLength={760} low="var(--scene-aurora-1)" high="var(--scene-aurora-2)" duration={13} delay={-4} rayGap={20} />
      <Landscape id="aurora-land" light={light} ridges={AUR} />
      <Reflection id="aurora-lake" ridges={AUR} light={light} waterline={700} opacity={0.55} />
      <Landscape id="aurora-shore" light={light} ridges={[{ y: 800, amp: 22, seed: 115, scale: 1.1, color: "var(--land-3)", pines: 64, haze: 50 }]} />
      {/* A hut on the far shore with one warm window. */}
      <StaticLayer>
        <rect x={386} y={772} width={26} height={16} fill="var(--land-3)" />
        <path d="M382 773 L399 761 L416 773 Z" fill="var(--land-snow)" />
      </StaticLayer>
      <Lights points={[[399, 780, 1.8]]} twinkle={0} />
      <Landscape id="aurora-near" light={light} ridges={[{ y: 870, amp: 18, seed: 117, scale: 1, color: "var(--land-4)", pines: 130 }]} />
      <Foreground id="aurora-fg" kind="pines" seed={13} height={140} />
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


// Volcanic country at dusk: ridges lit red from below, lava running in
// the valleys, ash in the air and sparks rising.
function DragonScene() {
  const light = { x: 1080, y: 250 };
  return (
    <>
      <Sky id="dragon-sky" glowX={720} glowY={900} />
      <Stars seed={97} bandHeight={380} />
      <SunGlow id="dragon-sun" cx={1080} cy={250} glowR={240} />
      <StaticLayer>
        <SunBody id="dragon-sun" cx={1080} cy={250} r={80} />
      </StaticLayer>
      <GodRays id="ember-rays" x={1080} y={250} count={7} spread={80} length={760} strength={0.55} />
      <DistantBirds y={200} count={3} duration={180} delay={-60} size={1.4} />
      <Landscape
        id="ember-land"
        light={light}
        ridges={[
          { y: 560, amp: 150, seed: 121, sharp: true, scale: 1.2, color: "var(--land-1)", haze: 220, strata: true },
          { y: 670, amp: 110, seed: 123, sharp: true, scale: 0.9, color: "var(--land-2)", haze: 150, strata: true },
        ]}
      />
      <Emissive d="M180 690 C240 712 300 706 360 730 S470 760 520 790 S600 840 640 900" color="var(--scene-lava, #ff7a2f)" width={3.5} blur={8} />
      <Emissive d="M980 700 C1010 730 1060 740 1100 770 S1180 820 1220 900" color="var(--scene-lava, #ff7a2f)" width={2.6} blur={7} />
      <Mist id="ember-ash" y={650} width={1500} duration={70} delay={-25} opacity={0.4} />
      <Landscape
        id="ember-near"
        light={light}
        ridges={[
          { y: 770, amp: 70, seed: 125, sharp: true, scale: 0.7, color: "var(--land-3)", haze: 100 },
          { y: 860, amp: 30, seed: 127, sharp: true, scale: 0.6, color: "var(--land-4)" },
        ]}
      />
      <Embers />
      <Foreground id="ember-fg" kind="rocks" seed={21} height={110} />
    </>
  );
}

function SakuraScene() {
  const light = { x: 380, y: 220 };
  const petals = Array.from({ length: 16 }, (_, i) => ({
    left: `${(i * 29 + 5) % 100}%`,
    size: 7 + (i % 4),
    duration: 13 + ((i * 5) % 10),
    delay: -((i * 7) % 18),
  }));
  return (
    <>
      <Sky id="sakura-sky" glowX={380} glowY={420} />
      <Stars seed={53} bandHeight={400} />
      <SunGlow id="sakura-sun" cx={380} cy={220} glowR={190} />
      <StaticLayer>
        <SunBody id="sakura-sun" cx={380} cy={220} r={54} />
      </StaticLayer>
      <GodRays id="sakura-rays" x={380} y={220} count={7} spread={80} length={760} strength={0.6} />
      <DistantBirds y={300} count={5} duration={150} delay={-80} />
      <Landscape
        id="sakura-land"
        light={light}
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
                <path d="M940 330 C900 372 820 470 660 606" fill="none" stroke="var(--land-rim)" strokeWidth={2} opacity={0.7} />
              </>
            ),
          },
          {
            y: 680,
            amp: 34,
            seed: 83,
            scale: 1.3,
            color: "var(--land-2)",
            haze: 110,
            extra: (at) => {
              // A small pagoda on the hill, far off.
              const x = 520;
              const y = Math.round(at(x));
              return (
                <g fill="var(--land-2)">
                  {[0, 1, 2, 3].map((k) => (
                    <g key={k}>
                      <rect x={x - 7 + k} y={y - 12 - k * 11} width={14 - k * 2} height={9} />
                      <path d={`M${x - 14 + k * 1.5},${y - 12 - k * 11} Q${x},${y - 18 - k * 11} ${x + 14 - k * 1.5},${y - 12 - k * 11} Z`} />
                    </g>
                  ))}
                  <rect x={x - 1} y={y - 62} width={2} height={14} />
                </g>
              );
            },
          },
          { y: 760, amp: 26, seed: 85, scale: 0.16, color: "var(--land-3)", haze: 80 },
          { y: 850, amp: 22, seed: 87, scale: 0.9, color: "var(--land-4)" },
        ]}
      />
      <Mist id="sakura-mist" y={660} width={1500} duration={80} delay={-30} opacity={0.35} />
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

// A humid prehistoric valley: jungle ridges dissolving into steam, a
// smoking volcano, and a herd of long-necks tiny in the haze for scale.
function DinoScene() {
  const light = { x: 1040, y: 230 };
  const smoke = Array.from({ length: 6 }, (_, i) => ({ size: 40 + i * 6, duration: 9 + (i % 3) * 2, delay: -i * 1.7 }));
  // Sauropod silhouette at a given spot, small (they're far away).
  const herd = (at: (x: number) => number) =>
    [[960, 0.42], [1010, 0.34], [1046, 0.3]].map(([x, k]) => {
      const y = Math.round(at(x) + 2);
      return <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M0 0 C-2 -18 -10 -34 -6 -62 C-4 -74 6 -78 10 -72 C4 -70 2 -62 4 -50 C8 -38 18 -30 34 -30 C52 -30 66 -24 76 -14 C84 -8 96 -6 110 -10 C98 -2 86 0 78 0 L76 14 L70 14 L68 2 L40 2 L38 14 L32 14 L30 0 Z" fill="var(--land-2)" />;
    });
  return (
    <>
      <Sky id="dino-sky" glowX={1040} glowY={520} />
      <Stars seed={71} bandHeight={360} />
      <SunGlow id="dino-sun" cx={1040} cy={230} glowR={220} />
      <StaticLayer>
        <SunBody id="dino-sun" cx={1040} cy={230} r={64} />
      </StaticLayer>
      <GodRays id="dino-rays" x={1040} y={230} count={9} spread={100} length={820} strength={0.7} />
      <DistantBirds y={170} count={3} duration={170} delay={-30} size={1.5} />
      <Landscape
        id="dino-far"
        light={light}
        ridges={[
          {
            y: 560,
            amp: 70,
            seed: 61,
            sharp: true,
            scale: 1.7,
            color: "var(--land-1)",
            haze: 180,
            strata: true,
            extra: () => (
              <>
                {/* The volcano: a broad cone with a glowing crater. */}
                <path d="M380 640 C470 560 560 420 604 372 L656 372 C700 420 790 560 880 640 Z" fill="var(--land-1)" />
                <path d="M604 372 L618 392 L630 380 L644 394 L656 372 Z" fill="var(--scene-sun)" opacity={0.75} />
                <path d="M656 372 C700 420 790 560 880 640" fill="none" stroke="var(--land-rim)" strokeWidth={2} opacity={0.6} />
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
      <Landscape id="dino-mid" light={light} ridges={[{ y: 640, amp: 26, seed: 63, scale: 0.18, color: "var(--land-2)", haze: 110, extra: herd }]} />
      <Mist id="dino-steam" y={660} width={1500} duration={75} delay={-12} opacity={0.5} />
      <Landscape
        id="dino-near"
        light={light}
        ridges={[
          { y: 730, amp: 24, seed: 67, scale: 0.24, color: "var(--land-3)", haze: 80 },
          { y: 830, amp: 22, seed: 71, scale: 0.9, color: "var(--land-4)" },
        ]}
      />
      <Mist id="dino-steam-2" y={800} width={1300} duration={55} delay={-35} opacity={0.3} />
      <Foreground id="dino-fg" kind="ferns" seed={17} height={130} />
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
      {/* Dark dust lanes across the nebula, and a far starfield drifting. */}
      <StaticLayer>
        <defs>
          <filter id="gal-dust" filterUnits="userSpaceOnUse" x="-200" y="-200" width="1840" height="1300">
            <feGaussianBlur stdDeviation="16" />
          </filter>
        </defs>
        <g filter="url(#gal-dust)" opacity={0.55}>
          <path d="M-60 760 C220 660 420 720 640 610 S 960 430 1240 480" stroke="var(--scene-dust, rgba(8,4,24,0.85))" strokeWidth={34} fill="none" />
          <path d="M80 330 C300 260 520 360 700 270" stroke="var(--scene-dust, rgba(8,4,24,0.85))" strokeWidth={26} fill="none" />
        </g>
      </StaticLayer>
      <span className="scene-sprite scene-stardrift" aria-hidden="true" style={{ left: ux(-300), top: uy(0), width: ulen(2040), height: ulen(900) }} />
      <span className="scene-sprite scene-stardrift scene-stardrift-near" aria-hidden="true" style={{ left: ux(-300), top: uy(0), width: ulen(2040), height: ulen(900) }} />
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

/** The picture of a scene (scripts/scene-thumbs.mjs, "-bg"). */
export const scenePicture = (scene: string, mode: "light" | "dark") => sceneAsset(scene, mode, "-bg");

type Phase = "in" | "out" | "prep" | "still";

/**
 * One background layer: the scene's picture, drifting slowly, plus the
 * real scene component in "details" mode, where CSS hides and stills
 * everything but a few small sprites (fireflies, embers, stars...). Each
 * layer pins its own scene and light/dark (data-scene, data-scene-theme),
 * so an outgoing layer keeps its colours while the next one fades in.
 */
function SceneLayer({ scene, customTheme, mode, phase, onReady, onDone }: { scene: Scene; customTheme: ExtractedTheme | null; mode: "light" | "dark"; phase: Phase; onReady?: () => void; onDone?: () => void }) {
  const cls = `scene-backdrop${phase === "in" ? " scene-in" : phase === "out" ? " scene-out" : phase === "prep" ? " scene-prep" : ""}`;
  const fireReady = useEffectEvent(() => onReady?.());
  const imgRef = useRef<HTMLImageElement>(null);
  const isScene = scene !== "classic" && scene !== "custom";
  const src = isScene ? scenePicture(scene, mode) : null;
  useEffect(() => {
    // Ready to show once the picture is decoded (never half-drawn); a
    // missing or broken picture still reveals rather than hanging.
    if (!src) {
      fireReady();
      return;
    }
    const img = imgRef.current;
    let live = true;
    let fired = false;
    const go = () => {
      if (live && !fired) {
        fired = true;
        fireReady();
      }
    };
    if (!img) {
      go();
      return;
    }
    const shown = () => img.setAttribute("data-loaded", "");
    (img.complete ? img.decode() : new Promise<void>((res) => img.addEventListener("load", () => res(img.decode()), { once: true })))
      .catch(() => {})
      .then(() => {
        shown();
        go();
      });
    img.addEventListener("error", go, { once: true });
    // A slow or stalled download (airport wifi) must not keep the layer
    // hidden: after a moment show it anyway with the 4 KB thumbnail behind,
    // and the full picture fades in whenever it arrives.
    const late = setTimeout(go, 900);
    return () => {
      live = false;
      clearTimeout(late);
    };
  }, [src]);
  const end = (e: React.AnimationEvent) => e.target === e.currentTarget && onDone?.();
  if (scene === "classic") return <div className={cls} data-scene="classic" aria-hidden="true" style={{ background: "var(--background)" }} onAnimationEnd={end} />;
  if (scene === "custom") {
    if (!customTheme) return null;
    return <div className={cls} data-scene="custom" aria-hidden="true" style={customBackgroundStyle(customTheme)} onAnimationEnd={end} />;
  }
  return (
    // The 4 KB thumbnail paints at once (slow or flaky wifi), and the full
    // picture loads over it.
    <div className={cls} data-scene={scene} data-scene-theme={mode} aria-hidden="true" onAnimationEnd={end} style={{ backgroundImage: `url(${sceneAsset(scene, mode)})`, backgroundSize: "cover", backgroundPosition: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={imgRef} className="scene-picture" src={src!} alt="" decoding="async" fetchPriority="high" draggable={false} />
      <div className="scene-details absolute inset-0">
        <SceneArt scene={scene} />
      </div>
    </div>
  );
}

/** The scene component, memoized so a crossfade or any parent re-render
 * never rebuilds it. In the app it only supplies the live details. */
const SceneArt = memo(function SceneArt({ scene }: { scene: Exclude<Scene, "classic" | "custom"> }) {
  return (
    <div className="scene-stage">
      {scene === "village" && <VillageSnow />}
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
    </div>
  );
});

type Stage = "prep" | "in" | "shown";
type Layer = { key: number; scene: Scene; custom: ExtractedTheme | null; mode: "light" | "dark"; stage: Stage };

/**
 * The app background. A change (scene, light/dark, custom photo) mounts a
 * new layer hidden ("prep"); when its picture has decoded it crossfades in
 * over the old one ("in"), then the old one is removed ("shown"). Fast
 * clicking keeps only the layer on screen plus the newest pick.
 */
const watchXmas = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-xmas-scene"] });
  return () => mo.disconnect();
};
/** Christmas mode shows the Christmas Eve village over any background. */
function useXmasScene() {
  return useSyncExternalStore(watchXmas, () => document.documentElement.hasAttribute("data-xmas-scene"), () => false);
}

export function SceneBackground() {
  const { scene: chosen, customTheme: chosenCustom, theme: mode } = useTheme();
  const xmas = useXmasScene();
  const scene: Scene = xmas ? "village" : chosen;
  const customTheme = xmas ? null : chosenCustom;
  const pathname = usePathname();
  const [layers, setLayers] = useState<Layer[]>(() => [{ key: 0, scene, custom: customTheme, mode, stage: "shown" }]);
  const top = layers[layers.length - 1];
  if (top.scene !== scene || top.custom !== customTheme || top.mode !== mode) {
    // Adjusting state during render (React's documented pattern).
    // An incoming picture keeps its current fade when another is picked.
    // Promoting it to "shown" here snapped its opacity straight to 1.
    const onScreen = layers.filter((l) => l.stage !== "prep");
    setLayers([...onScreen, { key: top.key + 1, scene, custom: customTheme, mode, stage: "prep" }]);
  }

  const reveal = (key: number) =>
    setLayers((ls) => {
      const t = ls[ls.length - 1];
      if (t.key !== key || t.stage !== "prep") return ls;
      // Nothing under it, or the tab is hidden: just show it.
      if (ls.length === 1 || document.hidden) return [{ ...t, stage: "shown" }];
      return [...ls.slice(0, -1), { ...t, stage: "in" }];
    });
  const settle = (key: number) => setLayers((ls) => {
    const index = ls.findIndex((l) => l.key === key && l.stage === "in");
    if (index < 0) return ls;
    // Only discard layers covered by this now-opaque picture. A newer
    // loading/fading choice remains intact; stale callbacks do nothing.
    return [{ ...ls[index], stage: "shown" }, ...ls.slice(index + 1)];
  });

  // Backstops: a picture that never decodes still shows; a fade whose
  // animationend is skipped still finishes.
  const prepKey = top.stage === "prep" ? top.key : null;
  useEffect(() => {
    if (prepKey === null) return;
    const t = setTimeout(() => reveal(prepKey), 4000);
    return () => clearTimeout(t);
  }, [prepKey]);
  const fadeKey = top.stage === "in" ? top.key : null;
  useEffect(() => {
    if (fadeKey === null) return;
    const t = setTimeout(() => setLayers((ls) => (ls[ls.length - 1].key === fadeKey ? [{ ...ls[ls.length - 1], stage: "shown" }] : ls)), 900);
    return () => clearTimeout(t);
  }, [fadeKey]);

  if (pathname === "/") return null;

  return (
    <>
      {layers.map((l, i) => {
        const last = i === layers.length - 1;
        let phase: Phase = "still";
        if (last && l.stage === "prep") phase = "prep";
        else if (l.stage === "in") phase = "in";
        return (
          <SceneLayer
            key={l.key}
            scene={l.scene}
            customTheme={l.custom}
            mode={l.mode}
            phase={phase}
            onReady={last && l.stage === "prep" ? () => reveal(l.key) : undefined}
            onDone={l.stage === "in" ? () => settle(l.key) : undefined}
          />
        );
      })}
    </>
  );
}

/** Winter village (Christmas Eve), alive: twinkling string and tree lights,
 * a glowing star, warm windows and lamps that flicker, chimney smoke,
 * sparkling snow, three depths of snowfall, and at night a shimmering
 * aurora, shooting stars and Santa's sleigh across the moon. Drawn over the
 * painted picture in its own coordinates (cover-fit, like the picture).
 * Everything moves with transform/opacity only; reduced motion and calm
 * mode keep it still (see .vl-* in globals.css). */
function VillageSnow() {
  const COLORS = ["#ff5a5a", "#ffd34d", "#4ade80", "#5aa8ff", "#ff6fb5"];
  const flakes = (n: number, seedK: number, min: number, max: number) =>
    Array.from({ length: n }, (_, i) => {
      const r = (k: number) => (((i + 1) * 9301 * (k + seedK)) % 997) / 997;
      return { left: `${r(1) * 100}%`, size: min + r(2) * (max - min), dur: 9 + r(3) * 12, delay: -r(4) * 20, drift: `${(r(5) - 0.5) * 120}px` };
    });
  const far = flakes(40, 3, 1.5, 3), mid = flakes(26, 7, 3, 5), near = flakes(10, 13, 6, 10);
  const p = villagePoints as { bulbs: number[][]; tree: number[][]; chimneys: number[][]; windows: number[][]; lamps: number[][]; sparkles: number[][]; star: number[] | null; moon: number[] };
  const lights = [...p.bulbs, ...p.tree];
  return (
    <>
      <svg className="absolute inset-0 size-full" viewBox="0 0 2560 1600" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <linearGradient id="vl-aur" x1="0" x2="1">
            <stop stopColor="#34d399" stopOpacity="0" />
            <stop offset=".35" stopColor="#34d399" stopOpacity=".5" />
            <stop offset=".7" stopColor="#22d3ee" stopOpacity=".35" />
            <stop offset="1" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Night sky: aurora curtains, a shooting star, the sleigh. */}
        <g className="vl-night">
          <path className="vl-aurora" d="M-200 330 C300 170 800 420 1300 250 S2200 150 2760 320 L2760 380 C2200 250 1800 360 1300 340 S300 290 -200 430Z" fill="url(#vl-aur)" />
          <path className="vl-aurora vl-aurora-2" d="M100 210 C600 110 1100 290 1600 160 S2300 110 2760 190 L2760 230 C2200 170 1900 240 1500 235 S700 200 100 270Z" fill="url(#vl-aur)" />
          <g className="vl-shoot"><path d="M0 0 L-180 70" stroke="url(#vl-aur)" strokeWidth="3" strokeLinecap="round" /><circle r="3.5" fill="#fff" /></g>
          <g className="vl-shoot vl-shoot-2"><path d="M0 0 L-140 54" stroke="#fff" strokeOpacity=".7" strokeWidth="2.4" strokeLinecap="round" /><circle r="3" fill="#fff" /></g>
        </g>
        <g className="vl-sleigh" style={{ ["--my" as string]: `${p.moon[1]}px` }}>
          <Sleigh />
        </g>
        {p.chimneys.map(([x, y], i) => (
          <g key={`c${i}`} className="vl-smoke" style={{ animationDelay: `${-i * 1.3}s` }}>
            {[0, 1, 2].map((k) => <circle key={k} className="vl-puff" cx={x} cy={y - 10} r={9 + k * 4} style={{ animationDelay: `${-k * 1.6 - i * 0.9}s` }} />)}
          </g>
        ))}
        {p.windows.map(([x, y, w, h], i) => (
          <rect key={`w${i}`} className="vl-window" x={x - w / 2 - 6} y={y - h / 2 - 6} width={w + 12} height={h + 12} rx={8} style={{ animationDelay: `${-(i * 1.7) % 7}s`, animationDuration: `${5 + (i % 4)}s` }} />
        ))}
        {p.lamps.map(([x, y], i) => <circle key={`l${i}`} className="vl-lamp" cx={x} cy={y} r={60} style={{ animationDelay: `${-i * 0.8}s` }} />)}
        {lights.map(([x, y, c], i) => (
          <circle key={`b${i}`} className="vl-bulb" cx={x} cy={y} r={12} fill={COLORS[c]} style={{ animationDelay: `${(i * 0.29) % 2.2}s` }} />
        ))}
        {p.star && <circle className="vl-star" cx={p.star[0]} cy={p.star[1]} r={54} fill="#ffe28a" />}
        {p.sparkles.map(([x, y], i) => (
          <path key={`s${i}`} className="vl-sparkle" d={`M${x - 7} ${y} H${x + 7} M${x} ${y - 7} V${y + 7}`} style={{ animationDelay: `${-(i * 0.73) % 6}s` }} />
        ))}
      </svg>
      <div className="snow-layer vl-snow-far" style={{ position: "absolute" }}>
        {far.map((f, i) => <i key={i} style={{ left: f.left, width: f.size, height: f.size, animationDuration: `${f.dur * 1.4}s`, animationDelay: `${f.delay}s`, ["--drift" as string]: f.drift }} />)}
      </div>
      <div className="snow-layer" style={{ position: "absolute" }}>
        {mid.map((f, i) => <i key={i} style={{ left: f.left, width: f.size, height: f.size, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ["--drift" as string]: f.drift }} />)}
      </div>
      <div className="snow-layer vl-snow-near" style={{ position: "absolute" }}>
        {near.map((f, i) => <i key={i} style={{ left: f.left, width: f.size, height: f.size, animationDuration: `${f.dur * 0.7}s`, animationDelay: `${f.delay}s`, ["--drift" as string]: f.drift }} />)}
      </div>
    </>
  );
}

/** Santa's sleigh and three reindeer, as one silhouette (our own drawing). */
function Sleigh() {
  const deer = (x: number) => (
    <g key={x} transform={`translate(${x} 0)`}>
      <path d="M0 0 q14 -10 34 -4 q8 -10 14 -8 l-2 6 q6 2 4 8 q-10 0 -14 6 q-6 10 -22 8 l-4 14 -4 0 2 -14 q-6 0 -10 -2 l-6 14 -4 0 4 -16 q-4 -4 -2 -12z" />
      <path d="M44 -12 l-6 -12 m4 8 l6 -8 m-10 4 l-8 -6" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  );
  return (
    <g className="vl-sleigh-shape" transform="scale(1.4)">
      <path d="M-6 6 q8 0 10 -12 l40 0 q10 0 12 -10 l6 0 q-2 18 -18 22 l-40 0 q-6 12 -14 8 q12 6 50 0" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M8 -6 l38 0 q4 -16 -10 -18 l-14 0 q-2 -10 -10 -10 q-6 2 -4 10z" />
      <circle cx="18" cy="-32" r="6" />
      <path d="M58 -14 L95 -10 M95 -10 L150 -12 M150 -12 L205 -14" stroke="currentColor" strokeWidth="1.4" opacity=".8" />
      {[95, 150, 205].map(deer)}
    </g>
  );
}
