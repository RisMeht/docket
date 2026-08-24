import type { ReactNode } from "react";
import { Sidebar } from "@/components/app-shell/sidebar";
import { TopBar } from "@/components/app-shell/topbar";
import { MobileNav } from "@/components/app-shell/mobile-nav";
import { PageTransition } from "@/components/motion/page-transition";
import { TourProvider } from "@/components/onboarding/tour-context";
import { SpotlightTour } from "@/components/onboarding/spotlight-tour";
import { AgentLauncher } from "@/components/agent/agent-drawer";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <TourProvider>
      <div className="flex h-dvh w-full overflow-hidden">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="flex-1 overflow-y-auto pb-20 md:pb-0">
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
        <MobileNav />
      </div>
      <SpotlightTour />
      <AgentLauncher />
    </TourProvider>
  );
}
