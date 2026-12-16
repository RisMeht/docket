/*
 * Small per-account state kept in the account's settings JSON
 * (User.workspaceEmoji, like `setup` and the saved look), so it follows the
 * student to every device and needs no migration:
 *  - `tips`: pop-ups the student asked never to see again.
 *  - `funnel`: when each Canvas-connect step first happened (ms), so the
 *    funnel stays measurable (Admin > Funnel).
 */
export const TIP_IDS = ["missing-tip", "connect-banner"] as const;
export type TipId = (typeof TIP_IDS)[number];

export const FUNNEL_STEPS = [
  "school_found",
  "connect_shown",
  "ext_detected",
  "ext_outdated",
  "ext_install_clicked",
  "allow_clicked",
  "bookmark_shown",
  "bookmark_used",
  "token_shown",
  "token_pasted",
  "token_checked",
  "token_saved",
  "bookmark_ran",
  "bookmark_timeout",
  "import_started",
  "import_done",
  "import_failed",
  "connect_error",
  "skipped",
  "finish_later",
  "demo_seen",
  "connect_card_clicked",
  "banner_clicked",
] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

function parse(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function hiddenTipsOf(raw: string | null | undefined): TipId[] {
  const t = parse(raw).tips;
  return Array.isArray(t) ? t.filter((x): x is TipId => (TIP_IDS as readonly string[]).includes(x as string)) : [];
}

export function withHiddenTip(raw: string | null | undefined, id: TipId): string {
  const v = parse(raw);
  return JSON.stringify({ ...v, tips: [...new Set([...hiddenTipsOf(raw), id])] });
}

export function funnelOf(raw: string | null | undefined): Partial<Record<FunnelStep, number>> {
  const f = parse(raw).funnel;
  if (!f || typeof f !== "object" || Array.isArray(f)) return {};
  const out: Partial<Record<FunnelStep, number>> = {};
  for (const s of FUNNEL_STEPS) {
    const n = (f as Record<string, unknown>)[s];
    if (typeof n === "number" && Number.isFinite(n)) out[s] = n;
  }
  return out;
}

/** The JSON with each step's first time recorded (later repeats don't move it).
 * The error step keeps a short reason code too. Returns null when nothing changed. */
export function withFunnelSteps(raw: string | null | undefined, steps: FunnelStep[], at: number, reason?: string): string | null {
  const v = parse(raw);
  const cur = funnelOf(raw);
  let changed = false;
  for (const s of steps) if (cur[s] === undefined) { cur[s] = at; changed = true; }
  const reasons = Array.isArray(v.funnelErrors) ? (v.funnelErrors as unknown[]).filter((x): x is string => typeof x === "string") : [];
  if (reason && /^[a-z0-9_-]{1,40}$/.test(reason) && !reasons.includes(reason)) { reasons.push(reason); changed = true; }
  if (!changed) return null;
  return JSON.stringify({ ...v, funnel: cur, ...(reasons.length ? { funnelErrors: reasons.slice(-10) } : {}) });
}

export function funnelErrorsOf(raw: string | null | undefined): string[] {
  const e = parse(raw).funnelErrors;
  return Array.isArray(e) ? e.filter((x): x is string => typeof x === "string") : [];
}

/** Where the student first set up (device and browser kinds only). */
export type FunnelEnv = { device: string; browser: string };
export function funnelEnvOf(raw: string | null | undefined): FunnelEnv | null {
  const e = parse(raw).funnelEnv as Partial<FunnelEnv> | undefined;
  return e && typeof e.device === "string" && typeof e.browser === "string" ? { device: e.device, browser: e.browser } : null;
}
/** Sets the env once (the first device a student set up on). */
export function withFunnelEnv(raw: string | null | undefined, env: FunnelEnv): string | null {
  if (funnelEnvOf(raw)) return null;
  return JSON.stringify({ ...parse(raw), funnelEnv: env });
}
