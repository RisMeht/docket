"use client";

import Link from "next/link";
import { DocketMark } from "@/components/logo";

/** Quiet full-width navigation to match the editorial landing hero. */
export function LandingNav() {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center bg-white/90 px-5 pt-3 backdrop-blur-sm sm:pt-4">
      <nav className="pointer-events-auto flex w-full max-w-[1280px] items-center justify-between py-2">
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
            className="rounded-[8px] bg-[#0875e1] px-4 py-2 text-[13.5px] font-semibold text-white transition-[transform,background-color] duration-200 hover:bg-[#0069d4] active:scale-[0.98]"
          >
            Sign up free
          </Link>
        </div>
      </nav>
    </div>
  );
}
