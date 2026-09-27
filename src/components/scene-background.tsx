"use client";

import { useTheme } from "@/components/theme-provider";

const VB_W = 1440;
const VB_H = 900;

/** A smooth, evenly-tiling sine-like wave path. `waveLength` must divide
 * evenly into VB_W so a copy shifted left by exactly VB_W lines up with
 * the original — that's what makes the CSS scroll loop seamless. */
function wavePath(waveLength: number, amplitude: number, baseY: number, phase: 0 | 1 = 0) {
  const totalWidth = VB_W * 2;
  const segments = Math.ceil(totalWidth / waveLength);
  const flip = phase ? -1 : 1;
  let d = `M0,${baseY}`;
  for (let i = 0; i < segments; i++) {
    const x0 = i * waveLength;
    const xMid = x0 + waveLength / 2;
    const xEnd = x0 + waveLength;
    const dir = i % 2 === 0 ? flip : -flip;
    d += ` C ${x0 + waveLength * 0.25},${baseY - amplitude * dir} ${xMid - waveLength * 0.25},${baseY - amplitude * dir} ${xMid},${baseY}`;
    d += ` C ${xMid + waveLength * 0.25},${baseY + amplitude * dir} ${xEnd - waveLength * 0.25},${baseY + amplitude * dir} ${xEnd},${baseY}`;
  }
  d += ` L ${totalWidth},${VB_H} L 0,${VB_H} Z`;
  return d;
}

function WaveLayer({ color, baseY, amplitude, waveLength, duration, opacity = 1 }: { color: string; baseY: number; amplitude: number; waveLength: number; duration: number; opacity?: number }) {
  return (
    <g className="scene-wave" style={{ animationDuration: `${duration}s`, opacity }}>
      <path d={wavePath(waveLength, amplitude, baseY)} fill={color} />
    </g>
  );
}

/** A layered, glossy sphere rather than a flat filled circle: gradient
 * orb (off-center highlight), soft limb-darkened rim for roundness, a
 * few low-opacity "surface" spots (craters in moon mode, sunspots in
 * sun mode — same trick, reads as either), a small glint, and a
 * multi-stop corona instead of one blurred blob. */
