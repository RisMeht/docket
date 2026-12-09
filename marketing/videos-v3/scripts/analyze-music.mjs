// Finds tempo, first strong beat and the most energetic window of each track.
// Usage: node scripts/analyze-music.mjs  -> writes music/analysis.json
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import ffmpeg from "ffmpeg-static";

const dir = path.resolve("music");
const SR = 11025, HOP = 256; // ~23 ms frames
const out = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith(".mp3"))) {
  const pcm = execFileSync(ffmpeg, ["-v", "error", "-i", path.join(dir, f), "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  const x = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
  const n = Math.floor(x.length / HOP);
  const energy = new Float32Array(n), flux = new Float32Array(n);
  let prevLow = 0;
  for (let i = 0; i < n; i++) {
    let e = 0, low = 0, lp = 0;
    for (let j = 0; j < HOP; j++) { const s = x[i * HOP + j]; e += s * s; lp += 0.08 * (s - lp); low += lp * lp; }
    energy[i] = Math.sqrt(e / HOP);
    flux[i] = Math.max(0, Math.sqrt(low / HOP) - prevLow) + 0.5 * Math.max(0, energy[i] - (i ? energy[i - 1] : 0));
    prevLow = Math.sqrt(low / HOP);
  }
  // tempo by autocorrelation of onset flux, 80-170 bpm
  const fps = SR / HOP; let best = 0, bestLag = 0;
  for (let bpm = 80; bpm <= 170; bpm += 0.5) {
    const lag = (60 / bpm) * fps; let s = 0;
    for (let i = 0; i + lag * 4 < n; i++) { const a = flux[i]; s += a * (lin(flux, i + lag) + 0.5 * lin(flux, i + 2 * lag) + 0.25 * lin(flux, i + 4 * lag)); }
    if (s > best) { best = s; bestLag = lag; }
  }
  const bpm = +(60 * fps / bestLag).toFixed(1);
  // beat phase: offset maximizing flux on the grid
  let bestPh = 0, bestPs = -1;
  for (let ph = 0; ph < bestLag; ph += 0.25) { let s = 0; for (let t = ph; t < n; t += bestLag) s += lin(flux, t); if (s > bestPs) { bestPs = s; bestPh = ph; } }
  const beat0 = bestPh / fps, beat = 60 / bpm;
  // most energetic 24 s window starting on a downbeat (every 4 beats)
  const win = Math.round(24 * fps); let bestW = 0, bestStart = 0;
  for (let t = bestPh; t + win < n; t += bestLag * 4) { let s = 0; for (let i = Math.round(t); i < Math.round(t) + win; i++) s += energy[i]; if (s > bestW) { bestW = s; bestStart = t; } }
  const dur = x.length / SR;
  out[f.replace(".mp3", "")] = { bpm, beat: +beat.toFixed(4), beat0: +beat0.toFixed(3), bestStart: +(bestStart / fps).toFixed(3), duration: +dur.toFixed(1) };
  console.log(f, out[f.replace(".mp3", "")]);
}
writeFileSync(path.join(dir, "analysis.json"), JSON.stringify(out, null, 2));
function lin(a, t) { const i = Math.floor(t), f = t - i; return i + 1 < a.length ? a[i] * (1 - f) + a[i + 1] * f : 0; }
