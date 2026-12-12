"use client";

import { usePathname } from "next/navigation";
import { Lock } from "@/components/icons";
import { useMe } from "@/lib/hooks";
import { openCanvasConnect, useCanvasConnectRequest } from "@/lib/canvas/connect-store";
import { funnel } from "@/lib/funnel-client";

/**
 * Not connected yet: a slim line above every page (Today has its own card,
 * Settings has the connect section) until Canvas is connected. No close
 * button: without Canvas the planner stays empty, so it stays until fixed.
 */
export function ConnectCanvasBanner() {
  const { data: me } = useMe();
  const path = usePathname();
  const open = useCanvasConnectRequest();
  if (!me?.user || me.canvasConnection || open || path === "/today" || path.startsWith("/settings")) return null;
  return (
    <div className="relative z-20 shrink-0 px-3 pt-2 md:px-6">
      <div role="status" className="glass mx-auto flex max-w-[1180px] items-center gap-3 rounded-[20px] px-3 py-2 sm:px-4">
        <p className="min-w-0 flex-1 text-[14px] leading-snug">
          <b className="font-semibold text-foreground">Connect Canvas to fill your planner</b>
          <span className="text-foreground-muted max-sm:hidden"> · about a minute <Lock className="mb-0.5 ml-1 inline size-3.5" /> Docket never sees your password</span>
        </p>
        <button type="button" onClick={() => { funnel("banner_clicked"); openCanvasConnect({ why: "connect" }); }} className="glass-tint flex h-9 shrink-0 items-center rounded-full px-4 text-[14px] font-semibold text-accent-foreground">Connect</button>
      </div>
    </div>
  );
}
