/* Side-by-side sheet of scan-compare outputs for one sample, for review.
 *   npx tsx scripts/perf/scan-sheet.mts <name> <out.jpg> [filters=color,bw,gray] [width=520] */
import sharp from "sharp";
const [name, out, fl = "color,bw,gray", wArg = "520"] = process.argv.slice(2);
const w = Number(wArg);
const files = fl.split(",").flatMap((f) => [`docs/scanner-compare/img/${name}-${f}-old.jpg`, `docs/scanner-compare/img/${name}-${f}-new.jpg`]);
const imgs = await Promise.all(files.map((f) => sharp(f).resize({ width: w }).toBuffer({ resolveWithObject: true })));
const h = Math.max(...imgs.map((i) => i.info.height));
await sharp({ create: { width: w * imgs.length + 8 * (imgs.length - 1), height: h, channels: 3, background: "#808080" } })
  .composite(imgs.map((i, k) => ({ input: i.data, left: k * (w + 8), top: 0 }))).jpeg({ quality: 85 }).toFile(out);
