"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Users } from "@/components/icons";
import { Monogram } from "@/components/app-shell/monogram";
import { SCENES, useTheme, type Scene } from "@/components/theme-provider";
import { switchWorkspace, WS_SCENE_KEY } from "@/components/workspace/switch";
import { useMe } from "@/lib/hooks";

/**
 * Applies a workspace's theme the first time you open it on this device
 * (after that, any theme you pick by hand sticks until you switch again).
 */
export function WorkspaceThemeSync() {
  const { data } = useMe();
  const { setScene } = useTheme();
  const id = data?.user?.id;
  const scene = data?.user?.workspaceAppearance?.scene;
  // The student's own saved look wins over the workspace's starting one.
  const ownScene = data?.user?.look?.scene;
  useEffect(() => {
    if (!id || !scene || ownScene || !SCENES.some((s) => s.id === scene)) return;
    try {
      if (localStorage.getItem(WS_SCENE_KEY) === id) return;
      localStorage.setItem(WS_SCENE_KEY, id);
    } catch {
      return;
    }
    setScene(scene as Scene);
    // Only when the workspace (or its saved theme) changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, scene, ownScene]);
  return null;
}

/** A slim bar on shared workspaces: whose it is, and the way back. */
export function SharedWorkspaceBar() {
  const { data } = useMe();
  const [busy, setBusy] = useState(false);
  const viewer = data?.user?.sharedViewer;
  if (!data?.user || !viewer) return null;
  const label = data.user.workspaceLabel ?? data.user.name;
  const look = data.user.workspaceAppearance ?? {};
  return (
    <div className="px-4 pt-3 md:px-8">
      <div className="glass-lite mx-auto flex max-w-[1180px] items-center gap-3 rounded-full py-1.5 pl-1.5 pr-1.5 text-[13px]">
        <Monogram name={look.shortName || label} color={look.color} logo={look.logo} shape="tile" className="size-7 text-[11px]" />
        <p className="min-w-0 flex-1 truncate text-foreground-muted">
          <span className="font-semibold text-foreground">{label}</span> was shared with you.
          <span className="hidden sm:inline"> You can add tasks and notes here.</span>
        </p>
        <Users className="hidden size-4 shrink-0 text-foreground-subtle sm:block" />
        <button
          onClick={async () => {
            setBusy(true);
            try {
              await switchWorkspace(viewer.id);
            } catch {
              toast.error("Couldn't switch back");
              setBusy(false);
            }
          }}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-[13px] font-semibold text-background transition-transform active:scale-95"
        >
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowLeft className="size-3.5" />}
          My workspace
        </button>
      </div>
    </div>
  );
}
