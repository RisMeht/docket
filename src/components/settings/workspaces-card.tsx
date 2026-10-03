"use client";

import { clearOfflineData } from "@/lib/offline-data";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Loader2, Check, Pencil, Layers } from "lucide-react";
import { Panel } from "@/components/settings/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreateWorkspaceDialog } from "@/components/app-shell/workspace-switcher";
import { useWorkspaces } from "@/lib/hooks";

function WorkspaceRow({ workspace, onRenamed }: { workspace: { id: string; label: string; emoji: string | null; canvasConnected: boolean; isCurrent: boolean }; onRenamed: () => void }) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(workspace.label);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });
      if (!res.ok) throw new Error("Couldn't rename that workspace");
      await onRenamed();
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't rename that workspace");
    } finally {
      setSaving(false);
    }
  }

  async function switchTo() {
    setSwitching(true);
    try {
      clearOfflineData();
      const res = await fetch("/api/workspaces/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: workspace.id }),
      });
      if (!res.ok) throw new Error("Couldn't switch workspaces");
      window.location.href = "/today";
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't switch workspaces");
      setSwitching(false);
    }
  }

  return (
    <div className="flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 hover:bg-overlay-hover">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-[16px]">
        {workspace.emoji ?? "📋"}
      </span>
      {editing ? (
        <Input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          autoFocus
          className="h-8 flex-1"
        />
      ) : (
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">{workspace.label}</span>
      )}
      {!workspace.canvasConnected && <span className="shrink-0 text-[11px] text-foreground-subtle">Canvas not connected</span>}
      {editing ? (
        <Button size="sm" variant="secondary" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="size-3 animate-spin" /> : "Save"}
        </Button>
      ) : (
        <button onClick={() => setEditing(true)} className="shrink-0 text-foreground-subtle hover:text-foreground">
          <Pencil className="size-3.5" />
        </button>
      )}
      {workspace.isCurrent ? (
        <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-accent">
          <Check className="size-3.5" /> Current
        </span>
      ) : (
        <Button size="sm" variant="ghost" onClick={switchTo} disabled={switching}>
          {switching ? <Loader2 className="size-3 animate-spin" /> : "Switch"}
        </Button>
      )}
    </div>
  );
}

export function WorkspacesCard({ index = 0 }: { index?: number }) {
  const { workspaces, mutate } = useWorkspaces();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <Panel
      icon={Layers}
      tint="var(--success)"
      title="Workspaces"
      description="Separate, fully independent spaces — each with its own Canvas connection and data. Switch instantly, no re-login."
      index={index}
    >
      <div className="flex flex-col gap-1">
        {workspaces.map((w) => (
          <WorkspaceRow key={w.id} workspace={w} onRenamed={async () => { await mutate(); }} />
        ))}
        <Button size="sm" variant="secondary" className="mt-2 self-start" onClick={() => setCreateOpen(true)}>
          <Plus className="size-3.5" /> Add workspace
        </Button>
      </div>
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </Panel>
  );
}
