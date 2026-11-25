// Draws the "Winter village" theme (Christmas Eve) as two SVG pictures,
// light (golden-hour snow) and dark (aurora night), in the same 2560x1600
// format as the other painted scenes. Christmas mode uses it too.
// Run: node scripts/draw-village-scene.mjs
import { writeFileSync } from "node:fs";

// Where the live layer (components/scene-background.tsx, VillageSnow)
// twinkles lights, flickers windows, glows lamps and puffs smoke, in the
// picture's 2560x1600 coordinates.
const points = { bulbs: [], chimneys: [], tree: [], windows: [], lamps: [], sparkles: [], star: null, moon: [1990, 300] };

const W = 2560, H = 1600;
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BULBS = ["#ff5a5a", "#ffd34d", "#4ade80", "#5aa8ff", "#ff6fb5"];

// A jagged range of snowy peaks: each peak a two-tone mountain with a cap.
function range(baseY, peakMin, peakMax, step, body, shade, cap, capShade) {
  let s = "";
  for (let x = -200; x < W + 200; x += step * (0.7 + rnd() * 0.6)) {
    const h = peakMin + rnd() * (peakMax - peakMin);
    const w = h * (1.1 + rnd() * 0.6);
    const top = baseY - h, px = x + (rnd() - 0.5) * 60;
    s += `<path d="M${px - w} ${baseY} L${px} ${top} L${px + w} ${baseY}Z" fill="${body}"/>`;
    s += `<path d="M${px} ${top} L${px + w} ${baseY} L${px + w * 0.15} ${baseY}Z" fill="${shade}"/>`;
    const ch = h * (0.28 + rnd() * 0.12);
    const k = ch / h;
    let cp = `M${px - w * k} ${top + ch}`;
    const n = 4;
    for (let i = 1; i <= n; i++) cp += ` L${px - w * k + (2 * w * k * i) / n - (w * k) / n} ${top + ch - 18 - rnd() * 26} L${px - w * k + (2 * w * k * i) / n} ${top + ch + (rnd() - 0.3) * 14}`;
    s += `<path d="${cp} L${px} ${top}Z" fill="${cap}"/>`;
    s += `<path d="M${px} ${top} L${px + w * k} ${top + ch} L${px + w * k * 0.4} ${top + ch + 10} Z" fill="${capShade}"/>`;
  }
  return s;
}
function hill(y, amp, step, fill) {
  let d = `M-50 ${y}`;
  for (let x = -50; x <= W + 100; x += step) d += ` Q${x + step / 2} ${y - amp * (0.4 + rnd())} ${x + step} ${y + (rnd() - 0.5) * amp * 0.4}`;
  return `<path d="${d} L${W + 100} ${H + 50} L-50 ${H + 50}Z" fill="${fill}"/>`;
}
function pine(x, base, h, fill, snow, dark = fill) {
  const w = h * 0.36;
  let s = `<rect x="${x - h * 0.03}" y="${base - h * 0.08}" width="${h * 0.06}" height="${h * 0.1}" fill="#3b2a22"/>`;
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const top = base - h + h * t * 0.78, bot = base - h * 0.06 - h * (tiers - 1 - i) * 0.17;
    const ww = w * (0.45 + t * 0.6);
    s += `<path d="M${x} ${top} L${x + ww} ${bot} Q${x} ${bot + h * 0.04} ${x - ww} ${bot}Z" fill="${i % 2 ? dark : fill}"/>`;
    s += `<path d="M${x - ww * 0.92} ${bot - 2} Q${x - ww * 0.3} ${bot - h * 0.05} ${x} ${bot - h * 0.02} Q${x + ww * 0.4} ${bot - h * 0.06} ${x + ww * 0.95} ${bot - 2} Q${x} ${bot + h * 0.012} ${x - ww * 0.92} ${bot - 2}Z" fill="${snow}"/>`;
  }
  s += `<path d="M${x} ${base - h - 2} L${x + w * 0.16} ${base - h + h * 0.12} Q${x} ${base - h + h * 0.09} ${x - w * 0.16} ${base - h + h * 0.12}Z" fill="${snow}"/>`;
  return s;
}

