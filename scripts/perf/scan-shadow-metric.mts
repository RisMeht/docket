/* How well shadows are gone: on each photo, the shadowed paper is found in
 * the unfiltered page (blurred brightness under 60% of lit paper), then the
 * filtered page is measured there: paper brightness (80th percentile, 255 =
 * white) and colour cast (max-min channel on paper pixels, 0 = neutral).
 *   npx tsx scripts/perf/scan-shadow-metric.mts [name ...] */
import sharp from "sharp";
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["IMG_1307", "IMG_1308", "IMG_1312", "synthetic-shadow"];
const raw = async (f: string, blur = 0) => { let s = sharp(f); if (blur) s = s.blur(blur); return s.raw().toBuffer({ resolveWithObject: true }); };
for (const name of names) {
  const row: string[] = [];
  for (const v of ["old", "new"]) {
    const orig = await raw(`docs/scanner-compare/img/${name}-original-${v}.jpg`, 12);
    const { data: od, info } = orig;
    const lum = (d: Buffer, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const all: number[] = [];
    for (let i = 0; i < od.length; i += 3 * 7) all.push(lum(od, i));
    all.sort((a, b) => a - b);
    const lit = all[Math.floor(all.length * 0.9)];
    const out = await raw(`docs/scanner-compare/img/${name}-color-${v}.jpg`);
    if (out.info.width !== info.width) throw new Error("size");
    const px: [number, number][] = [];
    let shadowPx = 0;
    for (let i = 0; i < od.length; i += 3 * 3) {
      const l = lum(od, i);
      if (l > lit * 0.6 || l < lit * 0.15) continue;
      shadowPx++;
      const d = out.data;
      px.push([lum(d, i), Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])]);
    }
    px.sort((a, b) => a[0] - b[0]);
    const paper = px.slice(Math.floor(px.length * 0.5));
    const level = px.length ? Math.round(px[Math.floor(px.length * 0.8)][0]) : 0;
    const cast = paper.length ? Math.round(paper.reduce((s, p) => s + p[1], 0) / paper.length) : 0;
    const share = Math.round((shadowPx * 3 * 3 * 100) / od.length);
    row.push(`${v}: paper ${level}, cast ${cast} (shadow ${share}% of page)`);
  }
  console.log(name.padEnd(17), row.join("  |  "));
}
