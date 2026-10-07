"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, CornerDownLeft } from "@/components/icons";
import { Initials } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import type { AdminUserRow } from "@/components/admin/data";

type Item = { id: string; label: string; hint: string; run: () => void; user?: string };

/** ⌘K: jump to any section or student, or start an action. */
export function CommandK({ open, onOpenChange, sections, users, go, openUser, newMessage, newBroadcast }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  sections: { id: string; label: string }[];
  users: AdminUserRow[];
  go: (id: string) => void;
  openUser: (id: string) => void;
  newMessage: () => void;
  newBroadcast: () => void;
}) {
  const [q, setQ] = useState("");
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
      { id: "a-bc", label: "New pop-up or banner", hint: "Action", run: newBroadcast },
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
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/35 px-4 pt-[12vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => onOpenChange(false)}>
          <motion.div
            initial={{ y: -12, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] overflow-hidden rounded-[22px] border border-border bg-surface shadow-2xl"
          >
            <label className="flex items-center gap-3 border-b border-border px-4 py-3.5">
              <Search className="size-5 text-foreground-subtle" />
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
                placeholder="Find a student, a section, or an action"
                className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-foreground-subtle"
              />
              <kbd className="rounded-md bg-overlay-hover px-1.5 py-0.5 text-[11px] text-foreground-subtle">esc</kbd>
            </label>
            <ul className="max-h-[50vh] overflow-y-auto p-1.5">
              {items.map((item, n) => (
                <li key={item.id}>
                  <button onMouseEnter={() => setI(n)} onClick={() => run(item)} className={cn("flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left", n === i && "bg-accent-soft")}>
                    {item.user ? <Initials name={item.user} className="size-7 text-[11px]" /> : <span className="flex size-7 items-center justify-center rounded-full bg-overlay-hover text-[13px] text-foreground-muted">→</span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-foreground">{item.label}</span>
                      <span className="block truncate text-[12px] text-foreground-muted">{item.hint}</span>
                    </span>
                    {n === i && <CornerDownLeft className="size-4 text-foreground-subtle" />}
                  </button>
                </li>
              ))}
              {items.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-foreground-muted">Nothing found.</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
