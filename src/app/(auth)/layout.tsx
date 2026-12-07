import Link from "next/link";
import type { ReactNode } from "react";
import { DocketWordmark } from "@/components/logo";
import { AuthPreview, AuthPreviewProvider } from "@/components/auth/auth-preview";
import { AuthModeSwitch, AuthSwap } from "@/components/auth/auth-chrome";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";

/** One rounded frame on a quiet gray page that always fits the screen (no
 * scrolling): the form on the left, a preview of their week on the right
 * (hidden under 900px, where the form sits alone). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell auth-v2">
      <AuthPreviewProvider>
        <div className="auth-frame">
          <section className="auth-left">
            <header className="auth-top">
              <Link href="/" className="rounded-[10px]" aria-label="Docket home">
                <DocketWordmark size={26} />
              </Link>
            </header>
            <main className="auth-main">
              <div className="auth-col">
                <AuthModeSwitch />
                <AuthSwap>{children}</AuthSwap>
              </div>
            </main>
            <footer className="auth-foot">© 2026 Docket</footer>
          </section>
          <AuthPreview />
        </div>
      </AuthPreviewProvider>
      <MarketingAnalytics />
    </div>
  );
}
