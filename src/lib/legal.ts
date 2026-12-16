/*
 * Docket's Terms of Service and Privacy Policy version, and the record of
 * who accepted which version. Acceptance lives in the account's settings
 * JSON (User.workspaceEmoji) as `legal`: { v, at, via, history }, so no
 * schema change is needed. Bump TERMS_VERSION whenever either document
 * changes in a way that matters: every account is then asked once to accept
 * the new version before it can keep using Docket. Client-safe (no prisma).
 */

/** The version of the Terms and Privacy Policy in force. */
export const TERMS_VERSION = "2026-12-15";
/** The same date, written out for the pages. */
export const TERMS_EFFECTIVE = "December 15, 2026";
/** Where legal notices, privacy requests and copyright notices go. */
export const LEGAL_EMAIL = "rishaandesigns@gmail.com";
/** Cookie the sign-up page sets so a Google sign-up carries its agreement. */
export const TERMS_COOKIE = "docket_terms";

export type LegalVia = "signup" | "google-signup" | "prompt";
export type LegalRecord = { v: string; at: string; via: LegalVia; history: { v: string; at: string }[] };

function readJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function legalFromJson(raw: string | null | undefined): LegalRecord | null {
  const l = readJson(raw).legal as Partial<LegalRecord> | undefined;
  if (!l || typeof l.v !== "string" || typeof l.at !== "string") return null;
  const via: LegalVia = l.via === "signup" || l.via === "google-signup" ? l.via : "prompt";
  const history = Array.isArray(l.history) ? l.history.filter((h): h is { v: string; at: string } => !!h && typeof h.v === "string" && typeof h.at === "string").slice(-10) : [];
  return { v: l.v, at: l.at, via, history };
}

/** True when this account hasn't accepted the current Terms yet. */
export function needsTermsAcceptance(raw: string | null | undefined): boolean {
  return legalFromJson(raw)?.v !== TERMS_VERSION;
}

/** The settings JSON with the current version recorded as accepted. Keeps
 * a short history of past versions so a dispute can show what was agreed. */
export function withAcceptance(raw: string | null | undefined, via: LegalVia, now = new Date()): string {
  const json = readJson(raw);
  const prev = legalFromJson(raw);
  const at = now.toISOString();
  const history = [...(prev?.history ?? []), { v: TERMS_VERSION, at }].slice(-10);
  json.legal = { v: TERMS_VERSION, at, via, history } satisfies LegalRecord;
  return JSON.stringify(json);
}

/** An account older than a few minutes: its Terms window says "updated"
 * rather than greeting a brand new account. */
export function isReturning(createdAt: Date, now = Date.now()): boolean {
  return now - createdAt.getTime() > 10 * 60_000;
}

/** "December 6, 2026" from a version ("2026-12-06") or an ISO time. */
export function legalDate(value: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}
