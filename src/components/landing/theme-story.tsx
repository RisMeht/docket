"use client";

import { useRef, useSyncExternalStore } from "react";
import Image from "next/image";
import { useInView } from "framer-motion";
import { Check, Moon, Sun, CalendarRange, Mail, StickyNote, GraduationCap, Flame } from "@/components/icons";
import { DeskScene } from "@/components/landing/art";
import { useLandingMotion } from "@/components/landing/landing-motion";
import { Reveal } from "@/components/landing/reveal";
import { sceneAsset } from "@/lib/theme-scenes";

const SCENES = [
  { id: "paper", label: "Paper", dark: false },
  { id: "ocean", label: "Coast", dark: false },
  { id: "cedar", label: "Cedar", dark: true },
  { id: "observatory", label: "Observatory", dark: true },
];

function ThemeFrame({ scene, index }: { scene: (typeof SCENES)[number]; index: number }) {
  const pages = index === 0 ? [{ icon: Sun, label: "Today" }, { icon: CalendarRange, label: "Calendar" }, { icon: Mail, label: "Inbox" }]
    : index === 1 ? [{ icon: Sun, label: "Today" }, { icon: GraduationCap, label: "Grades" }, { icon: StickyNote, label: "Notes" }]
    : index === 2 ? [{ icon: Sun, label: "Today" }, { icon: StickyNote, label: "Notes" }, { icon: Mail, label: "Inbox" }]
    : [{ icon: Sun, label: "Today" }, { icon: CalendarRange, label: "Calendar" }, { icon: Flame, label: "Rewards" }];
  return (
    <div data-theme-frame={scene.id} className="relative isolate flex @container/theme-card h-[min(480px,calc(100svh-156px))] min-h-[350px] flex-col justify-between gap-5 overflow-hidden rounded-[24px] p-5 @min-[38rem]/theme-card:p-8">
      <Image src={sceneAsset(scene.id, scene.dark ? "dark" : "light")} alt="" fill sizes="(min-width: 1152px) 1100px, 100vw" className="-z-10 object-cover" />
      <div className="flex items-center justify-between gap-3 text-[13px] font-semibold text-[#1d1d1f]">
        <span className="rounded-full bg-white/90 px-4 py-2">{scene.label}</span>
        <span className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-2">{scene.dark ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}{scene.dark ? "Dark" : "Light"}</span>
      </div>
      <div className="mx-auto flex w-full max-w-3xl items-stretch gap-3 sm:gap-5">
        <div className={`hidden w-[170px] shrink-0 flex-col rounded-[22px] p-3 ring-1 ring-white/30 @min-[38rem]/theme-card:flex ${scene.dark ? "bg-[#171d26]/90 text-white" : "bg-white/90 text-[#1d1d1f]"}`}>
          <p className="px-2 pb-3 pt-1 text-[14px] font-semibold">Docket</p>
          {pages.map((page, i) => <div key={page.label} className={`flex items-center gap-2 rounded-xl px-2 py-2.5 text-[13px] ${i === 0 ? scene.dark ? "bg-white/10" : "bg-black/5" : "opacity-65"}`}><page.icon className="size-4" />{page.label}</div>)}
          <div className="mt-4 px-2"><p className="mb-2 text-[11px] font-semibold opacity-50">Classes</p>{["Biology", "History", "English"].map((name, i) => <p key={name} className="flex items-center gap-2 py-2 text-[12px] opacity-75"><span className="size-1.5 rounded-full" style={{ background: ["#55b995", "#e8b664", "#739be9"][i] }} />{name}</p>)}</div>
        </div>
        <div className={`min-w-0 flex-1 rounded-[24px] p-5 shadow-[0_20px_50px_-25px_rgba(0,0,0,.35)] ring-1 ring-white/30 @min-[38rem]/theme-card:p-6 ${scene.dark ? "bg-[#171d26]/95 text-white" : "bg-white/95 text-[#1d1d1f]"}`}>
          <p className="text-[13px] opacity-65">Your space to focus</p>
          <p className="mt-1 text-[26px] font-semibold leading-tight tracking-[-.03em] @min-[38rem]/theme-card:text-[30px]">A little clearer, every day.</p>
          <div className="mt-5 space-y-3">{["Finish the history reflection", "Read a chapter, then take a break"].map((title, i) => <div key={title} className="flex items-center gap-3 text-[14px]"><span className={`grid size-6 shrink-0 place-items-center rounded-full ${i === 0 ? "bg-[#287c50] text-white" : "border border-current opacity-50"}`}>{i === 0 && <Check className="size-3.5" />}</span><span className={i === 0 ? "opacity-55 line-through" : ""}>{title}</span></div>)}</div>
          <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] opacity-60 @min-[38rem]/theme-card:hidden">{pages.map(page => <span key={page.label}>{page.label}</span>)}</p>
        </div>
      </div>
      <p className="self-end rounded-full bg-black/60 px-3 py-1 text-[12px] text-white">Sample preview</p>
    </div>
  );
}

const subscribeVisibility = (listener: () => void) => {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
};

/** Continuous automatic carousel, without pinned or intercepted scrolling.
 * A native horizontal rail replaces motion when reduced motion is requested. */
export function LandingThemes() {
  const stage = useRef<HTMLDivElement>(null);
  const { enabled, reduced } = useLandingMotion();
  const inView = useInView(stage, { amount: .1 });
  const visible = useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "visible", () => true);
  const playing = enabled && inView && visible;
  const scenes = reduced ? SCENES : [...SCENES, ...SCENES];
  return (
    <section id="themes" className="mx-auto max-w-6xl scroll-mt-28 px-5 pb-24 sm:px-6 md:pb-28">
      <Reveal className="mb-9 flex items-end justify-between gap-8">
        <div className="max-w-2xl">
          <h2 className="text-balance text-[clamp(36px,5.4vw,64px)] font-semibold leading-[1.02] tracking-[-0.045em] text-[#1d1d1f]">Make it your own.</h2>
          <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#1d1d1f]/70">Choose your backdrop. Keep your favourite pages close. Make space for the way you work.</p>
        </div>
        <DeskScene aria-hidden className="hidden w-44 shrink-0 lg:block" />
      </Reveal>
      <div ref={stage} className="relative">
        <div>
          <div data-ui role="region" aria-roledescription="carousel" aria-label="Docket themes: Paper, Coast, Cedar and Observatory" tabIndex={reduced ? 0 : undefined} className={reduced ? "overflow-x-auto overscroll-x-contain rounded-[28px]" : "overflow-hidden rounded-[28px]"}>
            <div style={{ animation: reduced ? "none" : "landing-theme-drift 48s linear infinite", animationPlayState: playing ? "running" : "paused" }} className={reduced ? "flex w-[352%] md:w-[192%]" : "flex w-[704%] md:w-[384%]"}>
              {scenes.map((scene, index) => <div key={`${scene.id}-${index}`} aria-hidden={index >= SCENES.length ? true : undefined} className={reduced ? "w-1/4 shrink-0 px-2 sm:px-3" : "w-[12.5%] shrink-0 px-2 sm:px-3"}><ThemeFrame scene={scene} index={index % SCENES.length} /></div>)}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-[#30343a]">{SCENES.map(scene => <span key={scene.id} className="flex items-center gap-1.5">{scene.dark ? <Moon className="size-3" /> : <Sun className="size-3" />}{scene.label}</span>)}</div>
          <p className="mt-4 text-[14px] leading-relaxed text-[#1d1d1f]/65">Your pages. Your class order. Your kind of calm. Adjust the glass, change the spacing, or bring a photo of your own.</p>
        </div>
      </div>
    </section>
  );
}
