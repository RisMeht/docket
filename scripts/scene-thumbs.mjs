/**
 * Photographs every scene (light and dark) into public/scenes/:
 * <id>-<mode>-bg.webp (the app background, 2880x1800, small live details
 * left out), <id>-<mode>.webp (studio tile, 640x400) and
 * <id>-<mode>-tall.webp (studio preview, 480x900). Re-run after changing
 * any scene's art (ONLY=-bg,tile,-tall to limit):
 *
 *   npm run dev   (then, in another terminal)
 *   node scripts/scene-thumbs.mjs
 *
 * Needs Playwright (PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs if
 * it isn't installed) and a signed-in DOCKET_COOKIE ("docket_session=...").
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const pw = await import(process.env.PLAYWRIGHT_CORE || "playwright-core").catch(() => import("playwright"));
const src = fs.readFileSync(path.resolve("src/components/theme-provider.tsx"), "utf8");
const ids = [...src.matchAll(/\{ id: "(\w+)", label: "[^"]+", group:/g)].map((m) => m[1]).filter((id) => id !== "classic");
const out = path.resolve("public/scenes");
fs.mkdirSync(out, { recursive: true });

const browser = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const shots = [
  // The app background: full size at 2x, live details left out (bake).
  { suffix: "-bg", w: 1440, h: 900, outW: 2880, outH: 1800, scale: 2, bake: true, quality: 82 },
  // Theme studio tile and preview.
  { suffix: "", w: 1440, h: 900, outW: 640, outH: 400 },
  { suffix: "-tall", w: 480, h: 900, outW: 480, outH: 900 },
];
const only = process.env.ONLY?.split(",");
for (const shot of shots) {
  if (only && !only.includes(shot.suffix || "tile")) continue;
  const ctx = await browser.newContext({ viewport: { width: shot.w, height: shot.h }, deviceScaleFactor: shot.scale ?? 1 });
  if (process.env.DOCKET_COOKIE) {
    const [name, ...v] = process.env.DOCKET_COOKIE.split("=");
    await ctx.addCookies([{ name, value: v.join("="), url: BASE }]);
  }
  await ctx.addInitScript(() => {
    localStorage.setItem("docket-theme", "light");
    localStorage.setItem("docket-scene", "classic");
  });
  const page = await ctx.newPage();
  for (const id of ids) {
    for (const mode of ["light", "dark"]) {
      await page.goto(`${BASE}/scene-shot?scene=${id}&mode=${mode}${shot.bake ? "&bake=1" : ""}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      await page.waitForTimeout(300);
      const png = await page.screenshot();
      const file = path.join(out, `${id}-${mode}${shot.suffix}.webp`);
      await sharp(png).resize(shot.outW, shot.outH, { fit: "cover" }).webp({ quality: shot.quality ?? 78 }).toFile(file);
      console.log(file, Math.round(fs.statSync(file).size / 1024) + "KB");
    }
  }
  await ctx.close();
}
await browser.close();
