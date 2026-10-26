"use client";

import { applyDisplay, parseDisplay, DISPLAY_KEY } from "@/lib/display-prefs";
import { useEffect } from "react";
import { applyAccent, getAccent, getStill } from "@/lib/appearance-prefs";

/** Re-applies the custom accent / paused background when entering the app
 * (the landing page resets them to Docket's neutral look). */
export function AppearanceSync() {
  useEffect(() => {
    try { applyDisplay(parseDisplay(localStorage.getItem(DISPLAY_KEY))); } catch {}
    const accent = getAccent();
    if (accent) applyAccent(accent);
    document.documentElement.toggleAttribute("data-still", getStill());
  }, []);
  return null;
}
