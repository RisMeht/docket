/*
 * The newer scenes. Same model as scene-background.tsx: static art is drawn
 * once into StaticLayer SVGs; everything that moves is its own small element
 * animated with transform/opacity (CSS under "Scenes, part two" in
 * globals.css), so the compositor runs it without repainting. Colours come
 * from --scene-* variables set per scene for light and dark.
 */
import { Landscape, meadowFlowers } from "@/components/scenes/landscape";
import { VB_W, VB_H, ux, uy, ulen, StaticLayer, Stars, rand } from "@/components/scenes/kit";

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

function F1Car() {
  // Side-on silhouette: low chassis, halo, airbox, big rear wing, front wing.
  return (
    <svg viewBox="0 0 260 60" className="size-full overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="f1-trail" x1="0" x2="1">
          <stop offset="0%" stopColor="var(--scene-car-trail)" stopOpacity="0" />
          <stop offset="100%" stopColor="var(--scene-car-trail)" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <rect x="-220" y="30" width="250" height="5" rx="2.5" fill="url(#f1-trail)" />
      <rect x="-160" y="42" width="190" height="3" rx="1.5" fill="url(#f1-trail)" opacity="0.7" />
      <path d="M18 40 L40 30 L92 28 L112 18 L140 16 L150 26 L206 30 L238 34 L250 40 L250 44 L18 44 Z" fill="var(--scene-car)" />
      <path d="M118 18 C124 10 140 10 146 18" stroke="var(--scene-car)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <rect x="10" y="12" width="10" height="26" rx="2" fill="var(--scene-car)" />
      <rect x="2" y="10" width="30" height="6" rx="2" fill="var(--scene-car-accent)" />
      <rect x="236" y="38" width="22" height="5" rx="2" fill="var(--scene-car-accent)" />
      <path d="M60 32 L180 30 L178 34 L60 36 Z" fill="var(--scene-car-accent)" opacity="0.9" />
      <circle cx="56" cy="46" r="13" fill="#0c0c0f" />
      <circle cx="56" cy="46" r="5" fill="#2b2b30" />
      <circle cx="210" cy="46" r="12" fill="#0c0c0f" />
      <circle cx="210" cy="46" r="4.5" fill="#2b2b30" />
    </svg>
  );
}