function house(c, dark, x, base, w, h, wall, opts = {}) {
  const rh = h * (opts.steep ? 0.95 : 0.62);
  const side = w * 0.32;
  let s = "";
  // Light pooling on the snow in front.
  if (dark) s += `<ellipse cx="${x + w / 2}" cy="${base + 10}" rx="${w * 0.9}" ry="${h * 0.22}" fill="url(#pool)"/>`;
  // Side wall (shaded) and front.
  s += `<path d="M${x + w} ${base} L${x + w + side} ${base - side * 0.35} L${x + w + side} ${base - h - side * 0.35} L${x + w} ${base - h}Z" fill="${wall}"/>`;
  s += `<path d="M${x + w} ${base} L${x + w + side} ${base - side * 0.35} L${x + w + side} ${base - h - side * 0.35} L${x + w} ${base - h}Z" fill="#000" opacity="${dark ? 0.32 : 0.18}"/>`;
  s += `<rect x="${x}" y="${base - h}" width="${w}" height="${h}" fill="${wall}"/>`;
  // Roof: gable on the front, slope running back.
  s += `<path d="M${x + w / 2} ${base - h - rh} L${x + w / 2 + side} ${base - h - rh - side * 0.35} L${x + w + side + w * 0.08} ${base - h - side * 0.35 + 4} L${x + w + w * 0.08} ${base - h + 4}Z" fill="${c.roof}"/>`;
  s += `<path d="M${x + w / 2} ${base - h - rh} L${x + w / 2 + side} ${base - h - rh - side * 0.35} L${x + w + side + w * 0.08} ${base - h - side * 0.35 + 4} L${x + w + w * 0.08} ${base - h + 4}Z" fill="${c.snow}" opacity=".92"/>`;
  s += `<path d="M${x - w * 0.1} ${base - h + 6} L${x + w / 2} ${base - h - rh} L${x + w * 1.1} ${base - h + 6}Z" fill="${c.roof}"/>`;
  s += `<path d="M${x - w * 0.12} ${base - h + 4} L${x + w / 2} ${base - h - rh - 8} L${x + w * 1.12} ${base - h + 4} Q${x + w * 0.9} ${base - h + 16} ${x + w * 0.78} ${base - h + 8} Q${x + w / 2} ${base - h - rh + 30} ${x + w * 0.2} ${base - h + 10} Q${x} ${base - h + 18} ${x - w * 0.12} ${base - h + 4}Z" fill="${c.snow}"/>`;
  // Icicles.
  for (let i = 0; i < 7; i++) { const ix = x + w * (0.05 + i * 0.14); s += `<path d="M${ix - 3} ${base - h + 6} L${ix} ${base - h + 16 + rnd() * 14} L${ix + 3} ${base - h + 6}Z" fill="${c.ice}"/>`; }
  // Chimney.
  if (!opts.noChimney) {
    const cx = x + w * 0.72, cy = base - h - rh * 0.62;
    s += `<rect x="${cx}" y="${cy}" width="${w * 0.11}" height="${rh * 0.45}" fill="${c.brick}"/><rect x="${cx - 4}" y="${cy - 8}" width="${w * 0.11 + 8}" height="12" rx="4" fill="${c.snow}"/>`;
    points.chimneys.push([Math.round(cx + w * 0.055), Math.round(cy - 10)]);
  }
  // Windows with muntins and a warm glow.
  const ww = w * 0.2, wh = ww * 1.15;
  for (const fx of opts.one ? [0.4] : [0.14, 0.66]) {
    const wx = x + w * fx, wy = base - h * 0.72;
    if (dark) s += `<rect x="${wx - 16}" y="${wy - 16}" width="${ww + 32}" height="${wh + 32}" rx="10" fill="url(#winglow)"/>`;
    s += `<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" rx="3" fill="${c.win}"/>`;
    s += `<path d="M${wx + ww / 2} ${wy} V${wy + wh} M${wx} ${wy + wh / 2} H${wx + ww}" stroke="${c.frame}" stroke-width="2.5"/>`;
    s += `<rect x="${wx - 4}" y="${wy + wh - 2}" width="${ww + 8}" height="7" rx="3" fill="${c.snow}"/>`;
    points.windows.push([Math.round(wx + ww / 2), Math.round(wy + wh / 2), Math.round(ww), Math.round(wh)]);
  }
  // Door with a wreath.
  if (!opts.one) {
    s += `<rect x="${x + w * 0.42}" y="${base - h * 0.42}" width="${w * 0.16}" height="${h * 0.42}" rx="4" fill="${c.door}"/>`;
    s += `<circle cx="${x + w * 0.5}" cy="${base - h * 0.3}" r="${w * 0.05}" fill="none" stroke="#1f6b3a" stroke-width="${w * 0.03}"/><circle cx="${x + w * 0.5}" cy="${base - h * 0.3 + w * 0.05}" r="${w * 0.016}" fill="#e11d48"/>`;
  }
  return s;
}

