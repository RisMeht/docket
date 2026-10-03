"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DocketMark } from "@/components/logo";
import { cn } from "@/lib/utils";

/** Floating glass nav: sits wide over the hero, then tightens into a
 * compact pill with a shadow once you scroll (Superlist / Apple style). */
export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:pt-4">
      <nav
        className={cn(
          "pointer-events-auto flex w-full items-center justify-between rounded-full border transition-[max-width,background-color,border-color,box-shadow,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          scrolled
            ? "max-w-3xl border-black/[0.06] bg-white/70 py-1.5 pl-3 pr-1.5 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.25)] backdrop-blur-xl backdrop-saturate-150"
            : "max-w-6xl border-transparent bg-transparent py-2 pl-2 pr-2"
        )}
      >
        <Link href="/" className="flex items-center gap-2" aria-label="Docket home">
          <DocketMark size={26} />
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">Docket</span>
        </Link>
        <div className="hidden items-center gap-1 text-[13.5px] font-medium text-[#1d1d1f]/70 md:flex">
          {[
            ["Features", "#features"],
            ["How it works", "#how"],
            ["Themes", "#themes"],
            ["FAQ", "#faq"],
          ].map(([label, href]) => (
            <a key={href} href={href} className="rounded-full px-3 py-1.5 transition-colors hover:bg-black/[0.05] hover:text-[#1d1d1f]">
              {label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Link href="/login" className="rounded-full px-3.5 py-2 text-[13.5px] font-medium text-[#1d1d1f]/75 transition-colors hover:text-[#1d1d1f]">
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-[#1d1d1f] px-4 py-2 text-[13.5px] font-semibold text-white transition-[transform,background-color] duration-200 hover:bg-black active:scale-[0.97]"
          >
            Sign up free
          </Link>
        </div>
      </nav>
    </div>
  );
}
