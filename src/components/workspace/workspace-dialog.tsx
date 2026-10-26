"use client";
import { CALM_EASE, MOTION } from "@/lib/motion";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { mutate as revalidate } from "swr";
import { Check, ImagePlus, Loader2, Lock, Trash2, UserPlus, X } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Monogram, defaultColorFor, initialsOf } from "@/components/app-shell/monogram";
import { SCENES, useTheme, type Scene } from "@/components/theme-provider";
import { useWorkspaceMembers, useWorkspaces, type WorkspaceDTO } from "@/lib/hooks";
import { WORKSPACE_COLORS, LOGO_MAX_CHARS, type WorkspaceAppearance } from "@/lib/workspace-appearance";
import { WS_SCENE_KEY } from "@/components/workspace/switch";
import { cn } from "@/lib/utils";

const EASE = CALM_EASE;

/** Squares and shrinks an uploaded image to a 256px WebP data URL. */
async function toLogo(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Pick an image file");
  if (file.size > 12 * 1024 * 1024) throw new Error("That image is over 12 MB");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Couldn't read that image"));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    for (const [size, q] of [[256, 0.86], [192, 0.8], [128, 0.75]] as const) {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Couldn't read that image");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
      let out = c.toDataURL("image/webp", q);
      if (!out.startsWith("data:image/webp")) out = c.toDataURL("image/png");
      if (out.length <= LOGO_MAX_CHARS) return out;
    }
    throw new Error("That image is too detailed. Try a simpler one.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border/60 px-6 py-5 first:border-t-0">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-foreground">{title}</h3>
        {hint && <p className="text-[12px] text-foreground-subtle">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function MembersSection({ workspace, enabled }: { workspace: WorkspaceDTO; enabled: boolean }) {
  const { members, mutate } = useWorkspaceMembers(enabled ? workspace.id : null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function invite() {
    setBusy(true);
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't share it");
      setEmail("");
      await mutate();
      toast.success(`Shared with ${data.member.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't share it");
    } finally {
      setBusy(false);
    }
  }

  async function remove(memberId: string) {
    const res = await fetch(`/api/workspaces/${workspace.id}/members?memberId=${encodeURIComponent(memberId)}`, { method: "DELETE" });
    if (!res.ok) return toast.error("Couldn't remove them");
    await mutate();
  }

  if (!enabled) {
    return (
      <div className="flex items-start gap-3 rounded-[14px] bg-overlay-hover px-4 py-3.5">
        <Lock className="mt-0.5 size-4 shrink-0 text-foreground-subtle" />
        <p className="text-[13px] leading-relaxed text-foreground-muted">
          Sharing is almost ready. It switches on after a quick server update, and then you can invite people here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (email.trim()) invite();
        }}
      >
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their Docket email" className="h-9 flex-1" />
        <Button type="submit" size="sm" className="h-9" disabled={!email.trim() || busy}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <UserPlus className="size-3.5" />}
          Invite
        </Button>
      </form>
      <p className="text-[12px] leading-relaxed text-foreground-subtle">
        They&apos;ll see this workspace in their switcher. They can read everything and add their own tasks and notes, but can&apos;t turn
        anything in, comment, or change settings.
      </p>
      <AnimatePresence initial={false}>
        {members.map((m) => (
          <motion.div
            key={m.id}
            layout
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: MOTION.content / 1000, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-3 py-1.5">
              <Monogram name={m.name} className="size-8 text-[11px]" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-[14px] font-medium text-foreground">{m.name}</p>
                {m.email && <p className="truncate text-[12px] text-foreground-subtle">{m.email}</p>}
              </div>
              <span className="text-[12px] text-foreground-subtle">Can view</span>
              <button
                onClick={() => remove(m.id)}
                className="flex size-7 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-danger"
                aria-label={`Remove ${m.name}`}
              >
                <X className="size-3.5" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/**
 * Everything about one workspace on a single sheet: a live preview up top,
 * then name, color, logo, theme, sharing, and deleting.
 */
export function WorkspaceDialog({ workspace, open, onOpenChange }: { workspace: WorkspaceDTO | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { mutate, sharingEnabled } = useWorkspaces();
  const { scene: activeScene, setScene } = useTheme();
  const [label, setLabel] = useState("");
  const [look, setLook] = useState<WorkspaceAppearance>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Load the workspace's saved values each time the sheet opens.
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!open) {
      openedFor.current = null;
      return;
    }
    if (!workspace || openedFor.current === workspace.id) return;
    openedFor.current = workspace.id;
    setLabel(workspace.label);
    setLook(workspace.appearance ?? {});
    setConfirmDelete("");
  }, [open, workspace]);

  if (!workspace) return null;
  const color = look.color ?? defaultColorFor(label || workspace.label);
  const dirty =
    label.trim() !== workspace.label ||
    (look.color ?? null) !== (workspace.appearance?.color ?? null) ||
    (look.logo ?? null) !== (workspace.appearance?.logo ?? null) ||
    (look.scene ?? null) !== (workspace.appearance?.scene ?? null) ||
    (look.shortName ?? null) !== (workspace.appearance?.shortName ?? null);

  async function pickFile(file: File | undefined) {
    if (!file) return;
    try {
      const logo = await toLogo(file);
      setLook((l) => ({ ...l, logo }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't use that image");
    }
  }

  async function save() {
    if (!workspace) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: label.trim() || workspace.label,
          appearance: { color: look.color ?? null, logo: look.logo ?? null, scene: look.scene ?? null, shortName: look.shortName ?? null },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't save");
      await Promise.all([mutate(), workspace.isCurrent ? revalidate("/api/auth/me") : null]);
      if (workspace.isCurrent && look.scene && look.scene !== activeScene) {
        setScene(look.scene as Scene);
        try {
          localStorage.setItem(WS_SCENE_KEY, workspace.id);
        } catch {}
      }
      toast.success("Workspace updated");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!workspace) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't delete it");
      await mutate();
      toast.success(`Deleted ${workspace.label}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete it");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px] overflow-hidden p-0">
        <div className="max-h-[min(76dvh,720px)] overflow-y-auto overscroll-contain">
        {/* Preview: the tile sits on a wash of its own colour. */}
        <div
          className="relative overflow-hidden px-6 pb-6 pt-8"
          style={{ background: `radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, ${color} 22%, transparent), transparent 70%)` }}
        >
          <div className="flex items-center gap-4">
            <motion.div key={look.logo ? "logo" : color} initial={{ scale: 0.85, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: MOTION.content / 1000, ease: EASE }}>
              <Monogram name={look.shortName || label || workspace.label} color={color} logo={look.logo} shape="tile" className="size-16 text-[24px] shadow-[0_14px_30px_-12px_rgba(0,0,0,0.45)]" />
            </motion.div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-[24px] font-semibold tracking-[-0.03em]">{label || workspace.label}</DialogTitle>
              <DialogDescription className="mt-0.5 text-[13px]">
                {workspace.canvasConnected ? "Connected to Canvas" : "Canvas not connected"}
                {workspace.isCurrent ? " · You're here" : ""}
              </DialogDescription>
            </div>
          </div>
        </div>

        <Section title="Name">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder="Workspace name" />
        </Section>

        <Section title="Short name" hint="Used on the workspace tile">
          <Input value={look.shortName ?? ""} onChange={(e) => setLook((l) => ({ ...l, shortName: e.target.value.trimStart().toUpperCase().slice(0, 12) || undefined }))} maxLength={12} placeholder="For example, AP Bio" />
        </Section>

        <Section title="Color">
          <div className="flex flex-wrap gap-2.5">
            {WORKSPACE_COLORS.map((c) => {
              const on = color.toLowerCase() === c.id.toLowerCase();
              return (
                <button
                  key={c.id}
                  onClick={() => setLook((l) => ({ ...l, color: c.id }))}
                  aria-label={c.name}
                  title={c.name}
                  className={cn("relative size-8 rounded-full transition-transform duration-200 hover:scale-110 active:scale-95", on && "scale-110")}
                  style={{ background: `linear-gradient(160deg, ${c.from}, ${c.to})`, boxShadow: on ? `0 0 0 2px var(--background), 0 0 0 4px ${c.to}` : "inset 0 1px 0 rgba(255,255,255,0.4)" }}
                >
                  {on && <Check className="absolute inset-0 m-auto size-3.5 text-white" strokeWidth={3} />}
                </button>
              );
            })}
            <label
              title="Any color"
              className="relative flex size-8 cursor-pointer items-center justify-center overflow-hidden rounded-full transition-transform duration-200 hover:scale-110"
              style={{ background: "conic-gradient(from 0deg, #ff5f6d, #ffc371, #7ee8a2, #5ec8ff, #9b8cff, #ff5f6d)" }}
            >
              <span className="size-3.5 rounded-full bg-white/90" />
              <input
                type="color"
                value={color.startsWith("#") ? color : "#3b6fe0"}
                onChange={(e) => setLook((l) => ({ ...l, color: e.target.value }))}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
        </Section>

        <Section title="Logo" hint="Square images look best">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              pickFile(e.dataTransfer.files[0]);
            }}
            className={cn(
              "flex items-center gap-4 rounded-[16px] border border-dashed p-3 transition-colors",
              dragOver ? "border-accent bg-accent/5" : "border-border"
            )}
          >
            <Monogram name={label || workspace.label} color={color} logo={look.logo} shape="tile" className="size-12 text-[16px]" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-foreground">{look.logo ? "Your logo" : `Showing ${initialsOf(label || workspace.label)}`}</p>
              <p className="text-[12px] text-foreground-subtle">Drop an image here or upload one</p>
            </div>
            {look.logo && (
              <Button size="sm" variant="ghost" onClick={() => setLook((l) => ({ ...l, logo: undefined }))}>
                Remove
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="size-3.5" /> Upload
            </Button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickFile(e.target.files?.[0] ?? undefined)} />
          </div>
        </Section>

        <Section title="Theme" hint="Switches when you open this workspace">
          <div className="flex flex-wrap gap-1.5">
            {[{ id: "", label: "Keep mine" }, ...SCENES].map((s) => {
              const on = (look.scene ?? "") === s.id;
              return (
                <button
                  key={s.id || "none"}
                  onClick={() => setLook((l) => ({ ...l, scene: s.id || undefined }))}
                  className={cn(
                    "h-8 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200",
                    on ? "bg-foreground text-background" : "bg-overlay-hover text-foreground-muted hover:text-foreground"
                  )}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="Sharing" hint={sharingEnabled ? undefined : "Coming soon"}>
          <MembersSection workspace={workspace} enabled={sharingEnabled} />
        </Section>

        {workspace.deletable && (
          <Section title="Delete workspace">
            {workspace.isCurrent ? (
              <p className="text-[13px] text-foreground-muted">Switch to another workspace first, then you can delete this one.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                <p className="text-[13px] leading-relaxed text-foreground-muted">
                  This removes its Canvas connection, classes, tasks and notes for good. Type <b className="text-foreground">{workspace.label}</b> to confirm.
                </p>
                <div className="flex gap-2">
                  <Input value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} placeholder={workspace.label} className="h-9 flex-1" />
                  <Button size="sm" variant="danger" className="h-9" disabled={confirmDelete.trim() !== workspace.label || deleting} onClick={remove}>
                    {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </Section>
        )}

        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border/60 px-6 py-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!dirty || saving || !label.trim()}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
