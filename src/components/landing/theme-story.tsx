"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { Check, Moon, Sun, CalendarRange, Mail, StickyNote, GraduationCap, Flame } from "@/components/icons";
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

function ThemeFrame({ scene, index }: { scene: (typeof SCENES)[number]; index: number }) {
  const pages = index === 0 ? [{ icon: Sun, label: "Today" }, { icon: CalendarRange, label: "Calendar" }, { icon: Mail, label: "Inbox" }]
    : index === 1 ? [{ icon: Sun, label: "Today" }, { icon: GraduationCap, label: "Grades" }, { icon: StickyNote, label: "Notes" }]
    : index === 2 ? [{ icon: Sun, label: "Today" }, { icon: StickyNote, label: "Notes" }, { icon: Mail, label: "Inbox" }]
    : [{ icon: Sun, label: "Today" }, { icon: CalendarRange, label: "Calendar" }, { icon: Flame, label: "Rewards" }];
  return (
    <div data-theme-frame={scene.id} className="relative isolate flex h-[min(480px,calc(100svh-156px))] min-h-[350px] flex-col justify-between gap-5 overflow-hidden rounded-[24px] p-5 sm:p-8">
      <Image src={sceneAsset(scene.id, scene.dark ? "dark" : "light")} alt="" fill sizes="(min-width: 1152px) 1100px, 100vw" className="-z-10 object-cover" />
      <div className="flex items-center justify-between gap-3 text-[13px] font-semibold text-[#1d1d1f]">
        <span className="rounded-full bg-white/90 px-4 py-2">{scene.label}</span>
        <span className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-2">{scene.dark ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}{scene.dark ? "Dark" : "Light"}</span>
      </div>
      <div className="mx-auto flex w-full max-w-3xl items-stretch gap-3 sm:gap-5">
        <div className={`hidden w-[170px] shrink-0 flex-col rounded-[22px] p-3 ring-1 ring-white/30 sm:flex ${scene.dark ? "bg-[#171d26]/90 text-white" : "bg-white/90 text-[#1d1d1f]"}`}>
          <p className="px-2 pb-3 pt-1 text-[14px] font-semibold">Docket</p>
          {pages.map((page, i) => <div key={page.label} className={`flex items-center gap-2 rounded-xl px-2 py-2.5 text-[13px] ${i === 0 ? scene.dark ? "bg-white/10" : "bg-black/5" : "opacity-65"}`}><page.icon className="size-4" />{page.label}</div>)}
          <div className="mt-4 px-2"><p className="mb-2 text-[11px] font-semibold opacity-50">Classes</p>{["Biology", "History", "English"].map((name, i) => <p key={name} className="flex items-center gap-2 py-2 text-[12px] opacity-75"><span className="size-1.5 rounded-full" style={{ background: ["#55b995", "#e8b664", "#739be9"][i] }} />{name}</p>)}</div>
        </div>
        <div className={`min-w-0 flex-1 rounded-[24px] p-5 shadow-[0_20px_50px_-25px_rgba(0,0,0,.35)] ring-1 ring-white/30 sm:p-6 ${scene.dark ? "bg-[#171d26]/95 text-white" : "bg-white/95 text-[#1d1d1f]"}`}>
          <p className="text-[13px] opacity-65">Your space to focus</p>
          <p className="mt-1 text-[26px] font-semibold leading-tight tracking-[-.03em] sm:text-[30px]">A little clearer, every day.</p>
          <div className="mt-5 space-y-3">{["Finish the history reflection", "Read a chapter, then take a break"].map((title, i) => <div key={title} className="flex items-center gap-3 text-[14px]"><span className={`grid size-6 shrink-0 place-items-center rounded-full ${i === 0 ? "bg-[#287c50] text-white" : "border border-current opacity-50"}`}>{i === 0 && <Check className="size-3.5" />}</span><span className={i === 0 ? "opacity-55 line-through" : ""}>{title}</span></div>)}</div>
          <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] opacity-60 sm:hidden">{pages.map(page => <span key={page.label}>{page.label}</span>)}</p>
        </div>
      </div>
      <p className="self-end rounded-full bg-black/60 px-3 py-1 text-[12px] text-white">Sample preview</p>
    </div>
  );
}

/** A wide, peeking carousel tied to native vertical scroll. Reduced motion
 * keeps all four previews available in a simple, swipeable horizontal rail. */
export function LandingThemes() {
  const stage = useRef<HTMLDivElement>(null);
  const { enabled, reduced } = useLandingMotion();
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start 0.22", "end 0.8"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: .6 });
  const progress = useMotionValue(0);
  useMotionValueEvent(smooth, "change", value => { if (enabled) progress.set(value); });
  useEffect(() => { if (enabled) progress.set(smooth.get()); }, [enabled, progress, smooth]);
  const x = useTransform(progress, [0, 1], ["0%", "-71.59%"]);
  return (
    <section id="themes" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-24 sm:px-6 md:pb-28">
      <Reveal className="mb-9 flex items-end justify-between gap-8">
        <div className="max-w-2xl">
          <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">Make it your own.</h2>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#1d1d1f]/70">Choose your backdrop. Keep your favourite pages close. Make space for the way you work.</p>
        </div>
        <DeskScene aria-hidden className="hidden w-44 shrink-0 lg:block" />
      </Reveal>
      <div ref={stage} className={reduced ? "relative" : "relative h-[180svh] min-h-[900px]"}>
        <div className={reduced ? "relative" : "sticky top-24"}>
          <div data-ui role="region" aria-roledescription="carousel" aria-label="Docket themes: Paper, Coast, Cedar and Observatory" tabIndex={reduced ? 0 : undefined} className={reduced ? "overflow-x-auto overscroll-x-contain rounded-[28px]" : "overflow-hidden rounded-[28px]"}>
            <motion.div style={reduced ? { width: "352%" } : { width: "352%", x }} className="flex">
              {SCENES.map((scene, index) => <div key={scene.id} className="w-1/4 shrink-0 px-2 first:pl-0 last:pr-0 sm:px-3"><ThemeFrame scene={scene} index={index} /></div>)}
            </motion.div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-[#30343a]">{SCENES.map(scene => <span key={scene.id} className="flex items-center gap-1.5">{scene.dark ? <Moon className="size-3" /> : <Sun className="size-3" />}{scene.label}</span>)}</div>
          <p className="mt-4 text-[14px] leading-relaxed text-[#1d1d1f]/65">Your pages. Your class order. Your kind of calm. Adjust the glass, change the spacing, or bring a photo of your own.</p>
        </div>
      </div>
    </section>
  );
}
