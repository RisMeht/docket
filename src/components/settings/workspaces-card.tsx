"use client";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Plus, Loader2, Layers, Users, SlidersHorizontal, LogOut } from "@/components/icons";
import { Panel } from "@/components/settings/panel";
import { Monogram } from "@/components/app-shell/monogram";
import { Button } from "@/components/ui/button";
import { CreateWorkspaceDialog } from "@/components/app-shell/workspace-switcher";
import { WorkspaceDialog } from "@/components/workspace/workspace-dialog";
import { switchWorkspace } from "@/components/workspace/switch";
import { useMe, useWorkspaces, type WorkspaceDTO } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const EASE = CALM_EASE;

function WorkspaceRow({ workspace, index, onEdit, onLeave }: { workspace: WorkspaceDTO; index: number; onEdit?: () => void; onLeave?: () => void }) {
  const [switching, setSwitching] = useState(false);

  async function switchTo() {
    setSwitching(true);
    try {
      await switchWorkspace(workspace.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't switch workspaces");
      setSwitching(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION.content / 1000, ease: EASE, delay: 0.04 * index }}
      className={cn(
        "group flex items-center gap-3.5 rounded-[18px] px-3 py-2.5 transition-colors",
        workspace.isCurrent ? "bg-overlay-hover" : "hover:bg-overlay-hover"
      )}
    >
      <Monogram name={workspace.label} color={workspace.appearance?.color} logo={workspace.appearance?.logo} shape="tile" className="size-11 text-[15px]" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="flex items-center gap-2 truncate text-[14px] font-semibold tracking-[-0.01em] text-foreground">
          <span className="truncate">{workspace.label}</span>
          {workspace.isCurrent && <span className="shrink-0 rounded-full bg-accent/12 px-2 py-0.5 text-[11px] font-semibold text-accent">Current</span>}
        </p>
        <p className="mt-1 truncate text-[12px] text-foreground-subtle">
          {workspace.ownerName ? `Shared by ${workspace.ownerName}` : workspace.canvasConnected ? "Connected to Canvas" : "Canvas not connected"}
        </p>
      </div>
      {onEdit && (
        <Button size="sm" variant="ghost" onClick={onEdit} aria-label={`Customize ${workspace.label}`}>
          <SlidersHorizontal className="size-3.5" />
          <span className="hidden sm:inline">Customize</span>
        </Button>
      )}
      {onLeave && (
        <Button size="sm" variant="ghost" onClick={onLeave}>
          <LogOut className="size-3.5" />
          <span className="hidden sm:inline">Leave</span>
        </Button>
      )}
      {!workspace.isCurrent && (
        <Button size="sm" variant="secondary" onClick={switchTo} disabled={switching}>
          {switching ? <Loader2 className="size-3 animate-spin" /> : "Open"}
        </Button>
      )}
    </motion.div>
  );
}

export function WorkspacesCard({ index = 0 }: { index?: number }) {
  const { data: me } = useMe();
  const { workspaces, shared, mutate } = useWorkspaces();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const viewer = me?.user?.sharedViewer ?? null;
  const editing = workspaces.find((w) => w.id === editingId) ?? null;

  async function leave(w: WorkspaceDTO) {
    if (!me?.user) return;
    // You leave as whichever of your accounts it was shared with; the server
    // checks that the account is yours.
    const ids = workspaces.map((x) => x.id);
    for (const memberId of ids) {
      const res = await fetch(`/api/workspaces/${w.id}/members?memberId=${encodeURIComponent(memberId)}`, { method: "DELETE" });
      if (!res.ok) return toast.error("Couldn't leave that workspace");
    }
    if (w.isCurrent && viewer) return switchWorkspace(viewer.id);
    await mutate();
    toast.success(`Left ${w.label}`);
  }

  return (
    <>
      <Panel
        icon={Layers}
        tint="var(--success)"
        title="Workspaces"
        description="Separate spaces, each with its own Canvas connection, color and logo. Switch without logging out."
        index={index}
        action={
          !viewer && (
            <Button size="sm" variant="secondary" onClick={() => setCreateOpen(true)}>
              <Plus className="size-3.5" /> New
            </Button>
          )
        }
      >
        <div className="-mx-3 flex flex-col gap-1">
          {workspaces.map((w, i) => (
            <WorkspaceRow key={w.id} workspace={w} index={i} onEdit={viewer ? undefined : () => setEditingId(w.id)} />
          ))}
        </div>
      </Panel>
      {shared.length > 0 && (
        <Panel icon={Users} tint="var(--accent)" title="Shared with you" description="You can read these and add your own tasks and notes." index={index + 1}>
          <div className="-mx-3 flex flex-col gap-1">
            {shared.map((w, i) => (
              <WorkspaceRow key={w.id} workspace={w} index={i} onLeave={() => leave(w)} />
            ))}
          </div>
        </Panel>
      )}
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      <WorkspaceDialog workspace={editing} open={Boolean(editing)} onOpenChange={(v) => !v && setEditingId(null)} />
    </>
  );
}
