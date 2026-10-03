"use client";

import { clearOfflineData } from "@/lib/offline-data";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronsUpDown, Plus, Check, Loader2 } from "@/components/icons";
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
import { useMe, useWorkspaces } from "@/lib/hooks";

const EMOJI_PRESETS = ["🏠", "🏫", "🎓", "📚", "💼", "🧑‍🎓", "🔬", "🎨"];

export function CreateWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [label, setLabel] = useState("");
  const [emoji, setEmoji] = useState(EMOJI_PRESETS[0]);
  const [creating, setCreating] = useState(false);

  async function create() {
    setCreating(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label, emoji }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't create that workspace");

      clearOfflineData();

      const switchRes = await fetch("/api/workspaces/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: data.id }),
      });
      if (!switchRes.ok) throw new Error("Created it, but couldn't switch to it");

      // Hard navigation, not router.push: every SWR cache in the app is
      // keyed by URL only, not by account — a client-side transition would
      // leave the previous workspace's assignments/courses/etc. cached and
      // briefly (or not so briefly) visible under the new session.
      window.location.href = "/today";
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
          <div>
            <Label className="mb-1.5 block">Name</Label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Nueva, Home" autoFocus />
          </div>
          <div>
            <Label className="mb-1.5 block">Icon</Label>
            <div className="flex flex-wrap gap-1.5">
              {EMOJI_PRESETS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={`flex size-9 items-center justify-center rounded-[var(--radius-md)] border text-[17px] transition-colors ${
                    emoji === e ? "border-accent bg-accent-soft" : "border-border-strong hover:bg-overlay-hover"
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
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

/** Initials on a neutral square (like a Notion/Linear workspace), or the
 * emoji the user picked — never a stock clipboard emoji on a blue tile. */
export function WorkspaceBadge({ label, emoji }: { label: string; emoji?: string | null }) {
  if (emoji && emoji !== "📋") {
    return <span className="flex size-[22px] shrink-0 items-center justify-center text-[15px] leading-none">{emoji}</span>;
  }
  const initials = label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span className="flex size-[22px] shrink-0 items-center justify-center rounded-[5px] bg-foreground/85 text-[10.5px] font-semibold tracking-tight text-background">
      {initials || "D"}
    </span>
  );
}

export function WorkspaceSwitcher() {
  const { data: me } = useMe();
  const { workspaces } = useWorkspaces();
  const [createOpen, setCreateOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  const currentLabel = me?.user?.workspaceLabel ?? me?.user?.name ?? "Docket";
  const currentEmoji = me?.user?.workspaceEmoji;

  async function switchTo(userId: string) {
    if (switching) return;
    setSwitching(userId);
    try {
      clearOfflineData();
      const res = await fetch("/api/workspaces/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      if (!res.ok) throw new Error("Couldn't switch workspaces");
      window.location.href = "/today";
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't switch workspaces");
      setSwitching(null);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="mx-3 mb-3 flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-overlay-hover">
            <WorkspaceBadge label={currentLabel} emoji={currentEmoji} />
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">{currentLabel}</span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-foreground-subtle" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
          {workspaces.map((w) => (
            <DropdownMenuItem
              key={w.id}
              onClick={() => !w.isCurrent && switchTo(w.id)}
              className="flex items-center gap-2.5"
            >
              <WorkspaceBadge label={w.label} emoji={w.emoji} />
              <span className="min-w-0 flex-1 truncate">{w.label}</span>
              {switching === w.id ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-foreground-subtle" />
              ) : w.isCurrent ? (
                <Check className="size-3.5 shrink-0 text-accent" />
              ) : null}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setCreateOpen(true)}>
            <Plus className="size-3.5" /> Add workspace
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
