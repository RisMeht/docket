import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { TOKEN_RE } from "@/lib/canvas/connect-ladder";

/**
 * The bookmark's fallback when no Docket tab opened Canvas: it POSTs the key
 * to /api/canvas/bookmark in a form (never in a URL). That cross-site POST
 * carries no Docket session, so the key is sealed into a short-lived,
 * HttpOnly cookie scoped to /api/canvas/bookmark, and the Canvas tab is sent
 * to /canvas-connect, which claims it with the student's session.
 */
export const HANDOFF_COOKIE = "docket-bookmark-handoff";
export const HANDOFF_PATH = "/api/canvas/bookmark";
export const HANDOFF_MAX_AGE_S = 300;

export interface Handoff { token: string; host: string; expires: string | null }

const HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/i;

/** The form the bookmark sent, accepted only from that school's own Canvas
 * page (the browser sets Origin; another site can't fake it). */
export function readHandoffForm(form: { get(name: string): unknown }, origin: string | null): Handoff | null {
  const text = (k: string) => { const v = form.get(k); return typeof v === "string" ? v.trim() : ""; };
  const token = text("token");
  const host = text("host").toLowerCase();
  const expires = text("expires");
  if (!TOKEN_RE.test(token) || !HOST_RE.test(host)) return null;
  if (!origin || origin.toLowerCase() !== `https://${host}`) return null;
  return { token, host, expires: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? expires : null };
}

export function sealHandoff(h: Handoff, now = Date.now()): string {
  return encryptSecret(JSON.stringify({ ...h, at: now }));
}

export function openHandoff(sealed: string | undefined, now = Date.now()): Handoff | null {
  if (!sealed) return null;
  try {
    const h = JSON.parse(decryptSecret(sealed)) as Handoff & { at: number };
    if (typeof h.at !== "number" || now - h.at > HANDOFF_MAX_AGE_S * 1000 || now < h.at - 60_000) return null;
    if (!TOKEN_RE.test(h.token) || !HOST_RE.test(h.host)) return null;
    return { token: h.token, host: h.host, expires: h.expires ?? null };
  } catch {
    return null;
  }
}
