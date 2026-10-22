import type { ReactNode } from "react";
import { DocketWordmark } from "@/components/logo";

/** Full-screen friendly status page (404 / errors) on a soft animated backdrop. */
export function StatusPage({ code, title, body, children }: { code: string; title: string; body: ReactNode; children?: ReactNode }) {
  return (
    <main className="status-page relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-16 text-center">
      <div aria-hidden className="status-orb status-orb-a" />
      <div aria-hidden className="status-orb status-orb-b" />
      <div className="relative mb-10">
        <DocketWordmark size={30} />
      </div>
      <div className="glass relative w-full max-w-md rounded-[28px] px-8 py-10">
        <p className="status-code text-[64px] font-semibold leading-none tracking-tight">{code}</p>
        <h1 className="mt-4 text-[24px] font-semibold tracking-tight text-foreground">{title}</h1>
        <div className="mt-2 text-[15px] leading-relaxed text-foreground-muted">{body}</div>
        {children && <div className="mt-7 flex flex-wrap justify-center gap-2.5">{children}</div>}
      </div>
    </main>
  );
}
