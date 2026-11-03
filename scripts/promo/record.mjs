// Records the real app in motion for the film: Chrome's own frames (CDP
// screencast) at 2x (FILM_SCALE), at real speed, about 30 to 60 fps.
// Chrome paints on the GPU: in software, headless Chrome shows half-painted
// tiles as white blocks, which no real browser does. Each clip opens its
// dialog or palette once before recording, so the
// code it needs is already loaded and the take doesn't stall. (FILM_SPEED
// below 1 slows the page's clock for more frames, but a stretched clock
// makes Docket's dialogs flicker, so it's off.) The pointer and scrolling
// are animated inside the page.
//
//   NEXT_DIST_DIR=.next-build npx next start -p 3100   (or FILM_BASE=http://localhost:3000)
//   node scripts/promo/record.mjs [clip names…]        (all of them by default)
//
// Writes shots/clips/<name>/ and shots/clips.js (ignored by git). Signs in
// with the synthetic QA account in .env.local. Checking work off changes
// that account, so run scripts/landing-shots/film-seed.ts afterwards.
import fs from "node:fs";
import path from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const BASE = process.env.FILM_BASE ?? "http://localhost:3100";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error("Recording only runs against a local server");
const env = Object.fromEntries(fs.readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter((l) => /^QA_TEST_/.test(l)).map((l) => l.split("=")));
const ROOT = new URL("./shots/clips/", import.meta.url).pathname;
const INDEX = new URL("./shots/clips.js", import.meta.url).pathname;
const K = Number(process.env.FILM_SPEED ?? 1); // app seconds per real second while recording
// 2x keeps real-time capture near 30 fps; 3x is sharper but stutters.
const SCALE = Number(process.env.FILM_SCALE ?? 2);

const HIDE = `nextjs-portal, [data-nextjs-toast], [data-tour-ui], .agent-launcher { display: none !important; }
#film-pointer { position: fixed; left: -3px; top: -2px; z-index: 2147483647; pointer-events: none; width: 22px; height: 22px; filter: drop-shadow(0 1px 1.5px rgba(0,0,0,.35)); }
#film-pointer svg { display: block; transform-origin: 3px 2px; transition: scale 110ms ease-out; }
#film-pointer.down svg { scale: .88; }`;

