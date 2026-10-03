import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "@/components/icons";
import { DocketWordmark } from "@/components/logo";
import { isCurrentUserAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const isAdmin = await isCurrentUserAdmin();
  if (!isAdmin) redirect("/today");

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-6">
        <DocketWordmark size={22} />
        <span className="flex items-center gap-1 rounded-[var(--radius-pill)] bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent">
          <ShieldCheck className="size-3" /> Admin
        </span>
        <Link href="/today" className="ml-auto text-[13px] font-medium text-foreground-muted hover:text-foreground">
          Back to app →
        </Link>
      </header>
      {children}
    </div>
  );
}
