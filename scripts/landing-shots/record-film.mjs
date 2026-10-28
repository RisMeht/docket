// Records the landing-page film from the real, optimized Docket app.
// Chrome's own compositor frames (CDP screencast) at the device's 2x pixels:
// nothing is redrawn, blended or upscaled. A small in-page pointer follows
// the scripted mouse so viewers can see what is being clicked.
//
//   NEXT_DIST_DIR=.next-build npx next start -p 3100
//   node scripts/landing-shots/record-film.mjs <out-folder>
//
// Signs in with QA_TEST_EMAIL / QA_TEST_PASSWORD from .env.local (a local
// synthetic account; see film-seed.ts). Never point this at a real account.
import fs from "node:fs";
import path from "node:path";

// PLAYWRIGHT_CORE may point at an install outside the project.
const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const OUT = process.argv[2];
const BASE = process.env.FILM_BASE ?? "http://localhost:3100";
if (!OUT) throw new Error("Usage: record-film.mjs <out-folder>");
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("Film recording only runs against a local server");
const env = Object.fromEntries(fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter(l => /^QA_TEST_/.test(l)).map(l => l.split("=")));
fs.mkdirSync(OUT, { recursive: true });

const W = 1440, H = 900;
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: false, args: [`--window-size=${W},${H + 120}`, "--hide-scrollbars", "--force-device-scale-factor=2"] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => {
  for (const k of ["docket-tour-seen", "docket-missing-tip-seen", "docket-install-dismissed", "docket-push-prompt-dismissed", "docket-v1-seen", "docket-rewards-tour-seen"]) localStorage.setItem(k, "1");
});
const page = await ctx.newPage();

// Sign in through the normal form.
await page.goto(BASE + "/login");
await page.getByLabel("Email").fill(env.QA_TEST_EMAIL);
await page.getByLabel("Password").fill(env.QA_TEST_PASSWORD);
await page.getByRole("button", { name: /log in|sign in/i }).click();
await page.waitForURL(/\/(today|onboarding)/, { timeout: 20000 });

const SCENE = process.env.FILM_SCENE ?? "classic";
await page.evaluate(scene => { localStorage.setItem("docket-scene", scene); localStorage.setItem("docket-theme", "light"); }, SCENE);
await page.goto(BASE + "/today");
await page.waitForTimeout(6000);

