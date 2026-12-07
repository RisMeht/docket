import Link from "next/link";
import type { ReactNode } from "react";

/** Plain, readable layout for the privacy policy and terms. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#fbfbfd] text-[#1d1d1f]">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-6">
        <Link href="/" className="text-[18px] font-semibold tracking-tight">
          Docket
        </Link>
        <nav className="flex gap-5 text-[13px] font-medium text-[#1d1d1f]/60">
          <Link href="/privacy" className="hover:text-[#1d1d1f]">Privacy</Link>
          <Link href="/terms" className="hover:text-[#1d1d1f]">Terms</Link>
          <Link href="/signup" className="hover:text-[#1d1d1f]">Sign up</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20">
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em]">{title}</h1>
        <p className="mt-2 text-[13px] text-[#1d1d1f]/50">Last updated {updated}</p>
        <div className="legal-body mt-8 flex flex-col gap-4 text-[15px] leading-[1.7] text-[#1d1d1f]/85 [&_h2]:mt-6 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-[#1d1d1f] [&_li]:ml-5 [&_li]:list-disc [&_a]:text-[#0066cc] [&_a]:underline [&_strong]:font-semibold [&_strong]:text-[#1d1d1f] [&_.legal-summary]:rounded-[18px] [&_.legal-summary]:bg-[#1d1d1f]/[0.04] [&_.legal-summary]:px-5 [&_.legal-summary]:py-4">
          {children}
        </div>
      </main>
    </div>
  );
}
