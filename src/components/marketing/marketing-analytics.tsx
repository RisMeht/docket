"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { analyticsEnabled, ensureVa, rememberUtm, track, type MarketingEvent } from "@/lib/marketing-analytics";

/*
 * Mounted only on public pages (landing, guides, resources, creators, sign
 * up, onboarding), so the signed-in app is never page-tracked. Pageviews are
 * sent by hand with UTM tags only: every other query string is dropped.
 * Buttons opt in with data-track="event" and data-track-placement="hero".
 */
export function MarketingAnalytics({ view }: { view?: string }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!analyticsEnabled()) return;
    ensureVa();
    if (!document.querySelector("script[data-docket-va]")) {
      const s = document.createElement("script");
      s.src = "/_vercel/insights/script.js";
      s.defer = true;
      s.dataset.disableAutoTrack = "1";
      s.dataset.docketVa = "1";
      document.head.appendChild(s);
    }
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-track]");
      if (el) track(el.dataset.track as MarketingEvent, { placement: el.dataset.trackPlacement, page: pathname });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [pathname]);

  useEffect(() => {
    if (!analyticsEnabled()) return;
    rememberUtm(location.search);
    const utm = new URLSearchParams([...new URLSearchParams(location.search)].filter(([k]) => k.startsWith("utm_")));
    const qs = utm.toString();
    ensureVa()("pageview", { route: pathname, path: qs ? `${pathname}?${qs}` : pathname });
    if (view) track(view as MarketingEvent, { page: pathname });
  }, [pathname, view]);

  return null;
}
