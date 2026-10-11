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
      const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
      metas.forEach((m, i) => {
        if (i === 0) {
          m.removeAttribute("media");
          m.content = bg;
        } else m.remove();
      });
      if (!metas.length) {
        const m = document.createElement("meta");
        m.name = "theme-color";
        m.content = bg;
        document.head.appendChild(m);
      }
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
