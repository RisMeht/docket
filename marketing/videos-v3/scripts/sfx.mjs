// Synthesizes the sound effects used in the videos into public/sfx/*.wav.
// Everything is generated from math here, so there is nothing to license.
// Run: node scripts/sfx.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SR = 44100;
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sfx");
mkdirSync(out, { recursive: true });

function wav(name, samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  let peak = 0; for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const g = peak > 0 ? 0.89 / peak : 1;
  samples.forEach((s, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * g)) * 32767), 44 + i * 2));
  writeFileSync(join(out, name + ".wav"), buf);
}
const len = (s) => new Float32Array(Math.round(s * SR));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

// whoosh: filtered noise swept up then down
{ const a = len(0.45); let lp = 0;
  for (let i = 0; i < a.length; i++) { const t = i / a.length; const cut = 0.02 + 0.25 * Math.sin(Math.PI * t);
    lp += cut * (rnd() - lp); a[i] = lp * Math.sin(Math.PI * t) ** 1.5; } wav("whoosh", a); }
// pop: short sine drop (caption words)
{ const a = len(0.09); for (let i = 0; i < a.length; i++) { const t = i / SR; const f = 900 - 5000 * t;
    a[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 45); } wav("pop", a); }
// tick: tiny click for counters
{ const a = len(0.03); for (let i = 0; i < a.length; i++) { const t = i / SR; a[i] = Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 220); } wav("tick", a); }
// ding: check-off chime (two partials)
{ const a = len(0.9); for (let i = 0; i < a.length; i++) { const t = i / SR;
    a[i] = (Math.sin(2 * Math.PI * 1318.5 * t) + 0.5 * Math.sin(2 * Math.PI * 1975.5 * t) * (t > 0.08 ? 1 : 0)) * Math.exp(-t * 5); } wav("ding", a); }
// error: low double buzz (MISSING)
{ const a = len(0.5); for (let i = 0; i < a.length; i++) { const t = i / SR; const on = (t < 0.18 || (t > 0.24 && t < 0.42)) ? 1 : 0;
    a[i] = on * Math.sign(Math.sin(2 * Math.PI * 110 * t)) * 0.6 * Math.exp(-((t % 0.24)) * 4); } wav("error", a); }
// notif: phone notification blip
{ const a = len(0.25); for (let i = 0; i < a.length; i++) { const t = i / SR; const f = t < 0.08 ? 1760 : 2349;
    a[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-((t % 0.08)) * 30) * (t < 0.2 ? 1 : 0); } wav("notif", a); }
// coins: sparkly gem sound
{ const a = len(0.7); const notes = [1568, 2093, 2637, 3136];
  for (let i = 0; i < a.length; i++) { const t = i / SR; let s = 0;
    notes.forEach((f, k) => { const st = k * 0.06; if (t >= st) s += Math.sin(2 * Math.PI * f * (t - st)) * Math.exp(-(t - st) * 9); }); a[i] = s; } wav("coins", a); }
// riser: noise + rising tone into a reveal
{ const a = len(1.0); let lp = 0; for (let i = 0; i < a.length; i++) { const t = i / a.length; lp += 0.08 * (rnd() - lp);
    a[i] = (lp * 0.7 + 0.3 * Math.sin(2 * Math.PI * (200 + 1400 * t * t) * (i / SR))) * t ** 2; } wav("riser", a); }
// thud: impact on a big type card
{ const a = len(0.4); for (let i = 0; i < a.length; i++) { const t = i / SR; const f = 120 * Math.exp(-t * 8) + 40;
    a[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 9) + rnd() * 0.15 * Math.exp(-t * 60); } wav("thud", a); }
console.log("wrote", out);
