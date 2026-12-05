import { SignJWT, jwtVerify } from "jose";
import { createHash } from "node:crypto";

// Google sign-in for the phone app. The app opens Google in Apple's secure
// sign-in sheet (ASWebAuthenticationSession), which hands the final
// docket://auth?code=… redirect back only to the app that opened it. The
// code is bound to a PKCE-style challenge: the app keeps the random
// verifier and must show it to swap the code for a session, so a code seen
// anywhere else is useless. Codes last two minutes.

const HANDOFF_SECONDS = 120;
export const APP_CALLBACK = "docket://auth";

function key(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(secret);
}

/** base64url(sha256(verifier)), the S256 method from RFC 7636. */
export function challengeFor(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function isChallenge(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function isVerifier(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._~-]{43,128}$/.test(value);
}

export async function createHandoffCode(userId: string, challenge: string, isNew: boolean): Promise<string> {
  return new SignJWT({ typ: "app-handoff", chal: challenge, new: isNew })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${HANDOFF_SECONDS}s`)
    .sign(key());
}

/** The user id the code was made for, or null if it is expired, forged or
 * the verifier doesn't match. */
export async function redeemHandoffCode(code: string, verifier: string): Promise<{ userId: string; isNew: boolean } | null> {
  try {
    const { payload } = await jwtVerify(code, key());
    if (payload.typ !== "app-handoff" || typeof payload.sub !== "string" || typeof payload.chal !== "string") return null;
    if (challengeFor(verifier) !== payload.chal) return null;
    return { userId: payload.sub, isNew: payload.new === true };
  } catch {
    return null;
  }
}
