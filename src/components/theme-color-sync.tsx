"use client";

import { useEffect } from "react";

/**
 * Keeps <meta name="theme-color"> in step with the current theme, so the
 * installed app's title bar (Chrome/Edge) and the iOS/Android status area
 * match Docket instead of a fixed black or white.
 */
export function ThemeColorSync() {
  useEffect(() => {
    const root = document.documentElement;
    let raf = 0;
    const apply = () => {
      const bg = getComputedStyle(root).getPropertyValue("--background").trim() || getComputedStyle(document.body).backgroundColor;
      if (!bg) return;
      // Only change what the tags say. These tags belong to Next, which
      // updates them on every navigation: removing one made it crash on
      // the next page switch and reload the whole app.
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
        if (m.content !== bg) m.content = bg;
      });
    };
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    };
    apply();
    const mo = new MutationObserver(schedule);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-scene", "class", "style"] });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
