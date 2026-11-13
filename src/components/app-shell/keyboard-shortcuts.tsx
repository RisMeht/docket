"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useUiEvent } from "@/lib/ui-bus";
import { SHORTCUT_GROUPS, isTyping } from "@/lib/shortcuts";

/** "⌘" on a Mac or iPad, "Ctrl" everywhere else (Chromebooks, Windows). */
export function useModKey(): string {
  const [mod, setMod] = useState("⌘");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the platform is only known in the browser
    if (!/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) setMod("Ctrl");
  }, []);
  return mod;
}

/** The search shortcut, written the way this device spells it. */
export function SearchKey({ className }: { className?: string }) {
  const mod = useModKey();
  return <kbd className={className}>{mod === "⌘" ? "⌘K" : "Ctrl K"}</kbd>;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="flex min-w-[22px] items-center justify-center rounded-[6px] border border-border-strong bg-surface-2 px-1.5 py-1 text-[11px] font-medium text-foreground">
      {children}
    </kbd>
  );
}

/** The list of shortcuts. Opens with ?, from the account menu, Settings, More or search. */
export function KeyboardShortcutsDialog() {
  const [open, setOpen] = useState(false);
  const mod = useModKey();
  useUiEvent("shortcuts", () => setOpen(true));

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isTyping(e.target)) return;
      if (e.key === "?" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Press ? any time to see this again. For Go to, press G and then the letter.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-[12px] font-semibold text-foreground-subtle">{group.title}</h3>
              <div className={group.title === "Go to" ? "grid gap-x-6 gap-y-1.5 sm:grid-cols-2" : "flex flex-col gap-1.5"}>
                {group.items.map((item) => (
                  <div key={item.keys.join("") + item.label} className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-foreground-muted">{item.label}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k, i) => k === "or" ? <span key={i} className="px-0.5 text-[12px] text-foreground-subtle">or</span> : <Kbd key={i}>{k === "⌘" ? mod : k}</Kbd>)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
