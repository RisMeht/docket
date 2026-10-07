import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { isCurrentUserAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const isAdmin = await isCurrentUserAdmin();
  if (!isAdmin) redirect("/today");
  return <div className="admin-root min-h-dvh bg-background">{children}</div>;
}