function church(c, dark, x, base) {
  const w = 190, h = 150;
  let s = house(c, dark, x, base, w, h, c.cream, { noChimney: true, one: true, steep: true });
  // Steeple.
  const sx = x + w * 0.5 - 34, sb = base - h - 120;
  s += `<rect x="${sx}" y="${sb - 120}" width="68" height="150" fill="${c.cream}"/><rect x="${sx + 68}" y="${sb - 120}" width="20" height="150" fill="#000" opacity="${dark ? 0.3 : 0.15}"/>`;
  s += `<path d="M${sx - 12} ${sb - 118} L${sx + 34} ${sb - 300} L${sx + 80} ${sb - 118}Z" fill="${c.roof}"/><path d="M${sx - 12} ${sb - 118} L${sx + 34} ${sb - 300} L${sx + 10} ${sb - 118}Z" fill="${c.snow}" opacity=".9"/>`;
  s += `<circle cx="${sx + 34}" cy="${sb - 70}" r="20" fill="${c.win}"/><path d="M${sx + 34} ${sb - 90} V${sb - 50} M${sx + 14} ${sb - 70} H${sx + 54}" stroke="${c.frame}" stroke-width="3"/>`;
  if (dark) s += `<circle cx="${sx + 34}" cy="${sb - 70}" r="60" fill="url(#winglow)"/>`;
  points.windows.push([sx + 34, sb - 70, 40, 40]);
  s += `<path d="M${sx + 34} ${sb - 300} V${sb - 340} M${sx + 22} ${sb - 326} H${sx + 46}" stroke="${dark ? "#fcd34d" : "#a16207"}" stroke-width="5" stroke-linecap="round"/>`;
  return s;
}

function lamp(c, dark, x, base) {
  let s = "";
  if (dark) s += `<ellipse cx="${x}" cy="${base + 6}" rx="80" ry="18" fill="url(#pool)"/><circle cx="${x}" cy="${base - 118}" r="70" fill="url(#lampglow)"/>`;
  s += `<rect x="${x - 4}" y="${base - 110}" width="8" height="110" fill="${c.iron}"/><rect x="${x - 10}" y="${base - 6}" width="20" height="8" rx="3" fill="${c.iron}"/>`;
  s += `<path d="M${x - 14} ${base - 112} L${x + 14} ${base - 112} L${x + 10} ${base - 136} L${x - 10} ${base - 136}Z" fill="${c.lampLit}"/><path d="M${x - 17} ${base - 136} L${x} ${base - 148} L${x + 17} ${base - 136}Z" fill="${c.iron}"/><path d="M${x - 15} ${base - 139} L${x} ${base - 150} L${x + 15} ${base - 139}" stroke="${c.snow}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  points.lamps.push([x, base - 124]);
  return s;
}

/** A sagging string of lights from (x1,y1) to (x2,y2). */
function lights(c, dark, x1, y1, x2, y2, sag, n) {
  let s = `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.max(y1, y2) + sag * 2} ${x2} ${y2}" stroke="${c.wire}" stroke-width="2" fill="none"/>`;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const mx = (x1 + x2) / 2, my = Math.max(y1, y2) + sag * 2;
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2 + 6;
    const col = (points.bulbs.length + i) % 5;
    if (dark) s += `<circle cx="${x}" cy="${y}" r="13" fill="${BULBS[col]}" opacity=".3"/>`;
    s += `<ellipse cx="${x}" cy="${y}" rx="4.5" ry="6" fill="${BULBS[col]}"/>`;
    points.bulbs.push([Math.round(x), Math.round(y), col]);
  }
  return s;
}

