// Draws the "Winter village" theme as two SVG pictures (light and dark),
// in the same 2560x1600 format as the other painted scenes.
// Run: node scripts/draw-village-scene.mjs
import { writeFileSync } from "node:fs";

// Where the live layer (components/scene-background.tsx) twinkles lights
// and puffs smoke, in the picture's 2560x1600 coordinates.
const points = { bulbs: [], chimneys: [], tree: [] };

const W = 2560, H = 1600;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function ridge(y, amp, step, jitter) {
  let d = `M-50 ${y}`;
  for (let x = 0; x <= W + 100; x += step) d += ` Q${x + step / 2} ${y - amp * (0.4 + rnd()) - jitter * rnd()} ${x + step} ${y + (rnd() - 0.5) * jitter}`;
  return d + ` L${W + 100} ${H + 50} L-50 ${H + 50}Z`;
}
function pine(x, base, h, fill, snow) {
  const w = h * 0.42;
  let s = `<path d="M${x} ${base - h} L${x + w} ${base} L${x - w} ${base}Z" fill="${fill}"/>`;
  s += `<path d="M${x} ${base - h} L${x + w * 0.38} ${base - h * 0.62} Q${x} ${base - h * 0.55} ${x - w * 0.38} ${base - h * 0.62}Z" fill="${snow}"/>`;
  s += `<path d="M${x - w * 0.7} ${base - h * 0.3} Q${x} ${base - h * 0.2} ${x + w * 0.7} ${base - h * 0.3}" stroke="${snow}" stroke-width="${h * 0.035}" fill="none" stroke-linecap="round" opacity=".85"/>`;
  return s;
}
let rec = false;
function house(x, base, w, h, wall, roof, snow, win, glow) {
  const rh = h * 0.6;
  let s = `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="${wall}"/>`;
  s += `<path d="M${x - w * 0.12} ${base - h} L${x + w / 2} ${base - h - rh} L${x + w * 1.12} ${base - h}Z" fill="${roof}"/>`;
  s += `<path d="M${x - w * 0.14} ${base - h + 2} L${x + w / 2} ${base - h - rh - 6} L${x + w * 1.14} ${base - h + 2} L${x + w * 1.02} ${base - h + 14} Q${x + w / 2} ${base - h - rh + 22} ${x - w * 0.02} ${base - h + 14}Z" fill="${snow}"/>`;
  s += `<rect x="${x + w * 0.66}" y="${base - h - rh * 0.75}" width="${w * 0.12}" height="${rh * 0.5}" fill="${roof}"/>`;
  if (glow !== undefined && rec) points.chimneys.push([Math.round(x + w * 0.72), Math.round(base - h - rh * 0.75)]);
  // A wreath on the door.
  s += `<circle cx="${x + w * 0.5}" cy="${base - h * 0.3}" r="${w * 0.06}" fill="none" stroke="#166534" stroke-width="${w * 0.035}"/><circle cx="${x + w * 0.5}" cy="${base - h * 0.3 + w * 0.06}" r="${w * 0.018}" fill="#dc2626"/>`;
  const ww = w * 0.2;
  for (const fx of [0.18, 0.62]) {
    if (glow) s += `<rect x="${x + w * fx - 10}" y="${base - h * 0.68 - 10}" width="${ww + 20}" height="${ww * 1.1 + 20}" fill="url(#winglow)"/>`;
    s += `<rect x="${x + w * fx}" y="${base - h * 0.68}" width="${ww}" height="${ww * 1.1}" rx="3" fill="${win}"/>`;
  }
  s += `<rect x="${x + w * 0.42}" y="${base - h * 0.42}" width="${w * 0.16}" height="${h * 0.42}" rx="3" fill="${roof}" opacity=".85"/>`;
  return s;
}

