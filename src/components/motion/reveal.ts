import { CALM_EASE_CSS, MOTION } from "@/lib/motion";

/*
 * Page and tab entrances that keep liquid glass intact.
 *
 * Fading a wrapper (opacity, filter, mask…) turns it into a "backdrop
 * root": every glass card inside loses its frosted blur until the fade
 * ends, then pops back — the flash at the end of every page switch. So
 * instead of fading the page, this finds its visible blocks (each glass
 * card, or any chunk with no glass inside) and lets each one rise in on
 * its own, top to bottom. An element's own opacity doesn't break its own
 * backdrop blur, so the glass stays glass the whole way through.
 */

// Blocks that have already made their entrance — never animated twice.
const seen = new WeakSet<Element>();

// Nothing makes an entrance by itself before the student has touched the
// page: the first paint is the finished page (with the app's one opening
// fade), and anything settling in during hydration read as a flicker.
// After the first tap, key, wheel or touch, switches get their entrance.
let touched = false;
if (typeof window !== "undefined") {
  const on = () => { touched = true; };
  for (const type of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(type, on, { capture: true, once: true, passive: true });
}

const GLASS = ".glass, .glass-control, .glass-tint, .glass-field, .reward-glass, .reward-chip, .ai-glow, .segment-pill, .tab-indicator";

export function revealBlocks(
  root: HTMLElement,
  {
    distance = 4,
    stagger = 0,
    maxSteps = 0,
    duration = MOTION.page,
    fromOpacity = 0.96,
    fromScale = 1,
    delay = 0,
    steadyGlass = false,
  }: {
    distance?: number; stagger?: number; maxSteps?: number; duration?: number; fromOpacity?: number; fromScale?: number; delay?: number;
    /** Glass never fades at all: it is on screen, fully frosted, from the
     * first frame. Only what sits inside it (the words) settles in. */
    steadyGlass?: boolean;
  } = {}
) {
  if (typeof window === "undefined" || !touched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const lite = document.documentElement.dataset.perf === "lite";
  const vh = window.innerHeight;
  const blocks: { el: HTMLElement; top: number; left: number }[] = [];

  // inGlass: we're inside a glass card, where fading is safe (nested glass
  // is a platter with no blur of its own).
  const walk = (el: Element, depth: number, inGlass = false) => {
    for (const child of Array.from(el.children)) {
      if (!(child instanceof HTMLElement) || blocks.length >= (steadyGlass ? 60 : 14) || seen.has(child)) continue;
      if (child.matches("button, input, textarea, select, [hidden], [aria-hidden=true], .nav-progress")) continue;
      // Components with their own entrance (Motion initial styles) already
      // have an animation owner. Don't overwrite it with a second reveal.
      if (child.style.opacity && Number(child.style.opacity) < 1) { seen.add(child); continue; }
      const r = child.getBoundingClientRect();
      // Off-screen or invisible blocks just appear — nobody sees them land.
      if (r.height === 0 || r.width === 0 || r.top > vh || r.bottom < 0) continue;
      if (steadyGlass && !inGlass) {
        // Outside glass nothing fades: a wrapper that fades turns off the
        // blur of any glass inside it, including cards that mount a moment
        // later (glass "loading in"). Find the glass and settle its words.
        if (child.matches(GLASS)) { seen.add(child); walk(child, depth + 1, true); }
        else if (depth < 9 && child.querySelector(GLASS)) walk(child, depth + 1);
        continue;
      }
      if (depth >= 7 || child.matches(GLASS) || !child.querySelector(GLASS)) {
        blocks.push({ el: child, top: r.top, left: r.left });
      } else {
        walk(child, depth + 1, inGlass);
      }
    }
  };
  walk(root, 0);

  // Top to bottom, left to right — a gentle cascade down the page.
  blocks.sort((a, b) => (Math.abs(a.top - b.top) < 8 ? a.left - b.left : a.top - b.top));
  let step = 0;
  let lastTop = -Infinity;
  for (const { el, top } of blocks) {
    // Something already revealing this block (a tab inside the new page).
    if (el.getAnimations().some((a) => a.id === "reveal")) continue;
    seen.add(el);
    if (top - lastTop > 8) {
      step = Math.min(step + (lastTop === -Infinity ? 0 : 1), maxSteps);
      lastTop = top;
    }
    // A blurred glass card that moves must re-blur its backdrop every frame,
    // which on slower GPUs showed as glass "loading in" after a page switch.
    // Glass blocks only fade; non-glass blocks keep the small rise.
    const moves = !el.matches(GLASS);
    const anim = el.animate(
      [
        // Never from fully invisible: the first frame of a new page used to be
        // blank (every block at 0), which read as a flash between pages.
        moves
          ? { opacity: fromOpacity, transform: `${lite ? `translateY(${distance / 2}px)` : `translateY(${distance}px)`}${fromScale !== 1 ? ` scale(${fromScale})` : ""}` }
          : { opacity: fromOpacity },
        moves ? { opacity: 1, transform: "none" } : { opacity: 1 },
      ],
      { duration, delay: delay + step * stagger, easing: CALM_EASE_CSS, fill: "backwards" }
    );
    anim.id = "reveal";
  }
}

/**
 * Reveal now, then keep watching briefly: data that lands a moment later
 * (a list replacing its skeleton, the teacher line on a class page) rises
 * in too, instead of popping into place.
 */
export function revealAndWatch(root: HTMLElement, opts?: Parameters<typeof revealBlocks>[1], watchMs = 1800, initial = true) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  if (initial) revealBlocks(root, opts);
  let raf = 0;
  const mo = new MutationObserver(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => revealBlocks(root, opts));
  });
  mo.observe(root, { childList: true, subtree: true });
  // Stop watching, and drop a reveal already queued for the next frame.
  const t = setTimeout(() => { mo.disconnect(); cancelAnimationFrame(raf); }, watchMs);
  return () => {
    clearTimeout(t);
    cancelAnimationFrame(raf);
    mo.disconnect();
    for (const animation of root.getAnimations({ subtree: true })) {
      if (animation.id === "reveal") animation.cancel();
    }
  };
}
