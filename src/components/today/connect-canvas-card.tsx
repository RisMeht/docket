"use client";

import { useEffect, useSyncExternalStore } from "react";
import { ArrowRight, Lock } from "@/components/icons";
import { SAMPLE_WORK } from "@/lib/auth-preview";
import { openCanvasConnect } from "@/lib/canvas/connect-store";
import { funnel } from "@/lib/funnel-client";
import { useBannerTurn } from "@/lib/today-banners";

const noSubscribe = () => () => {};
const DAY_LABEL = ["Today", "Tomorrow", "In 2 days", "In 3 days"];
const readLater = () => { try { return localStorage.getItem("docket-connect-later") === "1"; } catch { return false; } };

/**
 * Today for a student without Canvas: never a blank or a false "all clear".
 * One full-width card with the one thing to do, and a preview of what Today
 * looks like once classes come in (sample work, marked as a preview).
 */
export function ConnectCanvasCard() {
  const later = useSyncExternalStore(noSubscribe, readLater, () => false);
  useBannerTurn("connect", true);
  useEffect(() => { funnel("demo_seen"); }, []);
  function connect() {
    funnel("connect_card_clicked");
    try { localStorage.removeItem("docket-connect-later"); } catch { /* fine */ }
    openCanvasConnect({ why: "connect" });
  }
  return (
    <section aria-labelledby="connect-canvas-title" className="glass mb-4 mt-3 grid gap-5 rounded-[26px] p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-center">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-accent">{later ? "Finish on a computer, or here" : "One step left"}</p>
        <h2 id="connect-canvas-title" className="mt-1 text-balance text-[24px] font-semibold leading-[1.15] tracking-[-0.025em] text-foreground">Connect Canvas to fill your planner <span className="whitespace-nowrap text-foreground-muted">(1 min)</span></h2>
        <p className="mt-2 max-w-[34rem] text-pretty text-[15px] leading-snug text-foreground-muted">Every class, due date, missing assignment and grade lands here by itself, and stays up to date.</p>
        <button type="button" onClick={connect} className="glass-tint mt-4 inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold text-accent-foreground transition-[scale] active:scale-[0.97]">
          Connect Canvas <ArrowRight className="size-4" />
        </button>
        <p className="mt-3 flex items-start gap-1.5 text-[13px] text-foreground-muted"><Lock className="mt-0.5 size-3.5 shrink-0" />Docket never sees your Canvas password.</p>
      </div>
      <div aria-label="Preview of Today with Canvas connected" className="relative rounded-[20px] border border-border/60 bg-surface/60 p-3.5">
        <span className="absolute right-3 top-3 rounded-full bg-overlay-hover px-2 py-0.5 text-[11px] font-semibold text-foreground-muted">Preview</span>
        <p className="text-[12px] font-semibold text-foreground-muted">Up next</p>
        <ul className="mt-2 flex flex-col gap-2" aria-hidden>
          {SAMPLE_WORK.map((w) => (
            <li key={w.title} className="flex items-center gap-2.5">
              <span className="size-4 shrink-0 rounded-full border-[1.5px] border-foreground-subtle" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14px] font-medium text-foreground">{w.title}</b>
                <small className="flex items-center gap-1.5 text-[12px] text-foreground-muted"><span className="size-1.5 rounded-full" style={{ background: w.color }} />{w.course} · {DAY_LABEL[w.days] ?? `In ${w.days} days`}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
