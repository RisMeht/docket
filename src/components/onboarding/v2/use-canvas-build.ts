"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/marketing-analytics";
import { fetchBuildProgress, watchBuild, type BuildProgress } from "@/lib/canvas/build-watch";
import { startCanvasImport } from "@/lib/canvas/import-runner";

/** The save itself answers in a second or two; past this it has failed. */
const SAVE_TIMEOUT_MS = 30_000;

/*
 * One Canvas connect plus its first sync, shared by onboarding and
 * Settings > Connections. `run` starts a connect; from that moment the
 * first sync is watched (classes first, then assignments) until it's done,
 * or 25 seconds pass: then it finishes with whatever arrived and keeps
 * syncing in the background, or fails with a friendly error.
 */

export type BuildVia = "feed" | "token" | "extension" | "bookmark";
export interface BuildJob { via: BuildVia; state: "running" | "done"; classes: number; assignments: number }

export function useCanvasBuild({ onStart, onFail }: { onStart?: () => void; onFail?: (message: string) => void } = {}) {
  const [job, setJob] = useState<BuildJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<BuildProgress | null>(null);
  const [outcome, setOutcome] = useState<{ partial: boolean } | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const jobRef = useRef<BuildJob | null>(null);
  const runId = useRef(0);
  const cancelRef = useRef<(() => void) | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const cb = useRef({ onStart, onFail });
  useEffect(() => { cb.current = { onStart, onFail }; });

  const fail = useCallback((message: string) => {
    runId.current++;
    stopRef.current?.();
    stopRef.current = null;
    cancelRef.current?.();
    cancelRef.current = null;
    jobRef.current = null;
    setJob(null);
    setOutcome(null);
    setProgress(null);
    setStartedAt(0);
    setError(message);
    cb.current.onFail?.(message);
  }, []);

  /** `cancel` stops an extension connect still waiting in Canvas. */
  const run = useCallback(async (via: BuildVia, request: () => Promise<Response>, cancel?: () => void) => {
    const id = ++runId.current;
    stopRef.current?.();
    cancelRef.current = cancel ?? null;
    const j: BuildJob = { via, state: "running", classes: 0, assignments: 0 };
    jobRef.current = j;
    setJob(j);
    setError(null);
    setOutcome(null);
    setProgress(null);
    setStartedAt(Date.now());
    if (via !== "extension") track("canvas_connect_started", { method: via });
    cb.current.onStart?.();
    try {
      const res = await Promise.race([
        request(),
        new Promise<Response>((resolve) => setTimeout(() => resolve(new Response(JSON.stringify({ error: "Canvas is taking too long to answer. Try again in a minute." }), { status: 504 })), SAVE_TIMEOUT_MS)),
      ]);
      const data = (await res.json().catch(() => ({}))) as { error?: string; coursesFound?: number; assignmentsFound?: number; sync?: { assignmentsFound?: number } | null };
      if (id !== runId.current) return;
      if (!res.ok) throw new Error(data.error ?? "Couldn't connect to Canvas.");
      const done: BuildJob = { via, state: "done", classes: Number(data.coursesFound ?? 0), assignments: Number(data.assignmentsFound ?? data.sync?.assignmentsFound ?? 0) };
      jobRef.current = done;
      cancelRef.current = null;
      setJob(done);
      track("canvas_connect_success", { method: via });
      // A key was saved: bring the classes in a few at a time (the feed
      // brings its own; an extension push just finds nothing to import).
      if (via !== "feed") startCanvasImport();
    } catch (err) {
      if (id !== runId.current) return;
      fail(err instanceof Error ? err.message : "Couldn't connect to Canvas.");
    }
  }, [fail]);

  // Watch the first sync from the moment a connect starts.
  useEffect(() => {
    if (!startedAt) return;
    const stop = watchBuild({
      poll: fetchBuildProgress,
      isConnected: () => jobRef.current?.state === "done",
      onProgress: setProgress,
      onOutcome: (o) => {
        if (o.kind === "ready") { cancelRef.current = null; setOutcome({ partial: o.partial }); }
        else fail(o.message);
      },
    });
    stopRef.current = stop;
    return stop;
  }, [startedAt, fail]);

  // Leaving the page mid-connect: stop asking Canvas.
  useEffect(() => () => { stopRef.current?.(); }, []);

  const reset = useCallback(() => {
    runId.current++;
    stopRef.current?.();
    jobRef.current = null;
    setJob(null);
    setOutcome(null);
    setProgress(null);
    setStartedAt(0);
    setError(null);
  }, []);

  return { job, error, setError, progress, outcome, startedAt, run, reset };
}
