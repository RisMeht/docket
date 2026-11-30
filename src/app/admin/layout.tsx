import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { isCurrentUserAdmin } from "@/lib/admin";
import { SwrProvider } from "@/components/swr-provider";
import "./admin.css";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const isAdmin = await isCurrentUserAdmin();
  if (!isAdmin) redirect("/today");
  // SwrProvider: admin pages stop refreshing once nobody is using the tab,
  // so a dashboard left open doesn't keep the database awake all day.
  // The inline script marks <html> before first paint so the admin's
  // colors never flash in from the app's theme.
  return (
    <SwrProvider>
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.dataset.admin=''" }} />
      {children}
    </SwrProvider>
  );
}
