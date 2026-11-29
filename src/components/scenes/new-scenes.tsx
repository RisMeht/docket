/*
 * The newer scenes. Same model as scene-background.tsx: static art is drawn
 * once into StaticLayer SVGs; everything that moves is its own small element
 * animated with transform/opacity (CSS under "Scenes, part two" in
 * globals.css), so the compositor runs it without repainting. Colours come
 * from --scene-* variables set per scene for light and dark.
 */
import { Landscape } from "@/components/scenes/landscape";
import { Foreground, DistantBirds, Lights } from "@/components/scenes/cinematic";
import { VB_W, VB_H, ux, uy, ulen, StaticLayer, Stars, SunBody, rand } from "@/components/scenes/kit";

function SkyGradient({ id, stops }: { id: string; stops: [number, string][] }) {
  return (
    <StaticLayer>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([o, c]) => (
            <stop key={o} offset={`${o}%`} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <rect width={VB_W} height={VB_H} fill={`url(#${id})`} />
    </StaticLayer>
  );
}

function Glow({ cx, cy, r, color, opacity = 1, className = "" }: { cx: number; cy: number; r: number; color: string; opacity?: number; className?: string }) {
  return (
    <span
      className={`scene-sprite ${className}`}
      aria-hidden="true"
      style={{
        left: ux(cx - r),
        top: uy(cy - r),
        width: ulen(r * 2),
        height: ulen(r * 2),
        borderRadius: "50%",
        opacity,
        background: `radial-gradient(closest-side, ${color}, transparent)`,
      }}
    />
  );
}

/* ---------------------------- Grand Prix ---------------------------- */

function skyline(baseY: number, seed: number, minH: number, maxH: number, step = 46) {
  const rects: { x: number; w: number; h: number }[] = [];
  let x = -20;
  let i = 0;
  while (x < VB_W + 20) {
    const w = step * (0.6 + rand(i, seed) * 0.9);
    const h = minH + rand(i + 50, seed) * (maxH - minH);
    rects.push({ x, w, h });
    x += w + 4;
    i++;
  }
  return rects.map((r) => ({ ...r, y: baseY - r.h }));
}

function Windows({ blocks, seed, color, density = 0.35 }: { blocks: { x: number; y: number; w: number; h: number }[]; seed: number; color: string; density?: number }) {
  const out: React.ReactElement[] = [];
  blocks.forEach((b, bi) => {
    for (let wy = b.y + 10; wy < b.y + b.h - 12; wy += 14) {
      for (let wx = b.x + 6; wx < b.x + b.w - 8; wx += 11) {
        const k = bi * 997 + wy * 13 + wx;
        if (rand(k, seed) < density) out.push(<rect key={k} x={wx} y={wy} width={5} height={7} rx={1} fill={color} opacity={0.5 + rand(k + 3, seed) * 0.5} />);
      }
    }
  });
  return <>{out}</>;
}

export function RacingScene() {
  // A circuit at twilight: hills, a far city in the haze, the long sweep
  // of the track, and tail-light trails. No cars or props, just light.
  const far = skyline(560, 7, 40, 150, 52);
  return (
    <>
      <SkyGradient id="race-sky" stops={[[0, "var(--scene-sky-top)"], [70, "var(--scene-sky-bottom)"], [100, "var(--scene-sky-bottom)"]]} />
      <Stars seed={21} bandHeight={300} />
      <Glow cx={720} cy={560} r={680} color="var(--scene-sun-glow)" opacity={0.6} className="scene-sun-glow" />
      <DistantBirds y={300} count={4} duration={160} delay={-40} />
      <Landscape
        id="race-hills"
        light={{ x: 720, y: 520 }}
        ridges={[
          { y: 470, amp: 90, seed: 141, sharp: true, scale: 1.5, color: "var(--land-1)", haze: 160 },
          { y: 530, amp: 40, seed: 143, scale: 1.2, color: "var(--land-2)", haze: 110 },
        ]}
      />
      <StaticLayer>
        <defs>
          <linearGradient id="race-far-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--scene-sky-bottom)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--scene-sky-bottom)" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="race-track" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="color-mix(in srgb, var(--scene-track) 70%, var(--scene-sky-bottom))" />
            <stop offset="1" stopColor="var(--scene-track)" />
          </linearGradient>
          <linearGradient id="race-sheen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--scene-sun-glow)" stopOpacity="0" />
            <stop offset="0.5" stopColor="var(--scene-sun-glow)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--scene-sun-glow)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {far.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h + 40} fill="color-mix(in srgb, var(--scene-city-1) 55%, var(--scene-sky-bottom))" />
        ))}
        <Windows blocks={far} seed={7} color="var(--scene-window)" density={0.12} />
        <rect x={0} y={460} width={VB_W} height={160} fill="url(#race-far-haze)" />
        <path d="M0 620 C400 590 1040 590 1440 620 L1440 900 L0 900 Z" fill="url(#race-track)" />
        <path d="M0 622 C400 592 1040 592 1440 622 L1440 660 C1040 630 400 630 0 660 Z" fill="url(#race-sheen)" />
        <path d="M0 760 C420 735 1020 735 1440 760" stroke="var(--scene-line)" strokeWidth="2" strokeDasharray="80 60" fill="none" opacity="0.25" />
      </StaticLayer>
      {/* The far grandstand and city, as warm specks of light. */}
      <Lights twinkle={0.4} points={Array.from({ length: 34 }, (_, i) => [40 + i * 41 + (i % 3) * 7, 556 + (i % 4) * 4 - Math.round(Math.sin(i / 4) * 6), 1.4 + (i % 3) * 0.4] as [number, number, number])} />
      <Lights color="var(--scene-flood, #fff4c2)" twinkle={0} points={[[180, 520, 4], [520, 512, 4], [920, 512, 4], [1260, 520, 4]]} />
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="scene-sprite scene-light-streak"
          aria-hidden="true"
          style={{ top: uy(650 + i * 38), left: 0, width: ulen(420 + i * 60), height: ulen(2 + (i % 2)), animationDuration: `${3.2 + i * 0.8}s`, animationDelay: `${-i * 1.5}s` }}
        />
      ))}
      <Foreground id="race-fg" kind="grass" seed={23} height={100} />
    </>
  );
}

