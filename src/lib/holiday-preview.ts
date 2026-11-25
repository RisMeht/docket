import { headers } from "next/headers";
import { isAdminEmail } from "@/lib/admin";

/** Before Dec 1 the holidays only show for admins and on the test site
 * (and locally), so the season can be tried out ahead of time. */
export async function holidayPreview(email: string | null | undefined): Promise<boolean> {
  if (email && isAdminEmail(email)) return true;
  const host = (await headers()).get("host") ?? "";
  return host === "test.docketplanner.me" || host.startsWith("localhost") || host.startsWith("127.0.0.1") || (host.endsWith(".vercel.app") && !host.startsWith("docket-self"));
}

