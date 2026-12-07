import Link from "next/link";
import type { ReactNode } from "react";
import { DocketWordmark } from "@/components/logo";
import { AuthShowcase } from "@/components/auth/auth-showcase";
import { AuthSwap, AuthTopLink } from "@/components/auth/auth-chrome";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";

/** One rounded frame on a quiet gray page: the form on the left, Docket on
 * the right (hidden under 900px, where the form sits alone and centered). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell auth-v2">
      <div className="auth-frame">
        <section className="auth-left">
          <header className="auth-top">
            <Link href="/" className="rounded-[10px]" aria-label="Docket home">
              <DocketWordmark size={28} />
            </Link>
            <AuthTopLink />
          </header>
          <main className="auth-main">
            <AuthSwap>{children}</AuthSwap>
          </main>
          <footer className="auth-foot">© 2026 Docket</footer>
        </section>
        <AuthShowcase />
      </div>
      <MarketingAnalytics />
    </div>
  );
}
