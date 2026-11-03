"use client";

import { ExternalLink, Wrench } from "@/components/icons";
import { useCanvas } from "@/lib/use-canvas";

/*
 * Apps a teacher adds to a class's Canvas menu (Zoom, Gradescope, Studio,
 * a textbook). They run inside Canvas, so each one opens there.
 */
type CanvasTab = { id: string; label: string; type: "internal" | "external"; hidden?: boolean; html_url?: string; full_url?: string; position?: number };

export function useClassTools(courseCanvasId: string | undefined) {
  const { data } = useCanvas<CanvasTab[]>(courseCanvasId ? `/courses/${courseCanvasId}/tabs` : null);
  return (data ?? []).filter((t) => t.type === "external" && !t.hidden && (t.full_url || t.html_url)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

export function ClassTools({ tools, color }: { tools: CanvasTab[]; color: string }) {
  if (!tools.length) return null;
  return (
    <section aria-label="Class tools" className="flex flex-col gap-2.5">
      <h3 className="glass-text self-start rounded-full px-3 py-1 text-[12px] font-semibold text-foreground-muted">Class tools</h3>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {tools.map((t) => (
          <a key={t.id} href={t.full_url ?? t.html_url} target="_blank" rel="noopener noreferrer" className="glass flex items-center gap-3 rounded-[var(--radius-xl)] p-4 transition-[filter] hover:brightness-[1.03]">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px]" style={{ color }}>
              <Wrench className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-foreground">{t.label}</span>
              <span className="block text-[12px] text-foreground-subtle">Opens in Canvas</span>
            </span>
            <ExternalLink className="size-3.5 shrink-0 text-foreground-subtle" />
          </a>
        ))}
      </div>
    </section>
  );
}