export function RacingScene() {
  const far = skyline(560, 7, 60, 190, 52);
  const lights = [180, 520, 920, 1260];
  return (
    <>
      <SkyGradient id="race-sky" stops={[[0, "var(--scene-sky-top)"], [70, "var(--scene-sky-bottom)"], [100, "var(--scene-sky-bottom)"]]} />
      <Stars seed={21} bandHeight={300} />
      <Glow cx={720} cy={560} r={620} color="var(--scene-sun-glow)" opacity={0.55} />
      <Landscape
        id="race-hills"
        ridges={[
          { y: 470, amp: 90, seed: 141, sharp: true, scale: 1.5, color: "var(--land-1)", haze: 160 },
          { y: 530, amp: 40, seed: 143, scale: 1.2, color: "var(--land-2)", pines: 30, haze: 110 },
        ]}
      />
      <StaticLayer>
        {far.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h + 20} fill="var(--scene-city-1)" />
        ))}
        <Windows blocks={far} seed={7} color="var(--scene-window)" density={0.28} />
        {/* Grandstand */}
        <path d="M0 600 L0 560 L1440 540 L1440 600 Z" fill="var(--scene-stand)" />
        {Array.from({ length: 70 }, (_, i) => (
          <circle key={i} cx={i * 21 + 6} cy={566 - i * 0.28 + (i % 3) * 6} r={2.2} fill="var(--scene-crowd)" opacity={0.35 + rand(i, 3) * 0.5} />
        ))}
        {/* Floodlight masts */}
        {lights.map((x) => (
          <g key={x}>
            <rect x={x - 3} y={250} width={6} height={340} fill="var(--scene-mast)" />
            <rect x={x - 26} y={236} width={52} height={18} rx={3} fill="var(--scene-mast)" />
            {[0, 1, 2, 3].map((k) => (
              <rect key={k} x={x - 22 + k * 12} y={240} width={8} height={10} rx={1.5} fill="var(--scene-flood)" />
            ))}
          </g>
        ))}
        {/* Track: tarmac, kerbs, white line */}
        <path d="M0 640 C400 610 1040 610 1440 640 L1440 900 L0 900 Z" fill="var(--scene-track)" />
        <path d="M0 640 C400 610 1040 610 1440 640" stroke="var(--scene-kerb-a)" strokeWidth="12" strokeDasharray="34 34" fill="none" />
        <path d="M0 640 C400 610 1040 610 1440 640" stroke="var(--scene-kerb-b)" strokeWidth="12" strokeDasharray="34 34" strokeDashoffset="34" fill="none" />
        <path d="M0 770 C420 745 1020 745 1440 770" stroke="var(--scene-line)" strokeWidth="3" strokeDasharray="60 40" fill="none" opacity="0.5" />
        <path d="M0 900 L0 860 C420 835 1020 835 1440 860 L1440 900 Z" fill="var(--scene-grass)" />
      </StaticLayer>
      {lights.map((x, i) => (
        <span
          key={x}
          className="scene-sprite scene-flood-cone"
          aria-hidden="true"
          style={{ left: ux(x - 160), top: uy(250), width: ulen(320), height: ulen(420), animationDelay: `${-i * 1.3}s` }}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="scene-sprite scene-light-streak"
          aria-hidden="true"
          style={{ top: uy(700 + i * 34), left: 0, width: ulen(380), height: ulen(3), animationDuration: `${2.6 + i * 0.9}s`, animationDelay: `${-i * 1.7}s` }}
        />
      ))}
      <div className="scene-sprite scene-f1" aria-hidden="true" style={{ top: uy(668), left: 0, width: ulen(300), height: ulen(70) }}>
        <F1Car />
      </div>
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
      <Glow cx={1160} cy={150} r={130} color="var(--scene-sun-glow)" opacity={0.8} />
      <Glow cx={720} cy={720} r={760} color="var(--scene-neon)" opacity={0.28} />
      <StaticLayer>
        <circle cx="1160" cy="150" r="46" fill="var(--scene-sun)" />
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
        {signs.map((s, i) => (
          <rect key={i} x={s.x} y={s.y} width={s.w} height={18} rx={4} fill="none" stroke={s.c} strokeWidth={3} />
        ))}
      </StaticLayer>
      {signs.map((s, i) => (
        <Glow key={i} cx={s.x + s.w / 2} cy={s.y + 9} r={s.w} color={s.c} opacity={0.55} className="scene-neon-flicker" />
      ))}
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

function SnowPine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g>
      <path d={`M${x} ${y - 120 * s} L${x + 46 * s} ${y} L${x - 46 * s} ${y} Z`} fill="var(--scene-tree-1)" />
      <path d={`M${x} ${y - 120 * s} L${x + 18 * s} ${y - 74 * s} L${x + 6 * s} ${y - 80 * s} L${x} ${y - 70 * s} L${x - 6 * s} ${y - 80 * s} L${x - 18 * s} ${y - 74 * s} Z`} fill="var(--scene-snow)" />
      <path d={`M${x - 30 * s} ${y - 30 * s} Q${x} ${y - 46 * s} ${x + 30 * s} ${y - 30 * s}`} stroke="var(--scene-snow)" strokeWidth={5 * s} fill="none" strokeLinecap="round" opacity="0.8" />
    </g>
  );
}

