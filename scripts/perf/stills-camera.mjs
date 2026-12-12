/* A fake camera from still photos, one after another (to test batch
 * scanning): each shakes for its first second, then holds still.
 * node scripts/perf/stills-camera.mjs out.y4m secondsEach a.jpg b.jpg ... */
import sharp from "sharp";
import { openSync, writeSync, closeSync } from "node:fs";

const [out, secs, ...files] = process.argv.slice(2);
const W = Number(process.env.W ?? 480), H = Number(process.env.H ?? 640), FPS = Number(process.env.FPS ?? 10);
const fd = openSync(out, "w");
writeSync(fd, `YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`);
for (const f of files) {
  const big = await sharp(f).resize(W + 40, H + 40).raw().toBuffer();
  for (let n = 0; n < Number(secs) * FPS; n++) {
    const dx = n < FPS ? Math.round(20 + 14 * Math.sin(n * 1.7)) : 20, dy = n < FPS ? Math.round(20 + 12 * Math.cos(n * 1.3)) : 20;
    const Y = Buffer.alloc(W * H), U = Buffer.alloc((W / 2) * (H / 2)), V = Buffer.alloc((W / 2) * (H / 2));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = ((y + dy) * (W + 40) + x + dx) * 3, r = big[i], g = big[i + 1], b = big[i + 2];
      Y[y * W + x] = 0.299 * r + 0.587 * g + 0.114 * b;
      if (!(x & 1) && !(y & 1)) { const j = (y / 2) * (W / 2) + x / 2; U[j] = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b; V[j] = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b; }
    }
    writeSync(fd, "FRAME\n"); writeSync(fd, Y); writeSync(fd, U); writeSync(fd, V);
  }
}
closeSync(fd);
console.log("wrote", out);
