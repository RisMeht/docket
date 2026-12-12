"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ChevronsUpDown, Plus, Check, Loader2, Palette, Users, ArrowLeft } from "@/components/icons";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useMe, useWorkspaces, type WorkspaceDTO } from "@/lib/hooks";
import { WorkspaceDialog } from "@/components/workspace/workspace-dialog";
import { switchWorkspace } from "@/components/workspace/switch";
import { WORKSPACE_COLORS } from "@/lib/workspace-appearance";
import { Monogram } from "@/components/app-shell/monogram";
import { cn } from "@/lib/utils";

export function CreateWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [label, setLabel] = useState("");
  const [color, setColor] = useState(WORKSPACE_COLORS[0].id);
  const [creating, setCreating] = useState(false);

  async function create() {
    setCreating(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, color }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't create that workspace");

      await switchWorkspace(data.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't create that workspace");
      setCreating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>New workspace</DialogTitle>
          <DialogDescription>
            A separate space with its own Canvas connection, classes and tasks. Switch between workspaces anytime, no
            re-login needed.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex items-end gap-3">
            <Monogram name={label || "New"} color={color} shape="tile" className="size-11 text-[15px]" />
            <div className="flex-1">
              <Label className="mb-1.5 block">Name</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Nueva, Home" autoFocus />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {WORKSPACE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={c.name}
                onClick={() => setColor(c.id)}
                className={cn("size-6 rounded-full transition-transform duration-200 hover:scale-110", color === c.id && "scale-110")}
                style={{ background: `linear-gradient(160deg, ${c.from}, ${c.to})`, boxShadow: color === c.id ? `0 0 0 2px var(--background), 0 0 0 3.5px ${c.to}` : undefined }}
              />
            ))}
          </div>
          <Button onClick={create} disabled={!label.trim() || creating}>
            {creating ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            {creating ? "Creating…" : "Create workspace"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WorkspaceSwitcher() {
  const { data: me } = useMe();
  const { workspaces, shared } = useWorkspaces();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceDTO | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);

  const currentLabel = me ? (me.user?.workspaceLabel ?? me.user?.name ?? "Docket") : "";
  const look = me?.user?.workspaceAppearance ?? {};
  const viewer = me?.user?.sharedViewer ?? null;
  const current = [...workspaces, ...shared].find((w) => w.isCurrent) ?? null;
  // "nueva.instructure.com" → "nueva.instructure.com", shown as the
  // workspace's subtitle so you can tell spaces apart at a glance.
  const canvasHost = me?.canvasConnection?.baseUrl ? me.canvasConnection.baseUrl.replace(/^https?:\/\//, "").replace(/\/.*$/, "") : null;
  // Connected but not working (Canvas refused the key, or it ran out): say
  // so instead of a green dot. 14 accounts were in that state on Dec 11.
  const conn = me?.canvasConnection;
  const needsFix = !!conn && (conn.lastSyncStatus === "error" || conn.keyExpired === true);

  async function switchTo(userId: string) {
    if (switching) return;
    setSwitching(userId);
    try {
      await switchWorkspace(userId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't switch workspaces");
      setSwitching(null);
    }
  }

  const row = (w: WorkspaceDTO) => (
    <DropdownMenuItem key={w.id} onClick={() => !w.isCurrent && switchTo(w.id)} className="flex items-center gap-2.5 py-2">
      <Monogram name={w.appearance?.shortName || w.label} color={w.appearance?.color} logo={w.appearance?.logo} shape="tile" className="size-7 text-[11px]" />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate">{w.label}</span>
        {w.ownerName && w.ownerName !== w.label && <span className="block truncate text-[11px] text-foreground-subtle">{w.ownerName}</span>}
      </span>
      {switching === w.id ? (
        <Loader2 className="size-3.5 shrink-0 animate-spin text-foreground-subtle" />
      ) : w.isCurrent ? (
        <Check className="size-3.5 shrink-0 text-accent" />
      ) : null}
    </DropdownMenuItem>
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="group mx-2 mb-3 flex items-center gap-2.5 rounded-[var(--radius-lg)] p-1.5 pr-2.5 text-left transition-[background-color,transform,scale] duration-200 hover:bg-overlay-hover active:scale-[0.98] data-[state=open]:bg-overlay-hover">
            <Monogram name={look.shortName || currentLabel} color={look.color} logo={look.logo} shape="tile" className="size-9 text-[13px]" />
            <span className="min-w-0 flex-1 leading-tight">
              {/* Until the account loads, quiet bars: not "Docket" and
                  "Canvas not connected", which flashed on slow wifi. */}
              {!me ? (
                <>
                  <span className="block h-3.5 w-24 animate-pulse rounded-full bg-overlay-hover" />
                  <span className="mt-1.5 block h-2.5 w-28 animate-pulse rounded-full bg-overlay-hover" />
                </>
              ) : (<>
              <span className="block truncate text-[14px] font-semibold tracking-[-0.01em] text-foreground">{currentLabel}</span>
              <span className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-foreground-subtle">
                {viewer ? (
                  <>
                    <Users className="size-3 shrink-0" />
                    <span className="truncate">Shared with you</span>
                  </>
                ) : (
                  <>
                    <span className={cn("size-1.5 shrink-0 rounded-full", needsFix ? "bg-warning" : canvasHost ? "bg-success" : "bg-foreground-subtle/50")} />
                    <span className="truncate">{needsFix ? "Canvas needs a quick fix" : canvasHost ?? "Canvas not connected"}</span>
                  </>
                )}
              </span>
              </>)}
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-foreground-subtle transition-colors group-hover:text-foreground-muted" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Your workspaces</DropdownMenuLabel>
          {workspaces.map(row)}
          {shared.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Shared with you</DropdownMenuLabel>
              {shared.map(row)}
            </>
          )}
          <DropdownMenuSeparator />
          {current && !viewer && (
            <DropdownMenuItem onClick={() => setEditing(current)}>
              <Palette className="size-3.5" /> Customize workspace
            </DropdownMenuItem>
          )}
          {!viewer && (
            <DropdownMenuItem onClick={() => setCreateOpen(true)}>
              <Plus className="size-3.5" /> Add workspace
            </DropdownMenuItem>
          )}
          {viewer && (
            <DropdownMenuItem onClick={() => switchTo(viewer.id)}>
              <ArrowLeft className="size-3.5" /> Back to my workspace
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
      <WorkspaceDialog workspace={editing} open={Boolean(editing)} onOpenChange={(v) => !v && setEditing(null)} />
    </>
  );
}
