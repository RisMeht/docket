"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ExternalLink, Link2, Plus, X } from "@/components/icons";
import { CALM_EASE, MOTION } from "@/lib/motion";
import { MAX_LINKS, linkHost, linkLabel, parseLinkInput, type TaskLink } from "@/lib/task-links";
import { cn } from "@/lib/utils";

const newId = () => Math.random().toString(36).slice(2, 10);

/** Links on a task: each opens in a new tab, with its name (or where it
 * goes) and the site under it. Paste a link to add one, optionally with a
 * name in front ("Rubric docs.google.com/..."). Used by quick add and the
 * task window, so both feel the same. */
export function LinksEditor({ links, onChange, autoFocus = false, compact = false }: { links: TaskLink[]; onChange: (next: TaskLink[]) => void; autoFocus?: boolean; compact?: boolean }) {
  const [draft, setDraft] = useState("");
  const full = links.length >= MAX_LINKS;

  function add() {
    const text = draft.trim();
    if (!text) return;
    const parsed = parseLinkInput(text);
    if (!parsed) return void toast.error("That doesn't look like a link");
    if (links.some((l) => l.url === parsed.url)) {
      setDraft("");
      return;
    }
    onChange([...links, { id: newId(), url: parsed.url, title: parsed.title }]);
    setDraft("");
  }

  return (
    <div className="flex flex-col">
      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {links.map((l) => (
            <motion.li
              key={l.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
              className="overflow-hidden"
            >
              <div className="group flex items-center gap-1 rounded-[12px] pr-1 transition-colors hover:bg-overlay-hover">
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn("flex min-w-0 flex-1 items-center gap-2.5 rounded-[12px] px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-accent/40", compact ? "py-1" : "py-1.5")}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft text-accent">
                    <Link2 className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-foreground">{linkLabel(l)}</span>
                    <span className="block truncate text-[12px] text-foreground-subtle">{linkHost(l.url)}</span>
                  </span>
                  <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:hidden" />
                </a>
                <button
                  type="button"
                  onClick={() => onChange(links.filter((x) => x.id !== l.id))}
                  aria-label={`Remove ${linkLabel(l)}`}
                  className="flex size-7 shrink-0 items-center justify-center rounded-full text-foreground-subtle opacity-0 transition-opacity hover:text-danger focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {!full && (
        <div className="flex items-center gap-2.5 rounded-[12px] px-1.5">
          <Plus className="size-4 shrink-0 text-foreground-subtle" />
          <input
            autoFocus={autoFocus}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                add();
              }
            }}
            onBlur={() => draft.trim() && parseLinkInput(draft) && add()}
            inputMode="url"
            placeholder={links.length ? "Add another link" : "Paste a link, or a name then a link"}
            aria-label="Add a link"
            className="h-10 min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-foreground-subtle"
          />
        </div>
      )}
    </div>
  );
}
