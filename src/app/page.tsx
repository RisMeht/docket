import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DocketWordmark } from "@/components/logo";
import { LandingHero } from "@/components/landing/hero";
import { LandingFeatures } from "@/components/landing/features";

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <DocketWordmark size={26} />
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/login">Log in</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/signup">Get started</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <LandingHero />
        <LandingFeatures />
      </main>

      <footer className="border-t border-border px-6 py-8 text-center text-[12px] text-foreground-subtle">
        Docket is an independent student productivity tool and is not affiliated with or endorsed by Instructure, Inc.
      </footer>
    </div>
  );
}
