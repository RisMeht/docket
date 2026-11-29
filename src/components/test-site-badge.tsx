"use client";

import { useEffect, useState } from "react";
import { FlaskConical } from "@/components/icons";

/** A small amber tag on the test site (test.docketplanner.me / previews) so
 * it's never mistaken for the live one. Hidden on docketplanner.me. */
export function TestSiteBadge() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const h = window.location.hostname;
    const t = setTimeout(() => setShow(h === "test.docketplanner.me" || h.endsWith(".vercel.app")), 0);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div
      className="pointer-events-none fixed left-1/2 top-[calc(var(--sat)+8px)] z-[60] flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-warning/40 bg-warning-soft px-3 py-1 text-[12px] font-semibold text-warning shadow-sm backdrop-blur-md"
      style={{ animation: "hero-fade-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) both" }}
    >
      <FlaskConical className="size-3.5" /> Test site
    </div>
  );
}
