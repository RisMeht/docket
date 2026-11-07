import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

/*
 * Plain pages for what students search for ("Canvas planner", "Canvas
 * assignments in Google Calendar", "Canvas themes"), so Docket shows up
 * when someone looks. Real screenshots, honest copy, one way in.
 */
export function GuidePage({ eyebrow, title, intro, image, imageAlt, children }: { eyebrow: string; title: string; intro: string; image: string; imageAlt: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#fbfbfd] text-[#1d1d1f]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6">
        <Link href="/" className="text-[18px] font-semibold tracking-tight">Docket</Link>
        <nav className="flex items-center gap-5 text-[13px] font-medium text-[#1d1d1f]/60">
          <Link href="/canvas-planner" className="hover:text-[#1d1d1f] max-sm:hidden">Canvas planner</Link>
          <Link href="/canvas-google-calendar" className="hover:text-[#1d1d1f] max-sm:hidden">Google Calendar</Link>
          <Link href="/canvas-themes" className="hover:text-[#1d1d1f] max-sm:hidden">Themes</Link>
          <Link href="/signup" className="rounded-full bg-[#1d1d1f] px-4 py-2 text-white hover:bg-black">Get Docket free</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-5 pb-24">
        <p className="text-[14px] font-semibold text-[#0066cc]">{eyebrow}</p>
        <h1 className="mt-2 max-w-3xl text-[40px] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[52px]">{title}</h1>
        <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-[#1d1d1f]/70">{intro}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/signup" className="rounded-full bg-[#0071e3] px-6 py-3 text-[16px] font-semibold text-white hover:bg-[#0077ed]">Get Docket free</Link>
          <Link href="/" className="rounded-full px-6 py-3 text-[16px] font-semibold text-[#0066cc] hover:underline">See how it works</Link>
        </div>
        <div className="relative mt-12 aspect-[16/10] overflow-hidden rounded-[24px] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]">
          <Image src={image} alt={imageAlt} fill sizes="(max-width: 1024px) 100vw, 1000px" className="object-cover" priority />
        </div>
        <div className="guide-body mx-auto mt-14 flex max-w-2xl flex-col gap-4 text-[17px] leading-[1.7] text-[#1d1d1f]/85 [&_h2]:mt-8 [&_h2]:text-[26px] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:tracking-[-0.02em] [&_h2]:text-[#1d1d1f] [&_li]:ml-5 [&_li]:list-disc [&_ol>li]:list-decimal [&_a]:text-[#0066cc] [&_a]:underline">
          {children}
        </div>
        <div className="mx-auto mt-16 max-w-2xl rounded-[24px] bg-white p-8 text-center shadow-[0_10px_40px_-20px_rgba(0,0,0,0.25)]">
          <p className="text-[24px] font-semibold tracking-tight">Free for every student on Canvas.</p>
          <p className="mt-2 text-[15px] text-[#1d1d1f]/65">Connect your school&apos;s Canvas in about a minute. No ads, and your data is never sold.</p>
          <Link href="/signup" className="mt-5 inline-block rounded-full bg-[#0071e3] px-6 py-3 text-[16px] font-semibold text-white hover:bg-[#0077ed]">Get Docket free</Link>
        </div>
      </main>
      <footer className="mx-auto flex max-w-5xl flex-wrap gap-5 px-5 pb-10 text-[13px] text-[#1d1d1f]/50">
        <Link href="/privacy" className="hover:text-[#1d1d1f]">Privacy</Link>
        <Link href="/terms" className="hover:text-[#1d1d1f]">Terms</Link>
        <span>Docket isn&apos;t made by or affiliated with Instructure, the maker of Canvas.</span>
      </footer>
    </div>
  );
}
