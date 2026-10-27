"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { useLandingMotion } from "@/components/landing/landing-motion";

const CHAPTERS = [{title:"Your next step",time:0},{title:"Your assignment, in detail",time:2.8},{title:"Write or paste your work",time:8.6},{title:"Files, text or a link",time:12.5},{title:"Back to your day",time:16.7},{title:"Your whole week",time:20.5},{title:"All together in Docket",time:25}];

/** A silent recording captured from the real app with synthetic sample data.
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
      if (!video.getAttribute("src")) {
        // Keep Retina source pixels on desktop without sending the larger
        // movie to a phone. Both versions show the same recorded workflow.
        video.src = window.matchMedia("(max-width: 767px)").matches
          ? "/landing/docket-tour-compact.mp4"
          : "/landing/docket-tour.mp4";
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
    <video ref={ref} width={2880} height={1492} muted playsInline loop preload="none" poster="/landing/docket-tour-poster.jpg" disablePictureInPicture aria-label="Recording of the real Docket app: Today, assignment instructions, submission editors and Calendar. Sample student data; no real assignment is submitted."
      onTimeUpdate={() => {
        const time = ref.current?.currentTime ?? 0;
        const next = Math.max(0, CHAPTERS.findLastIndex(chapter => time >= chapter.time));
        if (next !== lastChapter.current) { lastChapter.current = next; setChapter(next); }
      }}
      className="block aspect-[2880/1492] h-auto w-full bg-[#f5f6f8] object-cover" />
    <figcaption className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 text-left sm:px-6 sm:py-4">
      <span className="grid text-[13px] font-semibold text-[#30343a] sm:text-[14px]" aria-hidden="true">{CHAPTERS.map(({title}, index) => <span key={title} className="col-start-1 row-start-1 transition-opacity duration-500" style={{ opacity: chapter === index ? 1 : 0 }}>{title}</span>)}</span>
      <span className="flex items-center gap-3"><span className="text-[11px] text-[#30343a]/55 sm:text-[12px]">Recorded in Docket</span><span className="flex gap-1.5" aria-hidden="true">{CHAPTERS.map(({title}, index) => <span key={title} className="h-1 w-3 rounded-full transition-colors duration-500 sm:w-5" style={{ background: chapter === index ? "#4c7eff" : "#e5e7eb" }} />)}</span></span>
    </figcaption>
  </figure>;
}
