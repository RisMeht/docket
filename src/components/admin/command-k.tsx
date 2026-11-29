"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, CornerDownLeft, SquarePen } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAnalytics } from "@/components/admin/data";
import { Initials } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

type Item = { id: string; label: string; hint: string; run: () => void; user?: string };

/** ⌘K: jump to any section or student, or start an action. */
export function CommandK({ open, onOpenChange, sections, go, openUser, newMessage, newBroadcast }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  sections: { id: string; label: string }[];
  go: (id: string) => void;
  openUser: (id: string) => void;
  newMessage: () => void;
  newBroadcast: () => void;
}) {
  const [q, setQ] = useState("");
  // Students load only once search is opened (and come from the shared cache after).
  const { data } = useAnalytics(open);
  const users = useMemo(() => data?.users ?? [], [data]);
  const [i, setI] = useState(0);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
      if (e.key === "Escape" && open) onOpenChange(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const items = useMemo<Item[]>(() => {
    const needle = q.trim().toLowerCase();
    const actions: Item[] = [
      { id: "a-msg", label: "New message", hint: "Action", run: newMessage },
      { id: "a-bc", label: "New broadcast", hint: "Action", run: newBroadcast },
    ];
    const secs: Item[] = sections.map((s) => ({ id: `s-${s.id}`, label: s.label, hint: "Go to", run: () => go(s.id) }));
    const people: Item[] = users.map((u) => ({ id: `u-${u.id}`, label: u.name, hint: u.email, user: u.name, run: () => openUser(u.id) }));
    const all = [...actions, ...secs, ...people];
    if (!needle) return [...actions, ...secs, ...people.slice(0, 5)];
    return all.filter((x) => (x.label + " " + x.hint).toLowerCase().includes(needle)).slice(0, 12);
  }, [q, sections, users, go, openUser, newMessage, newBroadcast]);

  function run(item: Item | undefined) {
    if (!item) return;
    item.run();
    onOpenChange(false);
    setQ("");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setQ(""); }}>
      <DialogContent showClose={false} className="admin-root top-[max(10vh,calc(env(safe-area-inset-top)+12px))] max-w-[560px] translate-y-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Search the admin</DialogTitle>
        <label className="flex items-center gap-3 border-b border-[var(--admin-line)] px-4 py-3.5">
          <Search className="size-5 shrink-0 text-foreground-subtle" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setI(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setI((n) => Math.min(n + 1, items.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setI((n) => Math.max(n - 1, 0));
              } else if (e.key === "Enter") run(items[i]);
            }}
            enterKeyHint="go"
            placeholder="Find a student, a page or an action"
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-foreground-subtle"
          />
          <kbd className="hidden rounded-[6px] bg-overlay-hover px-1.5 py-0.5 text-[11px] text-foreground-subtle sm:block">esc</kbd>
        </label>
        <ul className="max-h-[min(52dvh,440px)] overflow-y-auto overscroll-contain p-1.5">
          {items.map((item, n) => (
            <li key={item.id}>
              <button onMouseMove={() => setI(n)} onClick={() => run(item)} className={cn("flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 py-1.5 text-left", n === i && "bg-accent-soft")}>
                {item.user ? <Initials name={item.user} className="size-7 text-[11px]" /> : <span className="grid size-7 shrink-0 place-items-center rounded-full bg-overlay-hover text-foreground-muted">{item.hint === "Action" ? <SquarePen className="size-3.5" /> : <CornerDownLeft className="size-3.5" />}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-foreground">{item.label}</span>
                  <span className="block truncate text-[12px] text-foreground-muted">{item.hint}</span>
                </span>
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-foreground-muted">Nothing matches that.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
