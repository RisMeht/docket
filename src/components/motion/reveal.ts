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

const GLASS = ".glass, .glass-control, .glass-tint, .glass-field, .ai-glow, .segment-pill, .tab-indicator";

export function revealBlocks(
  root: HTMLElement,
  { distance = 16, stagger = 45, maxSteps = 8, duration = 560 }: { distance?: number; stagger?: number; maxSteps?: number; duration?: number } = {}
) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const lite = document.documentElement.dataset.perf === "lite";
  const vh = window.innerHeight;
  const blocks: { el: HTMLElement; top: number; left: number }[] = [];

  const walk = (el: Element, depth: number) => {
    for (const child of Array.from(el.children)) {
      if (!(child instanceof HTMLElement) || blocks.length >= 40) continue;
      const r = child.getBoundingClientRect();
      // Off-screen or invisible blocks just appear — nobody sees them land.
      if (r.height === 0 || r.width === 0 || r.top > vh || r.bottom < 0) continue;
      if (depth >= 7 || child.matches(GLASS) || !child.querySelector(GLASS)) {
        blocks.push({ el: child, top: r.top, left: r.left });
      } else {
        walk(child, depth + 1);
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
    if (top - lastTop > 8) {
      step = Math.min(step + (lastTop === -Infinity ? 0 : 1), maxSteps);
      lastTop = top;
    }
    const anim = el.animate(
      [
        { opacity: 0, transform: lite ? `translateY(${distance / 2}px)` : `translateY(${distance}px) scale(0.985)` },
        { opacity: 1, transform: "none" },
      ],
      { duration, delay: step * stagger, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }
    );
    anim.id = "reveal";
  }
}