const HIDE = `[data-nextjs-toast], nextjs-portal, [data-tour-ui] { display:none !important }
#film-pointer { position:fixed; left:-3px; top:-2px; z-index:2147483647; pointer-events:none; width:22px; height:22px; filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.35)) }
#film-pointer svg { display:block; transform-origin:3px 2px; transition:scale 110ms ease-out }
#film-pointer.down svg { scale:.88 }`;
const pointer = async () => {
  await page.addStyleTag({ content: HIDE });
  await page.evaluate(() => {
    if (document.getElementById("film-pointer")) return;
    const el = document.createElement("div");
    el.id = "film-pointer";
    el.innerHTML = `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2l14.5 9.2-6.4 1.2 3.7 6.9-2.6 1.4-3.7-6.9L3.9 18.5z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    document.body.appendChild(el);
    addEventListener("mousemove", e => { el.style.translate = `${e.clientX}px ${e.clientY}px`; }, { capture: true, passive: true });
    addEventListener("mousedown", () => el.classList.add("down"), true);
    addEventListener("mouseup", () => el.classList.remove("down"), true);
  });
};
await pointer();
page.on("load", () => void pointer());

// Pointer glides with an ease-in-out, like a person aiming.
let cursor = { x: 1180, y: 760 };
await page.mouse.move(cursor.x, cursor.y);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
async function glide(x, y, ms = 700) {
  const from = { ...cursor }, steps = Math.max(8, Math.round(ms / 16));
  for (let i = 1; i <= steps; i++) {
    const t = ease(i / steps);
    await page.mouse.move(from.x + (x - from.x) * t, from.y + (y - from.y) * t);
    await page.waitForTimeout(ms / steps);
  }
  cursor = { x, y };
}
async function center(locator) { const b = await locator.boundingBox(); if (!b) throw new Error("Target not visible"); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }
async function clickOn(locator, ms) { const c = await center(locator); await glide(c.x, c.y, ms); await page.waitForTimeout(140); await page.mouse.down(); await page.waitForTimeout(90); await page.mouse.up(); }

// Screencast: keep every frame the compositor sends, with its timestamp.
const cdp = await ctx.newCDPSession(page);
const frames = [];
let n = 0;
cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
  const file = `f${String(n++).padStart(5, "0")}.jpg`;
  fs.writeFileSync(path.join(OUT, file), Buffer.from(data, "base64"));
  frames.push({ file, time: metadata.timestamp });
  await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
const start = async () => cdp.send("Page.startScreencast", { format: "jpeg", quality: 94, maxWidth: W * 2, maxHeight: H * 2, everyNthFrame: 1 });

if (process.env.FILM_PROBE) {
  await start();
  await glide(300, 200, 1200); await glide(1100, 600, 1200);
  await cdp.send("Page.stopScreencast");
  const span = frames.at(-1).time - frames[0].time;
  console.log(JSON.stringify({ frames: frames.length, seconds: +span.toFixed(2), fps: +(frames.length / span).toFixed(1) }));
  await browser.close();
  process.exit(0);
}

// The story, about 25 seconds, one small purposeful action at a time:
// star an assignment (it joins Starred), open it, close it, search for the
// calendar, look at the week, search for the background, pick a new scene,
// and land back on Today. Every action is real; the star is undone at the end.
const home = { x: 1180, y: 760 };
const pause = ms => page.waitForTimeout(ms);
async function type(text) { for (const ch of text) { await page.keyboard.type(ch); await pause(55 + Math.random() * 45); } }
async function palette(query) {
  await pause(200);
  await page.keyboard.press("Meta+k");
  await pause(500);
  await type(query);
  await pause(650);
  await page.keyboard.press("Enter");
}
await start();
const t0 = Date.now();
const mark = [];
const note = label => mark.push({ label, at: (Date.now() - t0) / 1000 });
note("today");
await pause(800);
const row = page.getByText("Cell Respiration Lab").first();
await glide(...Object.values(await center(row)), 560);
await pause(240);
const star = row.locator("xpath=ancestor::*[.//button[@aria-label='Star' or @aria-label='Unstar']][1]").getByRole("button", { name: /^(Star|Unstar)$/ }).first();
await clickOn(star, 420);
note("starred");
await pause(1300);
await clickOn(page.getByText("Gatsby Chapter 9 Response").first(), 620);
note("open");
await pause(2300);
await page.keyboard.press("Escape");
note("closed");
await pause(900);
await glide(home.x, home.y - 120, 500);
await palette("calendar");
note("calendar");
await pause(2600);
await palette("background");
note("customize");
await pause(1300);
const tile = page.locator('[data-scene="forest"]').first();
await tile.scrollIntoViewIfNeeded().catch(() => {});
await clickOn(tile, 640);
note("scene");
await pause(1500);
await page.keyboard.press("Escape");
await pause(500);
await palette("today");
note("back to today");
await pause(1600);
await glide(...Object.values(await center(row)), 600);
await pause(220);
await clickOn(star, 380);
note("unstarred");
await pause(1000);
await glide(home.x, home.y, 620);
await pause(900);
await cdp.send("Page.stopScreencast");

const t = frames[0].time;
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ frames: frames.map(f => ({ file: f.file, time: +(f.time - t).toFixed(4) })), marks: mark }, null, 1));
console.log(`Recorded ${frames.length} frames over ${(frames.at(-1).time - t).toFixed(1)}s`);
await browser.close();
