import { randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const STATE_COOKIE = "docket_canvas_oauth_state";
export interface CanvasOAuthContext {
  nonce: string;
  mode: "signin" | "connect";
  userId: string | null;
  timezone: string;
  returnTo: "settings" | "today";
}
function key() {
  if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(process.env.SESSION_SECRET);
}
export function validTimezone(value: string | null): string {
  try { if (value && value.length <= 100) { new Intl.DateTimeFormat("en", { timeZone: value }); return value; } } catch {}
  return "America/Los_Angeles";
}
export async function makeCanvasOAuthState(context: Omit<CanvasOAuthContext, "nonce">) {
  const nonce = randomBytes(32).toString("base64url");
  const cookie = await new SignJWT({ ...context, nonce }).setProtectedHeader({ alg: "HS256" }).setAudience("docket-canvas-oauth").setIssuedAt().setExpirationTime("10m").sign(key());
  return { nonce, cookie };
}
export async function readCanvasOAuthState(cookie: string | undefined, nonce: string | null): Promise<CanvasOAuthContext | null> {
  if (!cookie || !nonce) return null;
  try {
    const { payload: p } = await jwtVerify(cookie, key(), { audience: "docket-canvas-oauth", algorithms: ["HS256"] });
    if (p.nonce !== nonce || (p.mode !== "signin" && p.mode !== "connect") || (p.returnTo !== "settings" && p.returnTo !== "today")) return null;
    if (p.mode === "connect" && typeof p.userId !== "string") return null;
    return { nonce, mode: p.mode, userId: typeof p.userId === "string" ? p.userId : null, timezone: validTimezone(typeof p.timezone === "string" ? p.timezone : null), returnTo: p.returnTo };
  } catch { return null; }
}
