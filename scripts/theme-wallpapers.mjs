/**
 * Paints every Docket wallpaper (scripts/themes/looks.mjs) into
 * public/themes/: <id>-<mode>.webp (the app background, 2560x1600) and
 * <id>-<mode>-thumb.webp (the Customize tile, 480x300). No server needed:
 *
 *   node scripts/theme-wallpapers.mjs            (all)
 *   ONLY=bloom,tide node scripts/theme-wallpapers.mjs
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { LOOKS } from "./themes/looks.mjs";

const pwMod = await import(process.env.PLAYWRIGHT_CORE || "playwright-core").catch(() => import("playwright"));
const pw = pwMod.chromium ? pwMod : pwMod.default;
const out = path.resolve(process.env.OUT || "public/themes");
fs.mkdirSync(out, { recursive: true });
const renderer = fs.readFileSync(path.resolve("scripts/themes/wallpaper-renderer.js"), "utf8") + "\n" + fs.readFileSync(path.resolve("scripts/themes/christmas-eve.js"), "utf8");
const only = process.env.ONLY?.split(",");
const W = 2560, H = 1600;

const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();
await page.setContent(`<canvas id="c" width="${W}" height="${H}"></canvas><script>${renderer}</script>`);
for (const [id, modes] of Object.entries(LOOKS)) {
  if (!modes.light) continue;
  if (only && !only.includes(id)) continue;
  for (const mode of ["light", "dark"]) {
    // A look is either settings for the shared renderer or, for an
    // illustrated scene, the name of its own painter (which returns the
    // points the app's live layer animates).
    const { dataUrl, points } = await page.evaluate((look) => {
      const c = document.getElementById("c");
      const points = look.painter ? window[look.painter](c, look.mode) : null;
      if (!look.painter) window.renderWallpaper(c, look);
      return { dataUrl: c.toDataURL("image/png"), points };
    }, modes[mode]);
    if (points) {
      const file = path.resolve(`src/components/scenes/${modes.pointsFile}`);
      const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
      all[mode] = points;
      fs.writeFileSync(file, JSON.stringify(all) + "\n");
    }
    const png = Buffer.from(dataUrl.split(",")[1], "base64");
    const full = path.join(out, `${id}-${mode}.webp`);
    await sharp(png).webp({ quality: 90, smartSubsample: true }).toFile(full);
    await sharp(png).resize(480, 300).webp({ quality: 80 }).toFile(path.join(out, `${id}-${mode}-thumb.webp`));
    console.log(full, Math.round(fs.statSync(full).size / 1024) + "KB");
  }
}
await browser.close();
