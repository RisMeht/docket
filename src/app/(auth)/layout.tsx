import Link from "next/link";
import type { ReactNode } from "react";
import { DocketWordmark } from "@/components/logo";
import { AuthEntrance } from "@/components/motion/auth-entrance";
import { AuthShowcase } from "@/components/auth/auth-showcase";
import { MarketingAnalytics } from "@/components/marketing/marketing-analytics";

/** Split like Linear's and Framer's: the form on the left, Docket on the right. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell auth-split relative grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="relative flex min-h-dvh flex-col px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-10">
        <Link href="/" className="relative z-10 self-start" aria-label="Docket home">
          <DocketWordmark size={28} />
        </Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <AuthEntrance className="relative z-10 w-full max-w-[400px]">{children}</AuthEntrance>
        </div>
      </div>
      <AuthShowcase />
      <MarketingAnalytics />
    </div>
  );
}
