"use client";

import { usePathname } from "next/navigation";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { KeyRound } from "@/components/icons";
import { useMe } from "@/lib/hooks";
import { canvasTokenDead } from "@/lib/canvas-auth-error";

/**
 * On every page while the Canvas token is dead, so nobody plans off a list
 * that quietly stopped updating. Today has its own bigger card, and Settings
 * already shows the fix, so it stays off those two.
 */
export function CanvasTokenBar() {
  const { data: me } = useMe();
  const path = usePathname();
  if (!canvasTokenDead(me?.canvasConnection) || path.startsWith("/settings") || path.startsWith("/today")) return null;
  return (
    <div className="px-4 pt-3 md:px-8">
      <div role="alert" className="glass mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] px-4 py-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-danger-soft text-danger"><KeyRound className="size-4" /></span>
        <p className="min-w-[min(100%,14rem)] flex-1 text-[14px] text-foreground">
          <b className="font-semibold">Your Canvas token expired.</b>
          <span className="text-foreground-muted"> New assignments won&apos;t show up until you paste a new one.</span>
        </p>
        <Link href="/settings?tab=canvas&renew=1" className="glass-tint flex h-9 shrink-0 items-center rounded-full px-4 text-[14px] font-semibold text-accent-foreground">Get a new token</Link>
      </div>
    </div>
  );
}
