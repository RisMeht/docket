"use client";

import Link from "next/link";
import { DocketMark } from "@/components/logo";

/** Quiet full-width navigation to match the editorial landing hero. */
export function LandingNav() {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 sm:px-5 sm:pt-4">
      <nav className="pointer-events-auto flex w-full max-w-[1280px] items-center justify-between rounded-2xl bg-white/95 px-3 py-2 backdrop-blur-xl sm:px-4">
        <a href="#top" className="flex items-center gap-2" aria-label="Docket home">
          <DocketMark size={26} />
          <span className="text-[16px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">Docket</span>
        </a>
        <div className="hidden items-center gap-1 text-[13.5px] font-medium text-[#1d1d1f]/70 md:flex">
          {[
            ["Features", "#features"],
            ["Canvas", "#canvas"],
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
            className="rounded-full bg-[#101114] px-4 py-2 text-[14px] font-semibold text-white transition-[background-color,scale] duration-150 hover:bg-black active:scale-[0.97]"
          >
            Sign up free
          </Link>
        </div>
      </nav>
    </div>
  );
}
