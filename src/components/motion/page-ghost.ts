/*
 * A crossfade between pages that keeps liquid glass intact.
 *
 * The App Router swaps a page in one commit, so the old page used to vanish
 * in a single frame. View Transitions can't help: they render the page as an
 * image, where glass has nothing behind it to blur. Instead, when a
 * navigation starts, the current page is copied into an overlay exactly on
 * top of itself (so nothing changes on screen). When the new page commits
 * underneath, the copy's blocks fade out one by one, each on its own (an
 * element's own opacity keeps its blur; fading a wrapper would not).
 */

const GLASS = ".glass, .glass-control, .glass-tint, .glass-field, .reward-glass, .reward-chip, .ai-glow";

let ghost: { el: HTMLElement; timer: number; page: HTMLElement } | null = null;

function blocks(root: Element, out: HTMLElement[], depth = 0) {
  for (const child of Array.from(root.children)) {
    if (!(child instanceof HTMLElement) || out.length > 40) continue;
    if (depth >= 7 || child.matches(GLASS) || !child.querySelector(GLASS)) out.push(child);
    else blocks(child, out, depth + 1);
  }
}

/** Copy the page into an overlay at the same spot. Invisible until released. */
export function holdPage(page: HTMLElement) {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  dropGhost();
  const scroller = page.closest("main");
  if (!scroller) return;
  const box = scroller.getBoundingClientRect();
  const frame = document.createElement("div");
  frame.className = "page-ghost";
  frame.setAttribute("aria-hidden", "true");
  frame.inert = true;
  Object.assign(frame.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  const copy = page.cloneNode(true) as HTMLElement;
  // Same width as the real page, shifted by how far it was scrolled.
  Object.assign(copy.style, { width: `${page.getBoundingClientRect().width}px`, transform: `translateY(${-scroller.scrollTop}px)`, marginLeft: `${page.getBoundingClientRect().left - box.left}px` });
  copy.querySelectorAll("video, canvas, iframe").forEach((n) => n.remove());
  frame.appendChild(copy);
  document.body.appendChild(frame);
  // The copy stands in for the page: two layers of frosted glass looked
  // whiter than one (a flash the moment the copy appeared).
  page.style.visibility = "hidden";
  // A navigation that never lands (same page, an error) cleans up after itself.
  ghost = { el: frame, timer: window.setTimeout(dropGhost, 6000), page };
}

/** The new page is in: fade the copy away, block by block. Returns true
 * when a copy was on screen, so the new page can start from clear. */
export function releasePage(): boolean {
  if (!ghost) return false;
  const { el, page } = ghost;
  clearTimeout(ghost.timer);
  ghost = null;
  page.style.visibility = "";
  const parts: HTMLElement[] = [];
  blocks(el.firstElementChild ?? el, parts);
  const anims = parts.map((p) =>
    p.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-3px)" }], { duration: 110, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }),
  );
  Promise.all(anims.map((a) => a.finished.catch(() => {}))).then(() => el.remove());
  // Never leave it on screen if an animation is interrupted.
  setTimeout(() => el.remove(), 400);
  return true;
}

export function dropGhost() {
  if (!ghost) return;
  clearTimeout(ghost.timer);
  ghost.el.remove();
  ghost.page.style.visibility = "";
  ghost = null;
}