function tree(c, dark, tx, tb, th) {
  let s = "";
  if (dark) s += `<ellipse cx="${tx}" cy="${tb + 10}" rx="320" ry="60" fill="url(#pool)"/><circle cx="${tx}" cy="${tb - th * 0.45}" r="${th * 0.75}" fill="url(#treeglow)"/>`;
  s += `<rect x="${tx - 16}" y="${tb - 20}" width="32" height="46" fill="#4a2f24"/>`;
  const tiers = [[0, 1], [0.24, 0.86], [0.46, 0.7], [0.66, 0.52], [0.82, 0.34]];
  for (const [k, w] of tiers) {
    const top = tb - th * (k + 0.26), bot = tb - th * k * 0.92;
    s += `<path d="M${tx} ${top} L${tx + 175 * w} ${bot} Q${tx} ${bot + 22} ${tx - 175 * w} ${bot}Z" fill="${c.treeA}"/>`;
    s += `<path d="M${tx} ${top} L${tx + 175 * w} ${bot} Q${tx + 60 * w} ${bot + 14} ${tx + 10} ${bot + 6}Z" fill="${c.treeB}"/>`;
    s += `<path d="M${tx - 175 * w} ${bot} Q${tx} ${bot - 26} ${tx + 175 * w} ${bot}" stroke="${c.snow}" stroke-width="8" fill="none" stroke-linecap="round" opacity=".85"/>`;
  }
  // Gold garland spiral.
  for (let i = 0; i < 4; i++) {
    const y0 = tb - th * (0.12 + i * 0.2), y1 = y0 - th * 0.12, w0 = 160 * (1 - i * 0.22), w1 = 160 * (1 - (i + 0.6) * 0.22);
    s += `<path d="M${tx - w0} ${y0} Q${tx} ${y0 + 20} ${tx + w1} ${y1}" stroke="#fbbf24" stroke-width="5" fill="none" opacity=".8"/>`;
  }
  for (let i = 0; i < 44; i++) {
    const t = rnd(), yy = tb - 26 - t * (th * 0.98), half = 165 * (1 - t * 0.92) * 0.85;
    const xx = tx + (rnd() * 2 - 1) * half;
    const col = i % 5;
    if (i % 3 === 0) s += `<circle cx="${xx}" cy="${yy}" r="9" fill="${BULBS[col]}"/><circle cx="${xx - 3}" cy="${yy - 3}" r="3" fill="#fff" opacity=".7"/>`;
    else s += `<circle cx="${xx}" cy="${yy}" r="5" fill="${BULBS[col]}"/>`;
    points.tree.push([Math.round(xx), Math.round(yy), col]);
  }
  const sy = tb - th * 1.1;
  s += `<path d="M${tx} ${sy - 40} l12 27 29 4 -21 20 5 29 -25 -14 -25 14 5 -29 -21 -20 29 -4z" fill="#ffd34d" stroke="#fff6d0" stroke-width="3"/>`;
  points.star = [tx, sy - 4];
  // Presents.
  for (const [dx, w, h, col, rib] of [[-120, 60, 44, "#dc2626", "#fde68a"], [-50, 50, 36, "#2563eb", "#f9fafb"], [70, 64, 48, "#16a34a", "#fca5a5"], [140, 44, 34, "#a855f7", "#fde68a"]]) {
    s += `<rect x="${tx + dx}" y="${tb + 22 - h}" width="${w}" height="${h}" rx="4" fill="${col}"/><rect x="${tx + dx + w / 2 - 5}" y="${tb + 22 - h}" width="10" height="${h}" fill="${rib}"/><rect x="${tx + dx}" y="${tb + 22 - h / 2 - 5}" width="${w}" height="10" fill="${rib}"/>`;
  }
  return s;
}

