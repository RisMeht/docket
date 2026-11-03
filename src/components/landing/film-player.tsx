"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Play, X } from "@/components/icons";

/*
 * "Watch the film": the 59-second promo (scripts/promo) full screen, with
 * sound. Any button can open it with openFilm(); the player is mounted once
 * on the landing page.
 */
const OPEN_EVENT = "docket:film";
const LENGTH = "0:59";
const noSubscribe = () => () => {};

export function openFilm() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function FilmPlayer() {
  const [open, setOpen] = useState(false);
  // The portal needs document.body, which only exists in the browser.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const video = useRef<HTMLVideoElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const show = () => {
      opener.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    close.current?.focus();
    // Opened by a click, so the browser lets it start with sound.
    video.current?.play().catch(() => {});
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      opener.current?.focus();
    };
  }, [open]);

  if (!mounted) return null;
  const small = window.matchMedia("(max-width: 900px)").matches;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="The Docket film"
          className="lp-film"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setOpen(false)}
        >
          <motion.video
            ref={video}
            className="lp-film-video"
            src={small ? "/landing/docket-promo-v5-compact.mp4" : "/landing/docket-promo-v5.mp4"}
            poster="/landing/docket-promo-v5-poster.jpg"
            controls
            playsInline
            preload="auto"
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.98, opacity: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          />
          <button ref={close} type="button" className="lp-film-close" aria-label="Close the film" onClick={() => setOpen(false)}>
            <X className="size-5" weight="bold" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** A big poster frame that plays the film. */
export function FilmPoster() {
  return (
    <button type="button" onClick={openFilm} className="lp-film-poster" aria-label={`Watch the Docket film, ${LENGTH}`}>
      <Image src="/landing/docket-promo-v5-poster.jpg" alt="" fill sizes="(max-width: 1180px) 100vw, 1120px" className="object-cover" />
      <span className="lp-film-play" aria-hidden><Play className="size-7" weight="bold" /></span>
      <span className="lp-film-caption" aria-hidden><b>Watch the film</b><span>{LENGTH}</span></span>
    </button>
  );
}
