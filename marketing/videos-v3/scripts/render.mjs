// Renders every composition to out/raw, normalizes loudness to -14 LUFS (true peak -1.5 dB) into out/final,
// and writes a frame-review sheet per video (frames at 0, 0.5, 1, 2 s, then every 2 s) to out/review.
// Usage: node scripts/render.mjs [id-substring ...]     (no args = all)
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia } from "@remotion/renderer";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FF = createRequire(import.meta.url)("ffmpeg-static");
for (const d of ["out/raw", "out/final", "out/review"]) mkdirSync(join(root, d), { recursive: true });

const filters = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: join(root, "src/index.ts"), publicDir: join(root, "public") });
const comps = (await getCompositions(serveUrl)).filter((c) => !filters.length || filters.some((f) => c.id.includes(f)));

function stats(input) {
  const r = require_spawn(FF, ["-hide_banner", "-i", input, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]);
  const m = r.match(/\{[\s\S]*?\}/g);
  return JSON.parse(m[m.length - 1]);
}

function require_spawn(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return (r.stderr || "") + (r.stdout || "");
}

const results = [];
for (const comp of comps) {
  const raw = join(root, "out/raw", comp.id + ".mp4");
  const fin = join(root, "out/final", comp.id + ".mp4");
  const t0 = Date.now();
  await renderMedia({ composition: comp, serveUrl, codec: "h264", outputLocation: raw, crf: 18, audioBitrate: "320k", concurrency: 6 });
  const s = stats(raw);
  spawnSync(FF, ["-y", "-hide_banner", "-loglevel", "error", "-i", raw, "-c:v", "copy", "-af",
    `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${s.input_i}:measured_TP=${s.input_tp}:measured_LRA=${s.input_lra}:measured_thresh=${s.input_thresh}:offset=${s.target_offset}:linear=true,aresample=48000,aformat=channel_layouts=stereo`,
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", fin]);
  const after = stats(fin);
  const dur = comp.durationInFrames / comp.fps;
  const times = [0, 0.5, 1, 2, ...Array.from({ length: Math.floor(dur / 2) }, (_, i) => (i + 2) * 2 - 0.01).filter((t) => t < dur)];
  const sel = times.map((t) => `eq(n\\,${Math.round(t * comp.fps)})`).join("+");
  spawnSync(FF, ["-y", "-hide_banner", "-loglevel", "error", "-i", fin, "-vf", `select='${sel}',scale=216:-2,tile=8x2`, "-frames:v", "1", "-vsync", "vfr", join(root, "out/review", comp.id + ".png")]);
  results.push({ id: comp.id, seconds: dur.toFixed(1), lufs: after.input_i, tp: after.input_tp, renderSec: Math.round((Date.now() - t0) / 1000) });
  console.log(JSON.stringify(results[results.length - 1]));
}
console.table(results);