function snowman(c, x, base) {
  let s = `<ellipse cx="${x}" cy="${base + 4}" rx="70" ry="12" fill="#000" opacity=".08"/>`;
  s += `<circle cx="${x}" cy="${base - 48}" r="56" fill="${c.snow}"/><circle cx="${x}" cy="${base - 132}" r="40" fill="${c.snow}"/><circle cx="${x}" cy="${base - 192}" r="30" fill="${c.snow}"/>`;
  s += `<circle cx="${x + 16}" cy="${base - 48}" r="56" fill="#94a3b8" opacity=".12"/>`;
  s += `<path d="M${x - 30} ${base - 168} Q${x} ${base - 156} ${x + 32} ${base - 168} L${x + 34} ${base - 152} Q${x} ${base - 142} ${x - 32} ${base - 152}Z" fill="#dc2626"/><rect x="${x + 14}" y="${base - 160}" width="14" height="44" rx="5" fill="#b91c1c" transform="rotate(-8 ${x + 20} ${base - 140})"/>`;
  s += `<rect x="${x - 26}" y="${base - 232}" width="52" height="10" rx="3" fill="#1f2937"/><rect x="${x - 18}" y="${base - 268}" width="36" height="40" rx="4" fill="#1f2937"/><rect x="${x - 18}" y="${base - 240}" width="36" height="7" fill="#dc2626"/>`;
  s += `<circle cx="${x - 10}" cy="${base - 198}" r="3.5" fill="#1f2937"/><circle cx="${x + 10}" cy="${base - 198}" r="3.5" fill="#1f2937"/><path d="M${x} ${base - 190} L${x + 26} ${base - 186} L${x} ${base - 183}Z" fill="#f97316"/>`;
  for (const k of [0, 1, 2]) s += `<circle cx="${x}" cy="${base - 140 + k * 14}" r="3.5" fill="#1f2937"/>`;
  s += `<path d="M${x - 38} ${base - 136} L${x - 92} ${base - 168} M${x - 74} ${base - 158} L${x - 84} ${base - 182} M${x + 38} ${base - 136} L${x + 90} ${base - 158}" stroke="#5b3a2e" stroke-width="5" stroke-linecap="round"/>`;
  return s;
}

