"use client";

import { useEffect } from "react";
import { DateTime } from "luxon";
import { PageHeading } from "@/components/page-heading";
import { Sparkles } from "@/components/icons";
import { BUILD, RELEASES, VERSION } from "@/lib/changelog";
import { markUpdatesSeen } from "@/lib/use-unseen-update";
import { openUi } from "@/lib/ui-bus";

/** Everything that changed in Docket, newest first. The list lives in
 * src/lib/changelog.ts. */
export default function UpdatesPage() {
  useEffect(() => markUpdatesSeen(), []);
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 p-4 md:p-6">
      <PageHeading
        eyebrow={`Version ${VERSION}${BUILD !== "dev" ? ` · build ${BUILD}` : ""}`}
        title="What's new"
        subtitle="Every change to Docket, newest first."
        actions={
          <button onClick={() => openUi("bug-report")} className="glass-control h-9 rounded-full px-4 text-[13px] font-semibold text-foreground">
            Report a bug or request
          </button>
        }
      />
      <ol className="flex flex-col gap-4">
        {RELEASES.map((r, i) => (
          <li key={r.version} className="glass relative rounded-[var(--radius-xl)] p-5 sm:p-6" style={{ position: "relative" }}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-bold tabular-nums text-accent">v{r.version}</span>
              {i === 0 && (
                <span className="flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[12px] font-semibold text-success">
                  <Sparkles className="size-3" /> Latest
                </span>
              )}
              <span className="text-[12.5px] text-foreground-subtle">{DateTime.fromISO(r.date).toFormat("LLLL d, yyyy")}</span>
            </div>
            <h2 className="mt-3 text-[19px] font-semibold tracking-[-0.02em] text-foreground">{r.title}</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {r.items.map((item) => (
                <li key={item} className="flex gap-2.5 text-[14px] leading-relaxed text-foreground-muted">
                  <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-accent/60" />
                  {item}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
