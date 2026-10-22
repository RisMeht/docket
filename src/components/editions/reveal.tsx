"use client";

import { useEffect } from "react";
import { isEditions } from "@/lib/design";

const TARGETS = "main .glass, main .reward-glass, main .page-heading";

/**
 * Cards rise into place as they first come into view, a few at a time.
 * Uses `opacity` and `translate` only (never `transform`), so it can't fight
 * framer-motion, and lets go of each card once it has landed.
 */
export function EditionsReveal() {
  useEffect(() => {
    if (!isEditions || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const main = document.querySelector("main");
    if (!main) return;
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          io.unobserve(el);
          el.style.setProperty("--ed-delay", `${Math.min(i++ * 55, 330)}ms`);
          el.dataset.edReveal = "in";
          setTimeout(() => {
            delete el.dataset.edReveal;
            el.style.removeProperty("--ed-delay");
          }, 1100);
        }
      },
      { rootMargin: "0px 0px -4% 0px" }
    );
    // Runs from the mutation callback, before the browser paints the new
    // content, so nothing flashes in and then hides.
    const scan = () => {
      main.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        // Nested cards ride along with their parent.
        if (el.parentElement?.closest(".glass, .reward-glass")) return;
        el.dataset.edReveal = "";
        io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);
  return null;
}