/* ---------------------------- Synthwave ---------------------------- */

export function SynthwaveScene() {
  return (
    <>
      <SkyGradient id="synth-sky" stops={[[0, "var(--scene-sky-top)"], [55, "var(--scene-sky-bottom)"], [100, "var(--scene-sky-bottom)"]]} />
      <Stars seed={42} bandHeight={360} />
      <Glow cx={720} cy={470} r={420} color="var(--scene-sun-glow)" opacity={0.7} className="scene-sun-glow" />
      <StaticLayer>
        <defs>
          <linearGradient id="synth-sun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--scene-sun-highlight)" />
            <stop offset="100%" stopColor="var(--scene-sun)" />
          </linearGradient>
          <clipPath id="synth-sun-clip">
            <circle cx="720" cy="440" r="190" />
          </clipPath>
        </defs>
        <g clipPath="url(#synth-sun-clip)">
          <rect x="520" y="240" width="400" height="400" fill="url(#synth-sun)" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x="520" y={452 + i * 26} width="400" height={4 + i * 2.4} fill="var(--scene-sky-bottom)" />
          ))}
        </g>
        <path d="M0 590 L120 500 L230 560 L360 440 L470 540 L560 500 L640 590 Z" fill="var(--scene-mountain-1)" />
        <path d="M800 590 L880 510 L990 560 L1100 450 L1210 540 L1320 480 L1440 560 L1440 590 Z" fill="var(--scene-mountain-1)" />
        <path d="M0 590 L120 500 L230 560 L360 440 L470 540 L560 500 L640 590" stroke="var(--scene-neon)" strokeWidth="2" fill="none" opacity="0.8" />
        <path d="M800 590 L880 510 L990 560 L1100 450 L1210 540 L1320 480 L1440 560" stroke="var(--scene-neon)" strokeWidth="2" fill="none" opacity="0.8" />
        <rect x="0" y="588" width={VB_W} height={VB_H - 588} fill="var(--scene-floor)" />
        <rect x="0" y="586" width={VB_W} height="3" fill="var(--scene-neon)" />
      </StaticLayer>
      <Lights color="var(--scene-neon)" twinkle={0.5} points={Array.from({ length: 24 }, (_, i) => [640 + i * 7, 582 - (i % 5) * 3, 1.1] as [number, number, number])} />
      {/* The grid floor: a tall striped plane tipped back in 3D, sliding toward you. */}
      <div className="scene-grid-wrap" aria-hidden="true" style={{ top: uy(588), height: ulen(VB_H - 588) }}>
        <div className="scene-grid-plane" />
      </div>
    </>
  );
}