function scene(mode) {
  seed = 11;
  const dark = mode === "dark";
  const c = dark
    ? { top: "#070b22", mid: "#13204a", low: "#2c2f68", glow: "#7b4f9e", far: "#3a4776", farShade: "#2d3863", farCap: "#dbe5f7", farCapShade: "#aebbd8", mid2: "#2c3a63", mid2Shade: "#222d51", ridge: "#4d5f8c", ground: "#c9d6ec", near: "#e6eefb", snow: "#eef4ff", ice: "#cfe3ff", pineFar: "#1e3a4a", pine: "#17352f", pineDark: "#112a25", treeA: "#14532d", treeB: "#0f3f23", roof: "#3b2324", brick: "#6b3a30", cream: "#d9c9a3", door: "#3b2a22", frame: "#7a4e2e", win: "#ffcf73", wire: "#0f172a", iron: "#111827", lampLit: "#ffe3a3", body: "#f8f4e3", pond: "#3f5f8f", pondHi: "#8fb2e0" }
    : { top: "#7fa6dc", mid: "#c6c3e6", low: "#f6cdbf", glow: "#ffd9a8", far: "#b9c6e2", farShade: "#a3b2d4", farCap: "#ffffff", farCapShade: "#e2e9f6", mid2: "#a9bcd8", mid2Shade: "#97abcb", ridge: "#dbe6f3", ground: "#f2f6fc", near: "#fbfcff", snow: "#ffffff", ice: "#e3f1ff", pineFar: "#7f9db0", pine: "#2f6a55", pineDark: "#245644", treeA: "#1f7a4c", treeB: "#18643e", roof: "#8a3b2f", brick: "#a4553f", cream: "#f2e6cc", door: "#6b4232", frame: "#8a5a35", win: "#ffe7a8", wire: "#334155", iron: "#334155", lampLit: "#fff3c4", body: "#fff4dc", pond: "#a9c7ea", pondHi: "#eaf4ff" };
  const walls = dark ? ["#7a3b33", "#2f5546", "#c2ad86", "#3c5280", "#6b4a3a", "#8a4a5c"] : ["#c9573f", "#4f8a70", "#f0dfbf", "#6d8bc0", "#b0785a", "#c76b86"];

  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>`;
  s += `<linearGradient id="sky" x2="0" y2="1"><stop stop-color="${c.top}"/><stop offset="${dark ? 0.32 : 0.22}" stop-color="${c.mid}"/><stop offset="${dark ? 0.48 : 0.38}" stop-color="${c.low}"/><stop offset="${dark ? 0.6 : 0.52}" stop-color="${c.glow}"/></linearGradient>`;
  s += `<radialGradient id="glow"><stop stop-color="${c.body}" stop-opacity=".6"/><stop offset=".35" stop-color="${c.body}" stop-opacity=".18"/><stop offset="1" stop-color="${c.body}" stop-opacity="0"/></radialGradient>`;
  s += `<radialGradient id="winglow"><stop stop-color="#ffc861" stop-opacity=".7"/><stop offset="1" stop-color="#ffc861" stop-opacity="0"/></radialGradient>`;
  s += `<radialGradient id="lampglow"><stop stop-color="#ffd98a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>`;
  s += `<radialGradient id="treeglow"><stop stop-color="#ffcf6b" stop-opacity=".32"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>`;
  s += `<radialGradient id="pool"><stop stop-color="#ffc861" stop-opacity=".38"/><stop offset="1" stop-color="#ffc861" stop-opacity="0"/></radialGradient>`;
  s += `<linearGradient id="pondg" x2="0" y2="1"><stop stop-color="${c.pondHi}"/><stop offset="1" stop-color="${c.pond}"/></linearGradient>`;
  s += `<linearGradient id="aur" x1="0" x2="1"><stop stop-color="#34d399" stop-opacity="0"/><stop offset=".3" stop-color="#34d399" stop-opacity=".55"/><stop offset=".65" stop-color="#22d3ee" stop-opacity=".4"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></linearGradient>`;
  s += `<filter id="soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="26"/></filter>`;
  s += `<radialGradient id="vig" cx=".5" cy=".45" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${dark ? 0.35 : 0.08}"/></radialGradient>`;
  s += `</defs><rect width="${W}" height="${H}" fill="url(#sky)"/>`;

  // Sky: stars and a faint aurora at night, soft pink clouds by day.
  if (dark) {
    for (let i = 0; i < 260; i++) s += `<circle cx="${rnd() * W}" cy="${rnd() * 820}" r="${0.7 + rnd() * 1.9}" fill="#fff" opacity="${0.25 + rnd() * 0.7}"/>`;
    for (let i = 0; i < 9; i++) { const x = rnd() * W, y = rnd() * 600; s += `<path d="M${x - 9} ${y} H${x + 9} M${x} ${y - 9} V${y + 9}" stroke="#fff" stroke-width="1.6" opacity=".7"/><circle cx="${x}" cy="${y}" r="2.6" fill="#fff"/>`; }
    s += `<g filter="url(#soft)" opacity=".55"><path d="M-100 360 C400 200 800 420 1300 260 S2200 180 2700 330 L2700 420 C2200 300 1800 380 1300 380 S400 330 -100 480Z" fill="url(#aur)"/><path d="M200 220 C700 120 1100 300 1600 170 S2300 120 2700 200 L2700 260 C2200 190 1900 260 1500 250 S700 220 200 300Z" fill="url(#aur)" opacity=".7"/></g>`;
  } else {
    for (let i = 0; i < 7; i++) { const x = rnd() * W, y = 160 + rnd() * 420, w = 260 + rnd() * 340; s += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${34 + rnd() * 30}" fill="#fff" opacity="${0.18 + rnd() * 0.2}" filter="url(#soft)"/>`; }
  }
  // Moon (night) or low winter sun (day).
  if (dark) {
    s += `<circle cx="1990" cy="300" r="520" fill="url(#glow)"/><circle cx="1990" cy="300" r="104" fill="${c.body}"/>`;
    s += `<circle cx="1958" cy="276" r="18" fill="#e6dfc8" opacity=".7"/><circle cx="2020" cy="330" r="12" fill="#e6dfc8" opacity=".6"/><circle cx="2030" cy="262" r="8" fill="#e6dfc8" opacity=".6"/>`;
  } else {
    s += `<circle cx="2040" cy="440" r="700" fill="url(#glow)"/><circle cx="2040" cy="440" r="112" fill="#fff4dc"/><circle cx="2040" cy="440" r="170" fill="#ffe7b8" opacity=".35"/>`;
  }

  // Mountains, far to near.
  s += range(940, 380, 560, 340, c.far, c.farShade, c.farCap, c.farCapShade);
  for (let i = 0; i < 70; i++) s += pine(rnd() * W, 960 + rnd() * 40, 40 + rnd() * 40, c.pineFar, c.snow, c.pineFar);
  s += range(1010, 160, 260, 300, c.mid2, c.mid2Shade, c.farCap, c.farCapShade);
  s += hill(1040, 50, 360, c.ridge);
  for (let i = 0; i < 46; i++) { const x = rnd() * W; s += pine(x, 1040 + rnd() * 30, 70 + rnd() * 60, c.pine, c.snow, c.pineDark); }
  s += hill(1110, 40, 460, c.ground);

  // The village along a curving lane.
  const lane = `M-50 1250 C500 1180 900 1230 1300 1205 S2100 1180 2650 1230 L2650 1290 C2100 1240 1700 1270 1300 1265 S500 1250 -50 1310Z`;
  const homes = [
    [300, 1188, 150, 115], [500, 1176, 130, 100], [690, 1196, 175, 128], [930, 1180, 140, 108],
    [1560, 1192, 165, 122], [1780, 1178, 130, 98], [2330, 1196, 150, 112], [2490, 1186, 120, 92],
  ];
  let k = 0;
  for (const [x, b, w, h] of homes) s += house(c, dark, x, b, w, h, walls[k++ % walls.length]);
  s += church(c, dark, 1180, 1192);
  // String lights from house to house.
  s += lights(c, dark, 380, 1080, 560, 1084, 14, 9);
  s += lights(c, dark, 560, 1084, 780, 1074, 18, 11);
  s += lights(c, dark, 780, 1074, 1000, 1082, 16, 11);
  s += lights(c, dark, 1000, 1082, 1270, 1048, 22, 13);
  s += lights(c, dark, 1290, 1048, 1640, 1080, 26, 16);
  s += lights(c, dark, 1640, 1080, 1840, 1086, 14, 10);
  s += lights(c, dark, 2400, 1092, 2550, 1090, 12, 8);
  s += `<path d="${lane}" fill="${c.near}"/>`;
  s += `<path d="M-50 1262 C500 1196 900 1242 1300 1220 S2100 1196 2650 1246" stroke="${dark ? "#9fb2d4" : "#e2e9f4"}" stroke-width="6" fill="none" opacity=".7"/>`;
  for (const x of [220, 880, 1460, 1990]) s += lamp(c, dark, x, 1262);

  // The town tree in the square.
  s += tree(c, dark, 2110, 1300, 440);

  // Near snow with a frozen pond, a snowman and big pines.
  s += hill(1330, 36, 520, c.near);
  s += `<ellipse cx="640" cy="1430" rx="420" ry="74" fill="url(#pondg)"/><ellipse cx="640" cy="1430" rx="420" ry="74" fill="none" stroke="${c.snow}" stroke-width="10" opacity=".85"/>`;
  for (let i = 0; i < 6; i++) s += `<path d="M${420 + i * 80} ${1410 + (i % 2) * 22} q40 -6 70 4" stroke="#fff" stroke-width="3" fill="none" opacity=".45"/>`;
  if (dark) for (const [x, y, col] of points.tree.slice(0, 10)) s += `<ellipse cx="${640 + (x - 2110) * 0.18}" cy="${1428 + ((y - 1300) * -0.05)}" rx="3" ry="9" fill="${BULBS[col]}" opacity=".35"/>`;
  s += snowman(c, 1060, 1470);
  // A sled.
  s += `<path d="M1180 1478 h120 q16 0 16 -14" stroke="#7c2d12" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="1190" y="1448" width="110" height="18" rx="6" fill="#dc2626"/>`;
  for (const [x, b, h] of [[70, 1560, 560], [250, 1590, 440], [2320, 1590, 470], [2500, 1570, 600]]) s += pine(x, b, h, c.pine, c.snow, c.pineDark);
  s += `<path d="M0 1520 C600 1470 1300 1540 1900 1500 C2240 1480 2440 1500 2560 1490 V1600 H0Z" fill="${c.snow}"/>`;
  for (let i = 0; i < 60; i++) points.sparkles.push([Math.round(rnd() * W), Math.round(1330 + rnd() * 260)]);
  s += `<rect width="${W}" height="${H}" fill="url(#vig)"/>`;
  return s + "</svg>";
}

// Points come from the first (light) pass; both modes share the layout.
const light = scene("light");
const lightPoints = JSON.parse(JSON.stringify(points));
for (const k of ["bulbs", "chimneys", "tree", "windows", "lamps", "sparkles"]) points[k] = [];
const dark = scene("dark");
writeFileSync("public/scenes/village-light.svg", light);
writeFileSync("public/scenes/village-dark.svg", dark);
writeFileSync("src/components/scenes/village-points.json", JSON.stringify(lightPoints));
console.log("wrote public/scenes/village-light.svg, village-dark.svg and village-points.json", Object.fromEntries(Object.entries(lightPoints).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])));
