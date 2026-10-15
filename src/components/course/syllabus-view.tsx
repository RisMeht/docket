"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, CalendarPlus } from "@/components/icons";
import { sanitizeCanvasHtml } from "@/lib/sanitize";
import { extractSyllabusDates } from "@/lib/syllabus-dates";
import { cn } from "@/lib/utils";

/** The syllabus, with every date it names turned into a one-tap task. */
export function SyllabusView({ html, courseId, color }: { html: string; courseId: string; color: string }) {
  const dates = useMemo(() => extractSyllabusDates(html), [html]);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(true);

  async function add(d: (typeof dates)[number]) {
    setAdded((s) => new Set(s).add(d.key));
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: d.label, dueAt: d.at.toISOString(), courseId }),
    }).catch(() => null);
    if (!res?.ok) {
      setAdded((s) => {
        const n = new Set(s);
        n.delete(d.key);
        return n;
      });
      toast.error("Couldn't add that. Try again.");
    } else {
      toast.success("Added to your tasks");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {dates.length > 0 && (
        <section className="glass-note rounded-[16px] p-3.5">
          <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-left">
            <span className="text-[13.5px] font-semibold text-foreground">Dates in this syllabus</span>
            <span className="text-[12px] font-semibold text-foreground-muted">{open ? "Hide" : `Show ${dates.length}`}</span>
          </button>
          {open && (
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {dates.map((d) => {
                const done = added.has(d.key);
                return (
                  <li key={d.key} className="flex items-center gap-3 rounded-[12px] bg-overlay-hover px-3 py-2">
                    <span className="flex w-12 shrink-0 flex-col items-center rounded-[10px] py-1 text-white" style={{ background: color }}>
                      <span className="text-[9.5px] font-bold uppercase leading-none tracking-wide">{d.at.toLocaleDateString(undefined, { month: "short" })}</span>
                      <span className="text-[16px] font-semibold leading-tight tabular-nums">{d.at.getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1 text-[13.5px] leading-snug text-foreground">{d.label}</span>
                    <button
                      onClick={() => void add(d)}
                      disabled={done}
                      className={cn("flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold transition-colors", done ? "bg-success-soft text-success" : "bg-accent-soft text-accent hover:brightness-95")}
                    >
                      {done ? <Check className="size-3.5" weight="bold" /> : <CalendarPlus className="size-3.5" />}
                      {done ? "Added" : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      <div className="canvas-content max-w-[68ch] text-[15px] leading-[1.75] text-foreground" dangerouslySetInnerHTML={{ __html: sanitizeCanvasHtml(html) }} />
    </div>
  );
}