// Lets the recorder slow the page's sense of time without a jump.
function slowClock() {
  const real = performance.now.bind(performance);
  let base = real(), from = base, k = 1;
  const now = () => base + (real() - from) * k;
  window.__filmSpeed = (next) => { base = now(); from = real(); k = next; };
  performance.now = now;
  // Timers and Date slow down with everything else, so nothing in the app
  // runs ahead of its own animations.
  const realDate = Date.now.bind(Date), dateBase = realDate() - real();
  Date.now = () => dateBase + now();
  for (const name of ["setTimeout", "setInterval"]) {
    const orig = window[name].bind(window);
    window[name] = (fn, ms = 0, ...rest) => orig(fn, ms / k, ...rest);
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf(() => cb(now()));
  // Eased moves on the slowed clock, for the pointer and for scrolling.
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  window.__filmTween = (seconds, step, curve = ease) => new Promise((done) => {
    const t0 = now();
    const tick = () => { const k = Math.min(1, (now() - t0) / (seconds * 1000)); step(curve(k)); if (k < 1) requestAnimationFrame(tick); else done(); };
    requestAnimationFrame(tick);
  });
}

function pointer() {
  if (document.getElementById("film-pointer") || !document.body) return;
  const el = document.createElement("div");
  el.id = "film-pointer";
  el.innerHTML = `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2l14.5 9.2-6.4 1.2 3.7 6.9-2.6 1.4-3.7-6.9L3.9 18.5z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  document.body.appendChild(el);
  addEventListener("mousemove", (e) => { el.style.translate = `${e.clientX}px ${e.clientY}px`; }, { capture: true, passive: true });
  addEventListener("mousedown", () => el.classList.add("down"), true);
  addEventListener("mouseup", () => el.classList.remove("down"), true);
}

// Headless Chrome paints in software unless told to use the GPU, and slow
// software painting at 3x shows unpainted tiles as white blocks (a browser on
// the GPU never does). So: the GPU (Metal), and every tile painted before a
// frame is shown.
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  args: ["--hide-scrollbars", `--force-device-scale-factor=${SCALE}`, "--use-angle=metal", "--enable-gpu", "--enable-gpu-rasterization", "--ignore-gpu-blocklist", "--run-all-compositor-stages-before-draw", "--disable-checker-imaging"],
});

async function open(route, { phone = false, scene = "forest", warm } = {}) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: SCALE });
  await ctx.addInitScript((scene) => {
    for (const k of ["docket-tour-seen", "docket-missing-tip-seen", "docket-install-dismissed", "docket-push-prompt-dismissed", "docket-v1-seen", "docket-rewards-tour-seen"]) localStorage.setItem(k, "1");
    localStorage.setItem("docket-scene", scene);
    localStorage.setItem("docket-theme", "light");
  }, scene);
  await ctx.addInitScript(slowClock);
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  await page.goto(BASE + "/login");
  await page.getByLabel("Email").fill(env.QA_TEST_EMAIL);
  await page.getByLabel("Password").fill(env.QA_TEST_PASSWORD);
  await page.getByRole("button", { name: /^log in$/i }).click();
  await page.waitForURL(/\/(today|onboarding)/, { timeout: 120000 });
  await page.goto(BASE + route);
  await page.waitForTimeout(9000);
  if (warm) {
    await warm(page);
    await page.goto(BASE + route);
    await page.waitForTimeout(6000);
  }
  await page.addStyleTag({ content: HIDE });
  if (!phone) await page.evaluate(pointer);
  return { ctx, page, phone };
}

/** Records `act` (which works in app seconds) into shots/clips/<name>/. */
async function record(name, { ctx, page, phone }, act) {
  // Into a scratch folder first, so a failed take keeps the last good one.
  const dir = path.join(ROOT, `.${name}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Animation.enable");
  let cursor = { x: 1180, y: 760 };
  if (!phone) await page.mouse.move(cursor.x, cursor.y);
  await page.evaluate((k) => window.__filmSpeed(k), K);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: K });
  // Chrome's own frames as it draws them (complete now that it paints on the
  // GPU), timed in app seconds. Back-to-back screenshots fight the slowed
  // clock and catch half-built frames, so they aren't used.
  const frames = [];
  let start = null;
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    start ??= metadata.timestamp;
    const file = `${String(frames.length).padStart(5, "0")}.jpg`;
    frames.push({ file, t: +((metadata.timestamp - start) * K).toFixed(4) });
    fs.writeFileSync(path.join(dir, file), Buffer.from(data, "base64"));
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: phone ? 1170 : 1440 * SCALE, maxHeight: phone ? 2532 : 900 * SCALE, everyNthFrame: 1 });

  // Helpers in app seconds.
  const wait = (s) => page.waitForTimeout((s * 1000) / K);
  const glide = async (x, y, s = 0.6) => {
    const from = { ...cursor };
    await page.evaluate(([a, b, s]) => window.__filmTween(s, (k) => { document.getElementById("film-pointer").style.translate = `${a.x + (b.x - a.x) * k}px ${a.y + (b.y - a.y) * k}px`; }), [from, { x, y }, s]);
    await page.mouse.move(x, y);
    cursor = { x, y };
  };
  const at = async (locator) => { const b = await locator.boundingBox(); if (!b) throw new Error(`${name}: target not visible`); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const click = async (locator, s = 0.6) => {
    const c = await at(locator);
    await glide(c.x, c.y, s);
    await wait(0.08);
    await page.mouse.down(); await wait(0.06); await page.mouse.up();
  };
  const type = async (text) => { for (const ch of text) { await page.keyboard.type(ch); await wait(0.035); } };
  // Smooth scroll of whatever scrolls the page, eased like a flick.
  const scroll = (dy, s = 1.2) => page.evaluate(([dy, s]) => {
    const el = [...document.querySelectorAll("*")].find((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) ?? document.scrollingElement;
    const from = el.scrollTop;
    return window.__filmTween(s, (k) => { el.scrollTop = from + dy * k; }, (t) => 1 - Math.pow(1 - t, 3));
  }, [dy, s]);

  await act({ page, wait, glide, click, type, scroll });
  await cdp.send("Page.stopScreencast");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await page.evaluate(() => window.__filmSpeed(1));
  await new Promise((r) => setTimeout(r, 1500));
  fs.rmSync(path.join(ROOT, name), { recursive: true, force: true });
  fs.renameSync(dir, path.join(ROOT, name));
  console.log(`${name}: ${frames.length} frames, ${frames.at(-1)?.t.toFixed(2)} s`);
  return { w: phone ? 1170 : 1440 * SCALE, h: phone ? 2532 : 900 * SCALE, frames };
}

const CLIPS = {
  // Check off a to-do (assignments that need turning in ask first).
  check: [{ route: "/today" }, async ({ page, wait, click }) => {
    const row = page.getByText("Study group for the chemistry quiz").first();
    await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await wait(0.5);
    await click(row.locator("xpath=ancestor::*[.//button[@aria-label='Mark as done']][1]").getByRole("button", { name: "Mark as done" }).first(), 0.7);
    await wait(2.4);
  }],
  // Up next, Turn it in: the real dialog opening.
  turnin: [{ route: "/today", warm: async (page) => { await page.getByRole("button", { name: "Turn it in" }).first().click(); await page.waitForTimeout(2000); } }, async ({ page, wait, click }) => {
    await wait(0.3);
    await click(page.getByRole("button", { name: "Turn it in" }).first(), 0.7);
    await wait(2.4);
  }],
  // Ask Docket a real question and let the answer stream in.
  // (From the search palette: Tab sends the question to the assistant.)
  ask: [{ route: "/today", warm: async (page) => { await page.keyboard.press("Meta+k"); await page.waitForTimeout(800); await page.keyboard.type("What"); await page.keyboard.press("Tab"); await page.waitForTimeout(2500); } }, async ({ page, wait, type }) => {
    await wait(0.3);
    await page.keyboard.press("Meta+k");
    await wait(0.4);
    await type("What should I do first?");
    await wait(0.3);
    await page.keyboard.press("Tab");
    await wait(2.8);
  }],
  // The calendar: next week, then the month.
  calendar: [{ route: "/calendar", warm: async (page) => { await page.getByRole("button", { name: "Next", exact: true }).click(); await page.waitForTimeout(1000); await page.getByText("Month", { exact: true }).first().click(); await page.waitForTimeout(1500); } }, async ({ page, wait, click }) => {
    await wait(0.3);
    await click(page.getByRole("button", { name: "Next", exact: true }), 0.7);
    await wait(0.7);
    await click(page.getByText("Month", { exact: true }).first(), 0.5);
    await wait(1.4);
  }],
  // A teacher's message opening.
  inbox: [{ route: "/inbox", warm: async (page) => { await page.getByText("Mr. Okafor").first().click(); await page.waitForTimeout(1500); } }, async ({ page, wait, click }) => {
    await wait(0.3);
    await click(page.getByText("Lab partner for Thursday").first(), 0.7);
    await wait(2.4);
  }],
  grades: [{ route: "/grades" }, async ({ page, wait, click }) => {
    await wait(0.3);
    await click(page.getByRole("button", { name: "Try a what-if" }).first(), 0.8);
    await wait(1.6);
  }],
  // The iPhone app, scrolled like a thumb would.
  phone: [{ route: "/today", phone: true }, async ({ wait, scroll }) => {
    await wait(0.3);
    await scroll(520, 1.3);
    await wait(0.5);
    await scroll(-520, 1.1);
    await wait(0.4);
  }],
};

const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
// Re-read before each write, so takes running side by side don't clobber each other.
const readIndex = () => (fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, "utf8").replace(/^window\.CLIPS = |;\s*$/g, "")) : {});
for (const name of want) {
  const [opts, act] = CLIPS[name];
  const session = await open(opts.route, opts);
  try {
    const clip = await record(name, session, act);
    fs.writeFileSync(INDEX, `window.CLIPS = ${JSON.stringify({ ...readIndex(), [name]: clip })};\n`);
  } catch (e) {
    console.error(`${name} failed:`, e.message);
  }
  await session.ctx.close();
}
await browser.close();
