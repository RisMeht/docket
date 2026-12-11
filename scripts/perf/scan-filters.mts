/* Runs the scanner's page filters (src/lib/scan/enhance.ts) on a photo and
 * writes one JPEG per filter plus a side-by-side sheet, for tuning.
 *   npx tsx scripts/perf/scan-filters.mts <photo> <outDir> */
import sharp from "sharp";
import { enhance, FILTERS } from "../../src/lib/scan/enhance";
const [src, outDir] = process.argv.slice(2);
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const files: string[] = [src];
for (const f of FILTERS.filter((x) => x.id !== "original")) {
  const t = Date.now();
  const r = enhance({ data: new Uint8ClampedArray(data), width: info.width, height: info.height }, f.id);
  console.log(f.id, `${Date.now() - t} ms`, `${info.width}x${info.height}`);
  await sharp(Buffer.from(r.data), { raw: { width: r.width, height: r.height, channels: 4 } }).jpeg({ quality: 80 }).toFile(`${outDir}/${f.id}.jpg`);
  files.push(`${outDir}/${f.id}.jpg`);
}
const w = 420;
const imgs = await Promise.all(files.map((f) => sharp(f).resize({ width: w }).toBuffer({ resolveWithObject: true })));
const h = Math.max(...imgs.map((i) => i.info.height));
await sharp({ create: { width: w * imgs.length + 10 * (imgs.length - 1), height: h, channels: 3, background: "#888" } })
  .composite(imgs.map((i, k) => ({ input: i.data, left: k * (w + 10), top: 0 }))).png().toFile(`${outDir}/sheet.png`);
