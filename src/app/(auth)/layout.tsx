import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            "radial-gradient(600px circle at 50% -10%, rgba(76,126,255,0.16), transparent 60%)",
        }}
      />
      <Link href="/" className="relative z-10 mb-8 flex items-center gap-2">
        <div className="flex size-8 items-center justify-center rounded-[9px] bg-accent shadow-[0_2px_10px_rgba(76,126,255,0.4)]">
          <span className="text-sm font-bold text-white">D</span>
        </div>
        <span className="text-[17px] font-semibold tracking-tight">Docket</span>
      </Link>
      <div className="relative z-10 w-full max-w-sm">{children}</div>
    </div>
  );
}