function Sun({ id, cx, cy, r, glowR }: { id: string; cx: number; cy: number; r: number; glowR: number }) {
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
      <circle className="scene-sun-glow" cx={cx} cy={cy} r={glowR} fill={`url(#${glowId})`} />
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
    <g className="scene-stars">
      {stars.map((s, i) => (
        <circle
          key={i}
          className="scene-star"
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#ffffff"
          style={{ animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s` }}
        />
      ))}
    </g>
  );
}

function CloudPuff({ cx, cy, scale = 1 }: { cx: number; cy: number; scale?: number }) {
  return (
    <g fill="#ffffff">
      <ellipse cx={cx} cy={cy} rx={80 * scale} ry={24 * scale} />
      <ellipse cx={cx + 60 * scale} cy={cy - 8 * scale} rx={52 * scale} ry={19 * scale} />
      <ellipse cx={cx - 55 * scale} cy={cy + 4 * scale} rx={46 * scale} ry={16 * scale} />
    </g>
  );
}

function Clouds({ filterId, y }: { filterId: string; y: number }) {
  return (
    <g className="scene-clouds" opacity={0.4} filter={`url(#${filterId})`}>
      <g className="scene-cloud" style={{ animationDuration: "80s" }}>
        <CloudPuff cx={220} cy={y} />
      </g>
      <g className="scene-cloud" style={{ animationDuration: "105s", animationDelay: "-35s" }}>
        <CloudPuff cx={860} cy={y + 46} scale={1.3} />
      </g>
      <g className="scene-cloud" style={{ animationDuration: "130s", animationDelay: "-70s" }}>
        <CloudPuff cx={1500} cy={y + 14} scale={0.8} />
      </g>
    </g>
  );
}

function OceanScene() {
  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ocean-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--scene-sky-top)" />
          <stop offset="100%" stopColor="var(--scene-sky-bottom)" />
        </linearGradient>
        <filter id="ocean-cloud-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect width={VB_W} height={VB_H} fill="url(#ocean-sky)" />
      <Stars seed={11} bandHeight={480} />
      <Clouds filterId="ocean-cloud-blur" y={140} />
      <Sun id="ocean-sun" cx={1180} cy={210} r={44} glowR={150} />
      <WaveLayer color="var(--scene-wave-1)" baseY={560} amplitude={18} waveLength={480} duration={34} opacity={0.55} />
      <WaveLayer color="var(--scene-wave-2)" baseY={630} amplitude={22} waveLength={360} duration={24} opacity={0.7} />
      <WaveLayer color="var(--scene-wave-3)" baseY={710} amplitude={26} waveLength={288} duration={16} />
    </svg>
  );
}

function pineTree(cx: number, baseY: number, scale: number) {
  const w = 90 * scale;
  const h = 190 * scale;
  const trunkH = 26 * scale;
  return `M${cx - 6 * scale},${baseY} L${cx - 6 * scale},${baseY - trunkH} L${cx + 6 * scale},${baseY - trunkH} L${cx + 6 * scale},${baseY} Z
    M${cx},${baseY - trunkH - h} L${cx + w / 2},${baseY - trunkH - h * 0.35} L${cx + w / 3},${baseY - trunkH - h * 0.35} L${cx + w / 1.7},${baseY - trunkH} L${cx - w / 1.7},${baseY - trunkH} L${cx - w / 3},${baseY - trunkH - h * 0.35} L${cx - w / 2},${baseY - trunkH - h * 0.35} Z`;
}

function TreeRow({ color, baseY, spacing, scale, count, offset }: { color: string; baseY: number; spacing: number; scale: number; count: number; offset: number }) {
  const trees = Array.from({ length: count }, (_, i) => i * spacing + offset);
  return (
    <g className="scene-sway" fill={color}>
      {trees.map((cx, i) => (
        <path key={i} d={pineTree(cx, baseY, scale)} />
      ))}
    </g>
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
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="forest-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--scene-sky-top)" />
            <stop offset="100%" stopColor="var(--scene-sky-bottom)" />
          </linearGradient>
        </defs>
        <rect width={VB_W} height={VB_H} fill="url(#forest-sky)" />
        <Stars seed={29} bandHeight={420} />
        <Sun id="forest-sun" cx={1150} cy={190} r={50} glowR={170} />
        <path
          d="M0,600 L120,520 240,580 400,470 560,560 720,500 900,570 1080,490 1260,565 1440,510 L1440,900 L0,900 Z"
          fill="var(--scene-tree-1)"
          opacity={0.35}
        />
        <TreeRow color="var(--scene-tree-1)" baseY={640} spacing={210} scale={1.1} count={9} offset={-60} />
        <TreeRow color="var(--scene-tree-2)" baseY={710} spacing={190} scale={1.35} count={9} offset={60} />
        <TreeRow color="var(--scene-tree-3)" baseY={800} spacing={230} scale={1.7} count={8} offset={-20} />
      </svg>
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
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="beach-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--scene-sky-top)" />
          <stop offset="100%" stopColor="var(--scene-sky-bottom)" />
        </linearGradient>
        <filter id="beach-cloud-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect width={VB_W} height={VB_H} fill="url(#beach-sky)" />
      <Stars seed={47} bandHeight={360} />
      <Clouds filterId="beach-cloud-blur" y={110} />
      <Sun id="beach-sun" cx={720} cy={520} r={70} glowR={230} />
      <WaveLayer color="var(--scene-wave-1)" baseY={580} amplitude={16} waveLength={480} duration={30} opacity={0.6} />
      <WaveLayer color="var(--scene-wave-2)" baseY={650} amplitude={20} waveLength={360} duration={20} opacity={0.75} />
      {sparkles.map((s, i) => (
        <circle key={i} className="scene-sparkle" cx={s.cx} cy={s.cy} r={s.r} style={{ animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s` }} />
      ))}
      <WaveLayer color="var(--scene-wave-3)" baseY={730} amplitude={16} waveLength={288} duration={14} />
      <rect y={800} width={VB_W} height={100} fill="var(--scene-sand)" />
      <PalmTree x={110} y={800} scale={1} />
      <PalmTree x={1330} y={820} scale={0.8} />
    </svg>
  );
}

function SunsetScene() {
  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sunset-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--scene-sky-top)" />
          <stop offset="100%" stopColor="var(--scene-sky-bottom)" />
        </linearGradient>
      </defs>
      <rect width={VB_W} height={VB_H} fill="url(#sunset-sky)" />
      <Stars seed={61} bandHeight={340} />
      <Sun id="sunset-sun" cx={720} cy={480} r={80} glowR={260} />
      {/* Rolling hills reuse the wave-path generator — the same smooth,
          evenly-tiling undulation reads as a skyline instead of the sea
          simply by dropping the horizontal-scroll animation. */}
      <path d={wavePath(420, 60, 640)} fill="var(--scene-hill-1)" opacity={0.85} />
      <path d={wavePath(360, 70, 730)} fill="var(--scene-hill-2)" opacity={0.9} />
      <path d={wavePath(300, 55, 810)} fill="var(--scene-hill-3)" />
    </svg>
  );
}

function AuroraRibbon({ id, d, color, duration, delay }: { id: string; d: string; color: string; duration: number; delay: number }) {
  return (
    <g className="scene-aurora-band" style={{ animationDuration: `${duration}s`, animationDelay: `${delay}s` }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={color} stopOpacity="0" />
          <stop offset="50%" stopColor={color} stopOpacity="0.8" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d} stroke={`url(#${id})`} strokeWidth={70} fill="none" strokeLinecap="round" opacity={0.7} />
    </g>
  );
}

function AuroraScene() {
  return (
    <svg viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="aurora-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--scene-sky-top)" />
          <stop offset="100%" stopColor="var(--scene-sky-bottom)" />
        </linearGradient>
        <filter id="aurora-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>
      <rect width={VB_W} height={VB_H} fill="url(#aurora-sky)" />
      <Stars seed={83} bandHeight={520} />
      <Sun id="aurora-moon" cx={1200} cy={180} r={40} glowR={140} />
      <g filter="url(#aurora-blur)">
        <AuroraRibbon id="aurora-1" d="M-100,260 C 280,140 520,340 820,200 S 1340,300 1600,180" color="var(--scene-aurora-1)" duration={9} delay={0} />
        <AuroraRibbon id="aurora-2" d="M-100,380 C 320,460 600,220 900,360 S 1380,220 1600,340" color="var(--scene-aurora-2)" duration={11} delay={-3} />
        <AuroraRibbon id="aurora-3" d="M-100,320 C 260,240 640,420 940,280 S 1420,180 1600,260" color="var(--scene-aurora-3)" duration={13} delay={-6} />
      </g>
      <path d={wavePath(400, 50, 700)} fill="var(--scene-mountain-1)" />
      <path d={wavePath(340, 65, 780)} fill="var(--scene-mountain-2)" />
      <path d={wavePath(280, 45, 850)} fill="var(--scene-mountain-3)" />
    </svg>
  );
}

export function SceneBackground() {
  const { scene, customTheme } = useTheme();
  if (scene === "classic") return null;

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
      {scene === "ocean" && <OceanScene />}
      {scene === "forest" && <ForestScene />}
      {scene === "beach" && <BeachScene />}
      {scene === "sunset" && <SunsetScene />}
      {scene === "aurora" && <AuroraScene />}
    </div>
  );
}
