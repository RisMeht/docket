"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { Check, Moon, Sun } from "@/components/icons";
import { DeskScene } from "@/components/landing/art";
import { useLandingMotion } from "@/components/landing/landing-motion";
import { Reveal } from "@/components/landing/reveal";
import { sceneAsset } from "@/lib/theme-scenes";

const SCENES = [
  { id: "paper", label: "Paper", dark: false, range: [0, .17, .28], opacity: [1, 1, 0] },
  { id: "ocean", label: "Coast", dark: false, range: [.17, .28, .43, .55], opacity: [0, 1, 1, 0] },
  { id: "cedar", label: "Cedar", dark: true, range: [.43, .55, .71, .83], opacity: [0, 1, 1, 0] },
  { id: "observatory", label: "Observatory", dark: true, range: [.71, .83, 1], opacity: [0, 1, 1] },
];

function ThemeFrame({ scene, progress, index }: { scene: (typeof SCENES)[number]; progress: MotionValue<number>; index: number }) {
  const opacity = useTransform(progress, scene.range, scene.opacity);
  return (
    <motion.div style={{ opacity }} data-theme-frame={scene.id} className="absolute inset-0 isolate flex flex-col justify-between gap-5 overflow-hidden p-5 sm:p-8" aria-hidden={index !== 0}>
      <Image src={sceneAsset(scene.id, scene.dark ? "dark" : "light")} alt="" fill sizes="(min-width: 1152px) 1100px, 100vw" className="-z-10 object-cover" />
      <div className="flex items-center justify-between gap-3 text-[13px] font-semibold text-[#1d1d1f]">
        <span className="rounded-full bg-white/90 px-4 py-2">{scene.label}</span>
        <span className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-2">{scene.dark ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}{scene.dark ? "Dark" : "Light"}</span>
      </div>
      <div className={`mx-auto w-full max-w-lg rounded-[24px] p-5 shadow-[0_20px_50px_-25px_rgba(0,0,0,.35)] ring-1 ring-white/30 sm:p-6 ${scene.dark ? "bg-[#171d26]/95 text-white" : "bg-white/95 text-[#1d1d1f]"}`}>
        <p className="text-[13px] opacity-65">Your space to focus</p>
        <p className="mt-1 text-[26px] font-semibold leading-tight tracking-[-.03em] sm:text-[30px]">A little clearer, every day.</p>
        <div className="mt-5 space-y-3">
          {["Finish the history reflection", "Read a chapter, then take a break"].map((title, i) => <div key={title} className="flex items-center gap-3 text-[14px]"><span className={`grid size-6 shrink-0 place-items-center rounded-full ${i === 0 ? "bg-[#287c50] text-white" : "border border-current opacity-50"}`}>{i === 0 && <Check className="size-3.5" />}</span><span className={i === 0 ? "opacity-55 line-through" : ""}>{title}</span></div>)}
        </div>
      </div>
      <p className="self-end rounded-full bg-black/60 px-3 py-1 text-[12px] text-white">Sample preview</p>
    </motion.div>
  );
}

/** A native-scroll story: no carousel controls, clicks or scroll interception. */
export function LandingThemes() {
  const stage = useRef<HTMLDivElement>(null);
  const { enabled, reduced } = useLandingMotion();
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start 0.22", "end 0.8"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: .6 });
  const progress = useMotionValue(0);
  useMotionValueEvent(smooth, "change", value => { if (enabled) progress.set(value); });
  useEffect(() => { if (enabled) progress.set(smooth.get()); }, [enabled, progress, smooth]);
  return (
    <section id="themes" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-24 sm:px-6 md:pb-28">
      <Reveal className="mb-9 flex items-end justify-between gap-8">
        <div className="max-w-2xl">
          <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">A workspace that feels like yours.</h2>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#1d1d1f]/70">From a quiet desk to a sky full of stars. Your work stays clear, whatever your backdrop.</p>
        </div>
        <DeskScene aria-hidden className="hidden w-44 shrink-0 lg:block" />
      </Reveal>
      <div ref={stage} className={reduced ? "relative" : "relative h-[180svh] min-h-[900px]"}>
        <div className={reduced ? "relative" : "sticky top-24"}>
          <div data-ui role="img" aria-label="Docket theme examples: Paper and Coast in light mode, Cedar and Observatory in dark mode. The scenery changes with your scroll." className="relative h-[min(480px,calc(100svh-156px))] min-h-[350px] overflow-hidden rounded-[28px] bg-[#f1f3f5]">
            {SCENES.map((scene, index) => <ThemeFrame key={scene.id} scene={scene} index={index} progress={progress} />)}
            {!reduced && <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25"><motion.span style={{ scaleX: progress }} className="block h-full origin-left bg-white/85" /></div>}
          </div>
          <p className="mt-4 text-[14px] leading-relaxed text-[#1d1d1f]/65">Adjust glass, colour, spacing and motion in Docket, or bring a photo of your own.</p>
        </div>
      </div>
    </section>
  );
}
