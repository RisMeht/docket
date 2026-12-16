"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, CheckCheck, Copy, Layers, ListChecks, NotebookPen } from "@/components/icons";
import { parseCards } from "@/lib/flashcards";
import { cn } from "@/lib/utils";

/** Hands notes to the flashcards page (too long for a link). */
export const FLASH_DRAFT_KEY = "docket-flash-draft";

/**
 * Notes for an assignment or task, written like a note app, not a form
 * field: a roomy editor, checklist lines you can tick (lines starting with
 * "[ ]" or "[x]"), a saved indicator, and one tap to turn the notes into
 * flashcards. Saving is the caller's job (it already debounces).
 */
export function RichNotes({ value, onChange, onBlur, saved, placeholder, title }: { value: string; onChange: (v: string) => void; onBlur?: () => void; saved: boolean; placeholder: string; title: string }) {
  const router = useRouter();
  const lines = value.split("\n");
  const checks = useMemo(() => lines.map((l, i) => ({ i, m: /^\s*\[( |x|X)\]\s?(.*)$/.exec(l) })).filter((x) => x.m), [lines]);
  const done = checks.filter((c) => c.m![1] !== " ").length;
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  const cards = useMemo(() => parseCards(value).length, [value]);

  const toggle = (i: number) => {
    const next = [...lines];
    next[i] = next[i]!.replace(/^(\s*)\[( |x|X)\]/, (_, sp, c) => `${sp}[${c === " " ? "x" : " "}]`);
    onChange(next.join("\n"));
  };
  const addCheck = () => onChange(`${value}${value && !value.endsWith("\n") ? "\n" : ""}[ ] `);
  const toFlashcards = () => {
    try {
      sessionStorage.setItem(FLASH_DRAFT_KEY, JSON.stringify({ title, text: value }));
    } catch {}
    router.push("/flashcards?draft=1");
  };

  return (
    <div className="flex flex-col gap-3">
      {checks.length > 0 && (
        <div className="glass-control rounded-[16px] p-2">
          <p className="flex items-center justify-between px-2 pb-1 pt-0.5 text-[12px] font-semibold text-foreground-muted">
            <span className="flex items-center gap-1.5"><ListChecks className="size-3.5" /> Checklist</span>
            <span className="tabular-nums">{done}/{checks.length}</span>
          </p>
          <ul className="flex flex-col">
            {checks.map(({ i, m }) => {
              const on = m![1] !== " ";
              return (
                <li key={i}>
                  <button type="button" onClick={() => toggle(i)} className="hover-surface flex w-full items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left">
                    <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-[6px] border transition-colors duration-200", on ? "border-transparent bg-success text-white" : "border-border-strong")}>
                      {on && <Check className="size-3" weight="bold" />}
                    </span>
                    <span className={cn("min-w-0 flex-1 text-[14px] transition-colors", on ? "text-foreground-subtle line-through" : "text-foreground")}>{m![2] || "Untitled step"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <label className="glass-field flex min-h-[220px] flex-col rounded-[18px] px-4 py-3.5">
        <span className="sr-only">Notes</span>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          className="field-sizing-content min-h-[180px] w-full flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-foreground outline-none placeholder:text-foreground-subtle"
        />
      </label>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={addCheck} className="glass-control flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-foreground"><CheckCheck className="size-3.5" /> Add a checklist item</button>
        {/* Only once there's something to use them on (3.25.7): two
            disabled buttons under empty notes were just noise. */}
        <AnimatePresence initial={false}>
          {value.trim() && (
            <motion.span key="tools" className="flex items-center gap-1.5" initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -4 }} transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}>
              <button type="button" onClick={toFlashcards} className="glass-control flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-foreground"><Layers className="size-3.5" /> Make flashcards{cards ? ` (${cards})` : ""}</button>
              <button type="button" onClick={() => { void navigator.clipboard?.writeText(value).then(() => toast.success("Notes copied")); }} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-foreground-muted hover:bg-overlay-hover hover:text-foreground"><Copy className="size-3.5" /> Copy</button>
            </motion.span>
          )}
        </AnimatePresence>
        <span className="ml-auto flex items-center gap-1.5 text-[12px] text-foreground-subtle">
          <NotebookPen className="size-3.5" />
          {words ? `${words} ${words === 1 ? "word" : "words"} · ` : ""}{saved ? "Saved" : "Saving…"}
        </span>
      </div>
    </div>
  );
}