/* ---------------------------- Night City ---------------------------- */

export function CityScene() {
  const far = skyline(660, 31, 220, 500, 40);
  const back = skyline(720, 11, 180, 420, 64);
  const front = skyline(820, 23, 120, 330, 80);
  // Spires on the tallest towers, each with a red aircraft light.
  const spires = [...back].sort((a, b) => b.h - a.h).slice(0, 4);
  const signs = [
    { x: 260, y: 520, w: 70, c: "var(--scene-neon)" },
    { x: 700, y: 470, w: 90, c: "var(--scene-neon-2)" },
    { x: 1120, y: 540, w: 64, c: "var(--scene-neon)" },
  ];
  return (
    <>
      <SkyGradient id="city-sky" stops={[[0, "var(--scene-sky-top)"], [80, "var(--scene-sky-bottom)"]]} />
      <Stars seed={5} bandHeight={260} />

      <Glow cx={720} cy={720} r={760} color="var(--scene-neon)" opacity={0.28} />
      <StaticLayer>
        <SunBody id="city-moon" cx={1160} cy={150} r={40} />
        <defs>
          <linearGradient id="city-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--scene-sky-bottom)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--scene-sky-bottom)" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        {/* Distant towers, faded into the haze. */}
        {far.map((b, i) => (
          <rect key={`f${i}`} x={b.x} y={b.y} width={b.w} height={b.h + 300} fill="color-mix(in srgb, var(--scene-city-1) 45%, var(--scene-sky-bottom))" />
        ))}
        <rect x={0} y={380} width={VB_W} height={360} fill="url(#city-haze)" />
        {spires.map((b, i) => (
          <g key={`s${i}`}>
            <rect x={b.x + b.w / 2 - 2} y={b.y - 60 - i * 8} width={4} height={60 + i * 8} fill="var(--scene-city-1)" />
            <circle cx={b.x + b.w / 2} cy={b.y - 62 - i * 8} r={3.5} fill="#ff4d4d" />
          </g>
        ))}
        {back.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h + 200} fill="var(--scene-city-1)" />
        ))}
        <Windows blocks={back} seed={11} color="var(--scene-window)" density={0.22} />
        <rect x={0} y={560} width={VB_W} height={260} fill="url(#city-haze)" opacity={0.6} />
        {front.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h + 100} fill="var(--scene-city-2)" />
        ))}
        <Windows blocks={front} seed={23} color="var(--scene-window-2)" density={0.14} />
      </StaticLayer>
      {signs.map((s, i) => (
        <Glow key={i} cx={s.x + s.w / 2} cy={s.y + 9} r={s.w} color={s.c} opacity={0.55} className="scene-neon-flicker" />
      ))}
      <Lights twinkle={0.6} points={back.filter((_, i) => i % 2 === 0).map((bk, i) => [bk.x + 10 + ((i * 17) % Math.max(8, bk.w - 20)), bk.y + 30 + ((i * 41) % 90), 1.6] as [number, number, number])} color="var(--scene-window)" />
      <Lights twinkle={1} color="#ff5a5a" points={[[300, 140, 1.6], [1240, 96, 1.4]]} />
      <div className="scene-rain" aria-hidden="true" />
      {[0, 1].map((i) => (
        <span
          key={i}
          className="scene-sprite scene-light-streak"
          aria-hidden="true"
          style={{ top: uy(860 + i * 16), left: 0, width: ulen(260), height: ulen(3), animationDuration: `${3.4 + i}s`, animationDelay: `${-i * 2}s` }}
        />
      ))}
    </>
  );
}

/* ---------------------------- Alpine ---------------------------- */
