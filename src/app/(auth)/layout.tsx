import Link from "next/link";
import type { ReactNode } from "react";
import { DocketWordmark } from "@/components/logo";
import { AuthEntrance } from "@/components/motion/auth-entrance";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell relative flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-8">
      <Link href="/" className="relative z-10 mb-8">
        <DocketWordmark size={30} />
      </Link>
      <AuthEntrance className="relative z-10 w-full max-w-sm">{children}</AuthEntrance>
    </div>
  );
}
