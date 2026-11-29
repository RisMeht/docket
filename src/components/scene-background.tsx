"use client";

import { memo, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { sceneAsset } from "@/lib/theme-scenes";
import { useTheme, type Scene } from "@/components/theme-provider";
import { customBackgroundStyle, type ExtractedTheme } from "@/lib/image-theme";
import { VB_W, VB_H, ux, uy, ulen, StaticLayer, Stars, SunBody } from "@/components/scenes/kit";
import { Landscape } from "@/components/scenes/landscape";
import { GodRays, Foreground, DistantBirds, Glow as Emissive } from "@/components/scenes/cinematic";
import { RacingScene, SynthwaveScene, CityScene } from "@/components/scenes/new-scenes";
import christmasEvePoints from "@/components/scenes/christmas-eve-points.json";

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

function ShootingStar({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <div className="scene-stars" aria-hidden="true">
      <span className="scene-shooting" style={{ left: ux(x), top: uy(y), animationDelay: `${delay}s` }} />
    </div>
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
        {scene === "dragon" && <DragonScene />}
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
      {scene === "village" && <ChristmasEveLive />}
      {scene === "dragon" && <DragonScene />}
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
/** Christmas mode shows the Christmas Eve background over any other. */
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

/** Christmas Eve, alive: three depths of gentle snowfall, twinkling
 * lights, a breathing star and flickering windows (points from
 * scripts/themes/christmas-eve.js). Each spark is its own small element over a frame
 * cover-fit like the picture, animated with transform and opacity only.
 * Both modes' sparks are here; the layer's data-scene-theme picks one.
 * Reduced motion and calm mode keep it still (see .xmas-* in themes.css). */
function ChristmasEveLive() {
  const flakes = (n: number, seedK: number, min: number, max: number) =>
    Array.from({ length: n }, (_, i) => {
      const r = (k: number) => (((i + 1) * 9301 * (k + seedK)) % 997) / 997;
      return { left: `${r(1) * 100}%`, size: min + r(2) * (max - min), dur: 11 + r(3) * 12, delay: -r(4) * 20, drift: `${(r(5) - 0.5) * 120}px` };
    });
  const far = flakes(36, 3, 1.5, 3), mid = flakes(22, 7, 3, 5), near = flakes(8, 13, 6, 9);
  const snow = (list: typeof far, k: number, cls = "") => (
    <div className={`snow-layer ${cls}`} style={{ position: "absolute" }}>
      {list.map((f, i) => <i key={i} style={{ left: f.left, width: f.size, height: f.size, animationDuration: `${f.dur * k}s`, animationDelay: `${f.delay}s`, ["--drift" as string]: f.drift }} />)}
    </div>
  );
  // Lights on the tree and the eaves twinkle, the star breathes, and the
  // windows and lanterns flicker like candlelight.
  const COLORS = ["#ff7a72", "#ffd86e", "#fff6e0", "#7ee0a4", "#8cc8ff"];
  const sparks = (mode: "light" | "dark") => {
    const p = christmasEvePoints[mode] as { lights: number[][]; windows: number[][]; lanterns: number[][]; star: number[] };
    const at = (x: number, y: number) => ({ left: `${x * 100}%`, top: `${y * 100}%` });
    return (
      <div className={`xmas-frame xmas-sparks-${mode}`}>
        {/* Lights in five strands and windows in three, each strand one
            animation (not one per light): see the note in themes.css. */}
        {[0, 1, 2, 3, 4].map((g) => (
          <span key={`l${g}`} className="xmas-strand xmas-twinkle" style={{ animationDelay: `${-g * 6.1}s`, animationDuration: `${(2.8 + g * 0.6) * 6}s` }}>
            {p.lights.map(([x, y, c], i) => i % 5 === g && <i key={i} className="xmas-light" style={{ ...at(x, y), ["--s" as string]: 22, ["--c" as string]: COLORS[c] }} />)}
          </span>
        ))}
        {[0, 1, 2].map((g) => (
          <span key={`w${g}`} className="xmas-strand xmas-flicker" style={{ animationDelay: `${-g * 7.6}s`, animationDuration: `${(5 + g) * 4}s` }}>
            {p.windows.map(([x, y], i) => i % 3 === g && <i key={i} className="xmas-glow" style={{ ...at(x, y), ["--s" as string]: 70 }} />)}
            {g === 0 && p.lanterns.map(([x, y], i) => <i key={`n${i}`} className="xmas-glow" style={{ ...at(x, y), ["--s" as string]: 60 - i * 8 }} />)}
          </span>
        ))}
        <i className="xmas-star" style={{ ...at(p.star[0], p.star[1]), ["--s" as string]: 120 }} />
      </div>
    );
  };
  return (
    <div className="xmas-live absolute inset-0">
      {sparks("light")}
      {sparks("dark")}
      {snow(far, 1.4, "xmas-snow-far")}
      {snow(mid, 1)}
      {snow(near, 0.7, "xmas-snow-near")}
    </div>
  );
}
