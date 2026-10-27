"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { useLandingMotion } from "@/components/landing/landing-motion";

const CHAPTERS = ["Your next step", "Your whole week", "Your teachers, closer", "Hand it in here"];

/** A real, silent MP4 made from Docket's own sample-workspace captures.
 * Load only on screen, pause offscreen/backgrounded, retain a useful poster
 * when autoplay, data saving or reduced motion prevents playback. */
export function HeroProductVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const inView = useInView(ref, { amount: .15 });
  const { enabled } = useLandingMotion();
  const [chapter, setChapter] = useState(0);
  const lastChapter = useRef(0);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const dataPreference = window.matchMedia("(prefers-reduced-data: reduce)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const sync = () => {
      if (!enabled || !inView || document.hidden || dataPreference.matches || connection?.saveData) { video.pause(); return; }
      if (!video.getAttribute("src")) video.src = "/landing/docket-tour.mp4";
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
    <video ref={ref} width={1280} height={820} muted playsInline loop preload="none" poster="/landing/today.jpg" disablePictureInPicture aria-label="Automatic Docket product tour: Today, Calendar, Inbox and assignment submission. Sample workspace."
      onTimeUpdate={() => {
        const next = Math.min(3, Math.floor((ref.current?.currentTime ?? 0) / 6));
        if (next !== lastChapter.current) { lastChapter.current = next; setChapter(next); }
      }}
      className="block aspect-[1280/820] h-auto w-full bg-[#f5f6f8] object-cover" />
    <figcaption className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 text-left sm:px-6 sm:py-4">
      <span className="grid text-[13px] font-semibold text-[#30343a] sm:text-[14px]" aria-hidden="true">{CHAPTERS.map((title, index) => <span key={title} className="col-start-1 row-start-1 transition-opacity duration-500" style={{ opacity: chapter === index ? 1 : 0 }}>{title}</span>)}</span>
      <span className="flex items-center gap-3"><span className="text-[11px] text-[#30343a]/55 sm:text-[12px]">Sample workspace</span><span className="flex gap-1.5" aria-hidden="true">{CHAPTERS.map((title, index) => <span key={title} className="h-1 w-3 rounded-full transition-colors duration-500 sm:w-5" style={{ background: chapter === index ? "#4c7eff" : "#e5e7eb" }} />)}</span></span>
    </figcaption>
  </figure>;
}
