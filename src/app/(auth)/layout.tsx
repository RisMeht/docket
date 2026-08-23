import Link from "next/link";
import type { ReactNode } from "react";
import { DocketWordmark } from "@/components/logo";
import { AuthEntrance } from "@/components/motion/auth-entrance";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background: "radial-gradient(600px circle at 50% -10%, rgba(76,126,255,0.16), transparent 60%)",
        }}
      />
      <Link href="/" className="relative z-10 mb-8">
        <DocketWordmark size={30} />
      </Link>
      <AuthEntrance className="relative z-10 w-full max-w-sm">{children}</AuthEntrance>
    </div>
  );
}
