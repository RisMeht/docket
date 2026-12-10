/* Page changes with the View Transitions API, like iOS: tabs crossfade with
   a small slide toward the tab you picked, drill-ins (a class, a page from
   More) push in from the right, and going up a level pops back. Browsers
   without it, and reduced motion, just switch.

   The old page is captured first, then the route changes; the new page is
   live inside the transition once Next commits it (navCommitted, called by
   PageTransition) or after a short wait, so a slow route never freezes the
   screen for long. Only the page (main) and nothing else moves: the tab
   bar and top bar stay put. */

export type NavKind = "tab" | "push" | "pop";

export const TAB_ROOTS = ["/today", "/calendar", "/inbox", "/more"];
const MAX_WAIT_MS = 450;
let resolveNav: (() => void) | null = null;

const depth = (p: string) => p.split("/").filter(Boolean).length;

/** How going from one path to another should move. Pure, for tests. */
export function navKind(from: string, to: string): { kind: NavKind; dir: 1 | -1 } {
  const a = TAB_ROOTS.indexOf(from);
  const b = TAB_ROOTS.indexOf(to);
  if (a !== -1 && b !== -1) return { kind: "tab", dir: b >= a ? 1 : -1 };
  if (to.startsWith(from + "/") || depth(to) > depth(from)) return { kind: "push", dir: 1 };
  if (from.startsWith(to + "/") || depth(to) < depth(from)) return { kind: "pop", dir: -1 };
  return { kind: "tab", dir: 1 };
}

function canAnimate(): boolean {
  return typeof document !== "undefined" && "startViewTransition" in document && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !document.documentElement.hasAttribute("data-dialog-open");
}

/** Runs `go` (which starts the navigation) inside a view transition. */
export function navTransition(from: string, to: string, go: () => void): void {
  if (from === to || !canAnimate()) return go();
  const { kind, dir } = navKind(from, to);
  const root = document.documentElement;
  root.dataset.vt = kind;
  root.style.setProperty("--vt-dir", String(dir));
  resolveNav?.();
  const t = (document as Document & { startViewTransition: (cb: () => Promise<void>) => { finished: Promise<void> } }).startViewTransition(
    () =>
      new Promise<void>((res) => {
        resolveNav = res;
        go();
        setTimeout(res, MAX_WAIT_MS);
      })
  );
  t.finished.catch(() => {}).finally(() => {
    if (root.dataset.vt === kind) delete root.dataset.vt;
  });
}

/** The new route has committed: let the transition show it. */
export function navCommitted(): void {
  resolveNav?.();
  resolveNav = null;
}
