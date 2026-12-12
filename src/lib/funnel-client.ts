"use client";
import type { FunnelStep } from "@/lib/account-state";

/* Records a Canvas-connect step for the funnel (Admin > Health). Fire and
   forget, once per step per page load; the server keeps only the first time. */
const sent = new Set<string>();
export function funnel(step: FunnelStep, reason?: string) {
  const key = reason ? `${step}:${reason}` : step;
  if (typeof window === "undefined" || sent.has(key)) return;
  sent.add(key);
  const body = JSON.stringify({ steps: [step], ...(reason ? { reason } : {}), touch: navigator.maxTouchPoints || 0 });
  void fetch("/api/funnel", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}
