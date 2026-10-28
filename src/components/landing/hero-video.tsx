"use client";

import { useEffect, useRef } from "react";
import { useInView } from "framer-motion";
import { useLandingMotion } from "@/components/landing/landing-motion";



/** A silent recording captured from the real app with synthetic sample data.
 * Load only on screen, pause offscreen/backgrounded, retain a useful poster
 * when autoplay, data saving or reduced motion prevents playback. */
export function HeroProductVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const inView = useInView(ref, { amount: .15 });
  const { enabled } = useLandingMotion();
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const dataPreference = window.matchMedia("(prefers-reduced-data: reduce)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const sync = () => {
      if (!enabled || !inView || document.hidden || dataPreference.matches || connection?.saveData) { video.pause(); return; }
      if (!video.getAttribute("src")) {
        // Keep Retina source pixels on desktop without sending the larger
        // movie to a phone. Both versions show the same recorded workflow.
        video.src = window.matchMedia("(max-width: 767px)").matches
          ? "/landing/docket-film-compact.mp4"
          : "/landing/docket-film.mp4";
      }
      void video.play().catch(() => { /* The poster stays useful if autoplay is blocked. */ });
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    dataPreference.addEventListener("change", sync);
    connection?.addEventListener("change", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      dataPreference.removeEventListener("change", sync);
      connection?.removeEventListener("change", sync);
      video.pause();
    };
  }, [enabled, inView]);
  return <figure>
    <video ref={ref} width={2880} height={1800} muted playsInline loop preload="none" poster="/landing/docket-film-poster.jpg" disablePictureInPicture aria-label="A recording of the real Docket app with sample data: star an assignment so it joins Starred, open an assignment, search for the calendar and see the week, then search for the background and switch Docket to a forest scene."
      className="block aspect-[16/10] h-auto w-full bg-[#dfe9e6] object-cover" />
    <figcaption className="sr-only">Recorded in the real Docket app with sample data. No assignment was submitted.</figcaption>
  </figure>;
}
