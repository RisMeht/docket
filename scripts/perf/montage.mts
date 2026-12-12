/* Puts screenshots side by side for review.
 *   npx tsx scripts/perf/montage.mts <out.jpg> <width> <a.png> <b.png> ... */
import sharp from "sharp";
const [out, w, ...files] = process.argv.slice(2);
const W = Number(w);
const imgs = await Promise.all(files.map((f) => sharp(f).resize({ width: W }).toBuffer({ resolveWithObject: true })));
const h = Math.max(...imgs.map((i) => i.info.height));
await sharp({ create: { width: W * imgs.length + 8 * (imgs.length - 1), height: h, channels: 3, background: "#888" } })
  .composite(imgs.map((i, k) => ({ input: i.data, left: k * (W + 8), top: 0 }))).jpeg({ quality: 85 }).toFile(out);
