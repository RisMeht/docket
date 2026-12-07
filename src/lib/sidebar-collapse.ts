"use client";

/**
 * Hiding and showing the desktop sidebar in one smooth slide.
 *
 * The state lives on <html data-sidebar="collapsed"> (restored before the
 * first paint by SIDEBAR_INIT_SCRIPT), and CSS does the motion
 * (`.app-sidebar` in globals.css): the sidebar's column narrows while its
 * panel, kept at full width, slides out with it and its labels fade, so
 * nothing in the sidebar reflows.
 *
 * The page beside it would otherwise re-lay-out on every frame as its
 * column grows or shrinks. Instead, for the length of the slide, the
 * page's content is held at the width it will end at
 * (`html[data-sidebar-anim]`, `--main-pin`) and centred in the moving
 * column: it lays out once, and only its position changes per frame.
 *
 * From the keyboard (⌘\) it changes at once, with no slide: an action you
 * fire from a shortcut shouldn't make you wait for it.
 */
export const SIDEBAR_SLIDE_MS = 250;

let settle = 0;
let skipSlide = false;

/** The next change happens at once (it came from a shortcut). */
export function skipNextSidebarSlide() {
  skipSlide = true;
}

export function isSidebarCollapsed() {
  return document.documentElement.getAttribute("data-sidebar") === "collapsed";
}

export function applySidebarCollapsed(collapsed: boolean) {
  const root = document.documentElement;
  const instant = skipSlide;
  skipSlide = false;
  if (isSidebarCollapsed() === collapsed) return;
  if (instant) {
    window.clearTimeout(settle);
    root.removeAttribute("data-sidebar-anim");
    root.style.removeProperty("--main-pin");
    root.setAttribute("data-sidebar-instant", "");
    if (collapsed) root.setAttribute("data-sidebar", "collapsed");
    else root.removeAttribute("data-sidebar");
    // Two frames: the change has been drawn without transitions by then.
    requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-sidebar-instant")));
    return;
  }
  const aside = document.querySelector<HTMLElement>(".app-sidebar");
  const main = document.querySelector<HTMLElement>("main.app-main");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Under the desktop breakpoint the sidebar isn't shown at all.
  const onScreen = !!aside && aside.getClientRects().length > 0;
  if (aside && main && onScreen && !reduce) {
    const full = parseFloat(getComputedStyle(root).getPropertyValue("--sidebar-width")) || 268;
    // The page and sidebar share the row, so the page's final width is
    // what they take together now, less the sidebar's final width. (This
    // also holds when a slide is reversed half way.)
    const end = main.clientWidth + aside.offsetWidth - (collapsed ? 0 : full);
    root.style.setProperty("--main-pin", `${Math.round(end)}px`);
    root.setAttribute("data-sidebar-anim", "");
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      root.removeAttribute("data-sidebar-anim");
      root.style.removeProperty("--main-pin");
    }, SIDEBAR_SLIDE_MS + 40);
  }
  if (collapsed) root.setAttribute("data-sidebar", "collapsed");
  else root.removeAttribute("data-sidebar");
}
