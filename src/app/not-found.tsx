import Link from "next/link";
import { StatusPage } from "@/components/status-page/status-page";

export default function NotFound() {
  return (
    <StatusPage code="404" title="This page wandered off" body="The link might be old, or the page moved. Everything else in Docket is right where you left it.">
      <Link href="/today" className="glass-tint rounded-[var(--radius-pill)] px-5 py-2.5 text-[14px] font-semibold text-accent-foreground">
        Back to Today
      </Link>
      <Link href="/" className="glass-control rounded-[var(--radius-pill)] px-5 py-2.5 text-[14px] font-semibold text-foreground">
        Home
      </Link>
    </StatusPage>
  );
}
