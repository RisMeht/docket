import { hasLocalLook } from "@/lib/look-client";
import { THEME_COOKIE } from "@/lib/look-storage";

/** Opens the app after signing in on this page. Normally a client-side
 * navigation; when this device has no look yet and the account's light/dark
 * choice differs from what's on screen, a full load, so the theme script
 * applies it before the first paint instead of flipping afterwards. */
export function enterApp(router: { push(path: string): void; refresh(): void }, path: string) {
  const choice = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=(light|dark|auto)(?:;|$)`))?.[1];
  if (choice && !hasLocalLook()) {
    const want = choice === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice;
    const url = new URL(path, location.origin);
    if (url.origin === location.origin && want !== document.documentElement.getAttribute("data-theme")) {
      location.assign(url.pathname + url.search + url.hash);
      return;
    }
  }
  router.push(path);
  router.refresh();
}