export function AlpineScene() {
  const flakes = Array.from({ length: 40 }, (_, i) => ({
    left: `${rand(i, 9) * 100}%`,
    size: 2 + rand(i, 4) * 4,
    duration: 9 + rand(i, 2) * 10,
    delay: -rand(i, 6) * 18,
    drift: (rand(i, 8) - 0.5) * 120,
  }));
  return (
    <>
      <SkyGradient id="alp-sky" stops={[[0, "var(--scene-sky-top)"], [100, "var(--scene-sky-bottom)"]]} />
      <Stars seed={31} bandHeight={320} />
      <Glow cx={360} cy={180} r={160} color="var(--scene-sun-glow)" opacity={0.8} />
      <StaticLayer>
        <circle cx="360" cy="180" r="40" fill="var(--scene-sun)" />
      </StaticLayer>
      <Landscape
        id="alp-land"
        ridges={[
          { y: 400, amp: 190, seed: 5, sharp: true, scale: 1.5, color: "var(--land-1)", snowLine: 380, haze: 200 },
          { y: 520, amp: 150, seed: 11, sharp: true, scale: 1.1, color: "var(--land-2)", snowLine: 470, haze: 140 },
          { y: 650, amp: 60, seed: 17, scale: 1.2, color: "var(--land-3)", pines: 54, haze: 110 },
          { y: 740, amp: 36, seed: 23, scale: 1, color: "var(--land-4)", pines: 96 },
        ]}
      />
      <StaticLayer>
        <path d="M0 800 C320 760 640 800 900 778 C1120 760 1300 786 1440 770 L1440 900 L0 900 Z" fill="var(--scene-snow-ground)" />
        {[60, 150, 230, 1160, 1250, 1330, 1400].map((x, i) => (
          <SnowPine key={x} x={x} y={820 + (i % 2) * 14} s={0.9 + (i % 3) * 0.2} />
        ))}
        {/* Cabin, lit from inside */}
        <rect x="960" y="740" width="120" height="70" fill="var(--scene-cabin)" />
        <path d="M944 744 L1020 684 L1096 744 Z" fill="var(--scene-snow)" />
        <rect x="986" y="762" width="26" height="22" rx="2" fill="var(--scene-window)" />
        <rect x="1030" y="762" width="26" height="22" rx="2" fill="var(--scene-window)" />
        <rect x="1052" y="670" width="14" height="40" fill="var(--scene-cabin)" />
      </StaticLayer>
      <Glow cx={1020} cy={774} r={90} color="var(--scene-window)" opacity={0.45} className="scene-sun-glow" />
      {flakes.map((f, i) => (
        <span
          key={i}
          className="scene-snowflake"
          aria-hidden="true"
          style={{ left: f.left, width: f.size, height: f.size, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`, ["--drift" as string]: `${f.drift}px` }}
        />
      ))}
    </>
  );
}

/* ---------------------------- Coral Reef ---------------------------- */

function Fish({ y, duration, delay, scale, color, flip }: { y: number; duration: number; delay: number; scale: number; color: string; flip?: boolean }) {
  return (
    <div
      className={`scene-sprite ${flip ? "scene-fish-rev" : "scene-fish"}`}
      aria-hidden="true"
      style={{ top: uy(y), left: 0, width: ulen(60 * scale), height: ulen(30 * scale), animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
    >
      <svg viewBox="0 0 60 30" className="size-full" style={flip ? { transform: "scaleX(-1)" } : undefined}>
        <path d="M6 15 C14 3 36 2 48 15 C36 28 14 27 6 15 Z" fill={color} />
        <path d="M46 15 L60 5 L57 15 L60 25 Z" fill={color} />
        <circle cx="16" cy="13" r="2" fill="#fff" />
        <circle cx="16" cy="13" r="1" fill="#000" />
        <path d="M26 6 C28 12 28 18 26 24" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" fill="none" />
      </svg>
    </div>
  );
}

export function ReefScene() {
  const bubbles = Array.from({ length: 18 }, (_, i) => ({
    left: `${rand(i, 13) * 100}%`,
    size: 4 + rand(i, 5) * 10,
    duration: 8 + rand(i, 7) * 8,
    delay: -rand(i, 3) * 14,
  }));
  return (
    <>
      <SkyGradient id="reef-sea" stops={[[0, "var(--scene-sky-top)"], [100, "var(--scene-sky-bottom)"]]} />
      {[260, 560, 860, 1140].map((x, i) => (
        <span
          key={x}
          className="scene-sprite scene-ray"
          aria-hidden="true"
          style={{ left: ux(x - 90), top: uy(-40), width: ulen(180), height: ulen(760), animationDelay: `${-i * 2.2}s` }}
        />
      ))}
      <Fish y={300} duration={38} delay={-6} scale={1.2} color="var(--scene-fish-1)" />
      <Fish y={360} duration={42} delay={-20} scale={0.8} color="var(--scene-fish-2)" />
      <Fish y={470} duration={30} delay={-12} scale={1} color="var(--scene-fish-3)" flip />
      <Fish y={230} duration={50} delay={-34} scale={0.7} color="var(--scene-fish-2)" flip />
      <Landscape
        id="reef-floor"
        ridges={[
          { y: 640, amp: 60, seed: 91, sharp: true, scale: 1.5, color: "var(--land-1)", haze: 200 },
          { y: 720, amp: 40, seed: 93, scale: 0.35, color: "var(--land-2)", haze: 120 },
          {
            y: 810,
            amp: 24,
            seed: 95,
            scale: 0.6,
            color: "var(--land-3)",
            haze: 80,
            extra: (at) => (
              <>
                {/* Coral silhouettes growing out of the near reef. */}
                <path d={`M180 ${at(180)} C150 ${at(180) - 80} 120 ${at(180) - 110} 140 ${at(180) - 160} M180 ${at(180)} C190 ${at(180) - 80} 220 ${at(180) - 120} 210 ${at(180) - 180} M180 ${at(180)} C220 ${at(180) - 60} 270 ${at(180) - 80} 280 ${at(180) - 130}`} stroke="var(--scene-coral-1)" strokeWidth="14" strokeLinecap="round" fill="none" />
                <path d={`M980 ${at(1010)} C960 ${at(1010) - 60} 990 ${at(1010) - 100} 1010 ${at(1010) - 110} C1030 ${at(1010) - 100} 1060 ${at(1010) - 60} 1040 ${at(1010)} Z`} fill="var(--scene-coral-3)" />
              </>
            ),
          },
          { y: 870, amp: 12, seed: 97, scale: 1.4, color: "var(--scene-sand)" },
        ]}
      />
      {[80, 330, 560, 760, 1340].map((x, i) => (
        <div key={x} className="scene-sprite scene-sway" aria-hidden="true" style={{ left: ux(x), top: uy(560), width: ulen(40), height: ulen(260), transformOrigin: "50% 100%", animationDelay: `${-i * 1.4}s` }}>
          <svg viewBox="0 0 40 260" className="size-full">
            <path d="M20 260 C4 200 36 160 18 110 C6 70 30 40 22 0" stroke="var(--scene-weed)" strokeWidth="9" strokeLinecap="round" fill="none" />
          </svg>
        </div>
      ))}
      {bubbles.map((b, i) => (
        <span key={i} className="scene-bubble" aria-hidden="true" style={{ left: b.left, width: b.size, height: b.size, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }} />
      ))}
    </>
  );
}

/* ---------------------------- Rainy Window ---------------------------- */

export function RainScene() {
  const bokeh = Array.from({ length: 26 }, (_, i) => ({
    x: rand(i, 17) * VB_W,
    y: 260 + rand(i, 19) * 520,
    r: 30 + rand(i, 23) * 70,
    c: ["var(--scene-bokeh-1)", "var(--scene-bokeh-2)", "var(--scene-bokeh-3)"][i % 3],
  }));
  const drops = Array.from({ length: 22 }, (_, i) => ({
    left: `${rand(i, 29) * 100}%`,
    top: `${rand(i, 31) * 50}%`,
    size: 5 + rand(i, 37) * 7,
    duration: 5 + rand(i, 41) * 7,
    delay: -rand(i, 43) * 10,
  }));
  return (
    <>
      <SkyGradient id="rain-sky" stops={[[0, "var(--scene-sky-top)"], [100, "var(--scene-sky-bottom)"]]} />
      {bokeh.map((b, i) => (
        <Glow key={i} cx={b.x} cy={b.y} r={b.r} color={b.c} opacity={0.75} className={i % 4 === 0 ? "scene-bokeh-pulse" : ""} />
      ))}
      <div className="scene-rain scene-rain-soft" aria-hidden="true" />
      {drops.map((d, i) => (
        <span key={i} className="scene-drop" aria-hidden="true" style={{ left: d.left, top: d.top, width: d.size, height: d.size * 1.3, animationDuration: `${d.duration}s`, animationDelay: `${d.delay}s` }} />
      ))}
      {/* Window frame shadow at the edges */}
      <div className="scene-vignette" aria-hidden="true" />
    </>
  );
}

/* ---------------------------- Butterfly Garden ---------------------------- */

function Butterfly({ y, duration, delay, scale, color }: { y: number; duration: number; delay: number; scale: number; color: string }) {
  return (
    <div className="scene-sprite scene-butterfly" aria-hidden="true" style={{ top: uy(y), left: 0, width: ulen(46 * scale), height: ulen(40 * scale), animationDuration: `${duration}s`, animationDelay: `${delay}s` }}>
      <svg viewBox="0 0 46 40" className="size-full overflow-visible">
        <g className="scene-wing-l" style={{ transformOrigin: "23px 20px" }}>
          <path d="M23 20 C14 2 0 4 4 16 C6 22 14 22 23 20 Z M23 21 C14 24 6 30 10 36 C14 40 20 32 23 22 Z" fill={color} />
        </g>
        <g className="scene-wing-r" style={{ transformOrigin: "23px 20px" }}>
          <path d="M23 20 C32 2 46 4 42 16 C40 22 32 22 23 20 Z M23 21 C32 24 40 30 36 36 C32 40 26 32 23 22 Z" fill={color} />
        </g>
        <rect x="22" y="12" width="2" height="18" rx="1" fill="var(--scene-trunk)" />
      </svg>
    </div>
  );
}

function Flower({ x, y, s, c }: { x: number; y: number; s: number; c: string }) {
  return (
    <g>
      <path d={`M${x} ${y} C${x - 2} ${y - 40 * s} ${x + 3} ${y - 70 * s} ${x} ${y - 90 * s}`} stroke="var(--scene-stem)" strokeWidth={4 * s} fill="none" />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={x} cy={y - 100 * s} rx={9 * s} ry={15 * s} fill={c} transform={`rotate(${a} ${x} ${y - 90 * s})`} />
      ))}
      <circle cx={x} cy={y - 90 * s} r={6 * s} fill="var(--scene-flower-center)" />
    </g>
  );
}

export function GardenScene() {
  const flowers = Array.from({ length: 12 }, (_, i) => ({
    x: 40 + i * 122 + rand(i, 51) * 60,
    y: 840 + rand(i, 53) * 40,
    s: 0.5 + rand(i, 57) * 0.35,
    c: ["var(--scene-flower-1)", "var(--scene-flower-2)", "var(--scene-flower-3)"][i % 3],
  }));
  const petals = Array.from({ length: 10 }, (_, i) => ({ left: `${rand(i, 61) * 100}%`, duration: 14 + rand(i, 63) * 10, delay: -rand(i, 67) * 20 }));
  return (
    <>
      <SkyGradient id="garden-sky" stops={[[0, "var(--scene-sky-top)"], [100, "var(--scene-sky-bottom)"]]} />
      <Stars seed={57} bandHeight={300} />
      <Glow cx={1100} cy={200} r={200} color="var(--scene-sun-glow)" opacity={0.85} className="scene-sun-glow" />
      <StaticLayer>
        <circle cx="1100" cy="200" r="60" fill="var(--scene-sun)" />
      </StaticLayer>
      <Landscape
        id="garden-land"
        ridges={[
          { y: 540, amp: 70, seed: 41, scale: 1.8, color: "var(--land-1)", haze: 140 },
          { y: 610, amp: 46, seed: 43, scale: 1.4, color: "var(--land-2)", pines: 30, haze: 100 },
          {
            y: 700,
            amp: 40,
            seed: 47,
            scale: 1.3,
            color: "var(--land-3)",
            haze: 80,
            extra: (at) => meadowFlowers(at, 3, 160, 70, ["var(--scene-flower-1)", "var(--scene-flower-2)", "var(--scene-flower-3)", "#ffffff"]),
          },
          {
            y: 810,
            amp: 30,
            seed: 53,
            scale: 1.1,
            color: "var(--land-4)",
            extra: (at) => (
              <>
                {meadowFlowers(at, 9, 220, 90, ["var(--scene-flower-1)", "var(--scene-flower-2)", "var(--scene-flower-3)", "#ffffff"])}
                {flowers.map((f, i) => (
                  <Flower key={i} {...f} y={at(f.x) + 50 + (i % 3) * 18} />
                ))}
              </>
            ),
          },
        ]}
      />
      <Butterfly y={360} duration={34} delay={-4} scale={1.1} color="var(--scene-butterfly-1)" />
      <Butterfly y={470} duration={44} delay={-22} scale={0.8} color="var(--scene-butterfly-2)" />
      <Butterfly y={280} duration={52} delay={-36} scale={0.7} color="var(--scene-butterfly-3)" />
      {petals.map((p, i) => (
        <span key={i} className="scene-leaf" aria-hidden="true" style={{ left: p.left, width: 10, height: 7, borderRadius: "60% 0 60% 0", background: "var(--scene-flower-1)", animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }} />
      ))}
    </>
  );
}
