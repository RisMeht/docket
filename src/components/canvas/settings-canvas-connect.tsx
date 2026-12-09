"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import { CanvasConnect, type TokenOpts } from "@/components/onboarding/v2/canvas-connect";
import { SchoolStep } from "@/components/onboarding/v2/school-step";
import { PlannerAssembly, classColor } from "@/components/onboarding/v2/visuals";
import { useCanvasBuild } from "@/components/onboarding/v2/use-canvas-build";
import { CanvasConnectFields } from "@/components/canvas/canvas-connect-fields";
import { schoolSearchFor } from "@/lib/school-detect";
import { friendlyCourseName } from "@/lib/course-name";
import { fetcher, type AssignmentDTO, type CourseDTO } from "@/lib/types";
import "@/components/onboarding/v2/onboarding.css";

/*
 * Settings > Connections: the same connect ladder as onboarding. One click
 * with the extension, the Connect Docket bookmark where extensions are
 * blocked, a guided access key after that, the Calendar Feed last. Then the same
 * Building watch: classes first, then work, done in at most ~25 seconds.
 */

const noSubscribe = () => () => {};
const readPickedSchool = () => { try { return localStorage.getItem("docket-school") ?? undefined; } catch { return undefined; } };
const hostOf = (url: string | null | undefined) => (url ?? "").replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();

export function SettingsCanvasConnect({ currentBaseUrl, email, onConnected, onCancel }: {
  /** Reconnecting (an expired or ending key): skip picking the school. */
  currentBaseUrl?: string | null;
  email?: string | null;
  onConnected: () => void;
  onCancel?: () => void;
}) {
  const picked = useSyncExternalStore(noSubscribe, readPickedSchool, () => undefined);
  const guess = schoolSearchFor(picked, email ?? undefined);
  const known = hostOf(currentBaseUrl);
  const [school, setSchool] = useState<{ host: string; name: string } | null>(known ? { host: known, name: known } : null);
  const [confirmed, setConfirmed] = useState(!!known);
  const [more, setMore] = useState(false);
  const [baseUrl, setBaseUrl] = useState(known);
  const [token, setToken] = useState("");
  const [expiresOn, setExpiresOn] = useState<string | null>(null);
  const host = confirmed ? school?.host ?? "" : "";

  const build = useCanvasBuild();
  const { job, run, progress, outcome } = build;
  const connectToken = useCallback((value: string, at = host || hostOf(baseUrl), opts: TokenOpts = {}) => {
    const expires = opts.expiresOn ?? expiresOn;
    void run(opts.via ?? "token", () => fetch("/api/canvas/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ baseUrl: at, token: value, background: true, ...(expires ? { expiresOn: expires } : {}) }) }));
  }, [run, host, baseUrl, expiresOn]);
  const connectFeed = useCallback((url: string) => {
    void run("feed", () => fetch("/api/canvas/feed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ feedUrl: url }) }));
  }, [run]);
  const connectExtension = useCallback((result: Promise<Response>, cancel: () => void) => { void run("extension", () => result, cancel); }, [run]);

  // Live classes and work while it builds.
  const watching = !!job && !outcome;
  const { data: coursesData } = useSWR<{ courses: CourseDTO[] }>(job && progress?.classes ? "/api/courses" : null, fetcher, { refreshInterval: watching ? 1500 : 0 });
  const { data: workData } = useSWR<{ assignments: AssignmentDTO[]; timezone: string }>(job && progress?.assignments ? "/api/assignments" : null, fetcher, { refreshInterval: watching ? 1500 : 0 });
  const courses = useMemo(() => (coursesData?.courses ?? []).filter((c) => c.isActive && !c.archived).map((c, i) => ({ id: c.id, name: friendlyCourseName(c.courseCode, c.name), color: classColor(c.color, i) })), [coursesData]);
  const colorOf = useMemo(() => new Map(courses.map((c) => [c.id, c.color])), [courses]);
  const items = useMemo(() => (workData?.assignments ?? []).filter((a) => !a.hidden && a.dueAt && (a.status === "upcoming" || a.status === "due_today")).map((a) => ({ id: a.id, title: a.name, color: colorOf.get(a.courseId) ?? classColor(a.course.color, 0), due: a.dueAt })), [workData, colorOf]);
  const tz = useMemo(() => workData?.timezone ?? (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "America/New_York"; } })(), [workData]);

  const done = useRef(onConnected);
  useEffect(() => { done.current = onConnected; });
  useEffect(() => {
    if (!outcome) return;
    const t = setTimeout(() => done.current(), 900);
    return () => clearTimeout(t);
  }, [outcome]);

  const classes = Math.max(courses.length, progress?.classes ?? 0);
  const work = Math.max(workData?.assignments.length ?? 0, progress?.assignments ?? 0);

  if (job) {
    return (
      <div className="ob2-embed flex flex-col gap-3" role="status" aria-live="polite">
        <PlannerAssembly courses={courses} items={items} timezone={tz} loading={!outcome} compact />
        <p className="flex items-center gap-2 text-[14px] font-semibold text-foreground">
          {!outcome && <span className="ob2-spin" />}
          {outcome ? (outcome.partial ? "Your classes are in. The rest keeps arriving." : "All in.") : classes ? `${classes} class${classes === 1 ? "" : "es"} · ${work} assignment${work === 1 ? "" : "s"}` : job.state === "running" && job.via === "extension" ? "Finishing up in Canvas…" : "Reading your Canvas…"}
        </p>
      </div>
    );
  }

  if (!host) {
    return (
      <div className="ob2-embed flex flex-col gap-3">
        <p className="text-[14px] font-semibold text-foreground">Which school is your Canvas?</p>
        <SchoolStep guess={guess} picked={school} onPick={(s) => { setSchool(s); if (s) setBaseUrl(s.host); }} onConfirm={() => { if (school) setConfirmed(true); }} />
      </div>
    );
  }

  if (more) {
    return (
      <div className="ob2-embed flex flex-col gap-3">
        <CanvasConnectFields baseUrl={baseUrl} onBaseUrlChange={setBaseUrl} token={token} onTokenChange={setToken} onExpiresOnChange={setExpiresOn} onConnect={() => { if (token.trim().length >= 20) connectToken(token.trim(), hostOf(baseUrl)); }} />
        <button type="button" onClick={() => setMore(false)} className="ob2-link -ml-2 self-start">Back to the other ways</button>
      </div>
    );
  }

  return (
    <div className="ob2-embed flex flex-col gap-3">
      <CanvasConnect host={host} busy={false} error={build.error} onMode={() => {}} onExtensionAllowed={connectExtension} onToken={(t, opts) => connectToken(t, undefined, opts)} onBookmarkSaved={() => { void run("bookmark", async () => new Response("{}", { status: 200 })); }} onFeed={connectFeed} onOtherWays={() => { build.setError(null); setMore(true); }} />
      <div className="flex flex-wrap gap-x-3">
        {!known && <button type="button" onClick={() => { setConfirmed(false); build.setError(null); }} className="ob2-link -ml-2">Change school</button>}
        {onCancel && <button type="button" onClick={onCancel} className="ob2-link -ml-2">Cancel</button>}
      </div>
    </div>
  );
}