function scene(mode) {
  seed = 7;
  const dark = mode === "dark";
  const c = dark
    ? { top: "#0b1430", bottom: "#2b3a67", far: "#3b4c7a", mid: "#55678f", near: "#c8d4ea", snow: "#e6eefb", pine: "#1d3b3a", pineFar: "#2c4a5c", wall: "#5b3a2e", roof: "#3a2324", win: "#ffd27a", body: "#f4f1e3" }
    : { top: "#b9d4ef", bottom: "#eef4fb", far: "#c4d5e8", mid: "#d6e2ef", near: "#f5f8fc", snow: "#ffffff", pine: "#2f5d4f", pineFar: "#7d9cab", wall: "#b0674a", roof: "#7a3b30", win: "#fef3c7", body: "#fffbea" };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>`;
  s += `<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${c.top}"/><stop offset="1" stop-color="${c.bottom}"/></linearGradient>`;
  s += `<radialGradient id="glow"><stop stop-color="${c.body}" stop-opacity=".55"/><stop offset="1" stop-color="${c.body}" stop-opacity="0"/></radialGradient>`;
  s += `<radialGradient id="winglow"><stop stop-color="#ffcf6b" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>`;
  s += `</defs><rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  if (dark) for (let i = 0; i < 160; i++) s += `<circle cx="${rnd() * W}" cy="${rnd() * 760}" r="${0.8 + rnd() * 1.8}" fill="#fff" opacity="${0.3 + rnd() * 0.6}"/>`;
  s += `<circle cx="1960" cy="330" r="420" fill="url(#glow)"/><circle cx="1960" cy="330" r="${dark ? 92 : 120}" fill="${c.body}" opacity="${dark ? 0.95 : 0.8}"/>`;
  s += `<path d="${ridge(860, 220, 320, 40)}" fill="${c.far}"/>`;
  for (let i = 0; i < 46; i++) s += pine(rnd() * W, 900 + rnd() * 60, 60 + rnd() * 50, c.pineFar, c.snow);
  s += `<path d="${ridge(1010, 120, 420, 30)}" fill="${c.mid}"/>`;
  // The village on the middle slope.
  const homes = [[620, 1090, 150, 110], [830, 1110, 120, 95], [1040, 1085, 170, 120], [1290, 1105, 130, 100], [1500, 1092, 160, 115], [1740, 1110, 120, 92]];
  rec = mode === "light";
  for (const [x, b, w, h] of homes) s += house(x, b, w, h, c.wall, c.roof, c.snow, c.win, dark);
  rec = false;
  // String lights between the roofs.
  const bulbs = ["#f87171", "#fde047", "#4ade80", "#60a5fa", "#f472b6"];
  s += `<path d="M700 975 Q900 1010 1110 960 Q1320 1000 1560 965 Q1700 990 1800 1000" stroke="${dark ? "#1f2937" : "#475569"}" stroke-width="2" fill="none"/>`;
  for (let i = 0; i < 34; i++) {
    const t = i / 33, x = 700 + t * 1100, y = 975 + Math.sin(t * Math.PI * 3) * 22 + 10;
    if (mode === "light") points.bulbs.push([Math.round(x), Math.round(y + 6), i % 5]);
    if (dark) s += `<circle cx="${x}" cy="${y + 6}" r="14" fill="${bulbs[i % 5]}" opacity=".28"/>`;
    s += `<circle cx="${x}" cy="${y + 6}" r="5" fill="${bulbs[i % 5]}"/>`;
  }
  for (let i = 0; i < 22; i++) { const x = rnd() * W; if (x > 560 && x < 1900) continue; s += pine(x, 1140 + rnd() * 40, 130 + rnd() * 90, c.pine, c.snow); }
  // The village Christmas tree, lit, with a star.
  {
    const tx = 2050, tb = 1215, th = 360;
    s += `<rect x="${tx - 14}" y="${tb - 10}" width="28" height="40" fill="#5b3a2e"/>`;
    for (const [k, w] of [[0, 1], [0.32, 0.8], [0.6, 0.58]]) {
      const top = tb - th * (0.45 + k * 0.95 * 0.6), bot = tb - th * k * 0.55;
      s += `<path d="M${tx} ${top} L${tx + 150 * w} ${bot} L${tx - 150 * w} ${bot}Z" fill="${dark ? "#14532d" : "#1f6b45"}"/>`;
      s += `<path d="M${tx - 150 * w} ${bot} Q${tx} ${bot - 22} ${tx + 150 * w} ${bot}" stroke="${c.snow}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>`;
    }
    for (let i = 0; i < 26; i++) {
      const t = rnd(), yy = tb - 20 - t * (th - 60), half = 140 * (1 - t * 0.85) * 0.85;
      const xx = tx + (rnd() * 2 - 1) * half;
      if (mode === "light") points.tree.push([Math.round(xx), Math.round(yy), i % 5]);
      s += `<circle cx="${xx}" cy="${yy}" r="6" fill="${bulbs[i % 5]}"/>`;
    }
    const sy = tb - th - 20;
    s += `<path d="M${tx} ${sy - 30} l9 20 22 3 -16 15 4 22 -19 -11 -19 11 4 -22 -16 -15 22 -3z" fill="#fde047" stroke="#fff7d6" stroke-width="2"/>`;
    if (mode === "light") points.star = [tx, sy - 6];
  }
  s += `<path d="${ridge(1250, 70, 520, 20)}" fill="${c.near}"/>`;
  for (const x of [120, 300, 2240, 2440]) s += pine(x, 1330, 300, c.pine, c.snow);
  s += `<path d="M0 1460 C640 1400 1280 1470 1920 1420 C2240 1400 2440 1430 2560 1420 V1600 H0Z" fill="${c.snow}"/>`;
  if (!dark) s += `<rect width="${W}" height="${H}" fill="#fff" opacity=".06"/>`;
  return s + "</svg>";
}

for (const mode of ["light", "dark"]) writeFileSync(`public/scenes/village-${mode}.svg`, scene(mode));
writeFileSync("src/components/scenes/village-points.json", JSON.stringify(points));
console.log("wrote public/scenes/village-light.svg, village-dark.svg and village-points.json");
