/** Canvas redirect-and-approve sign-in. This deployment supports one
 * school via server environment variables. Schools can issue local keys;
 * Instructure can issue global keys that each school must enable.
 * See docs/CANVAS-OAUTH.md for activation and scope configuration. */

import { canvasHost } from "@/lib/canvas/host";

export function isCanvasOAuthConfigured(): boolean {
  return Boolean(canvasOAuthBaseUrl() && process.env.CANVAS_OAUTH_CLIENT_ID && process.env.CANVAS_OAUTH_CLIENT_SECRET);
}

export function canvasOAuthBaseUrl(): string | null {
  const raw = process.env.CANVAS_OAUTH_BASE_URL ?? "";
  const host = canvasHost(raw);
  return host ? `https://${host}` : null;
}

export function buildCanvasAuthUrl(redirectUri: string, state: string): string {
  const baseUrl = canvasOAuthBaseUrl()!;
  const url = new URL("/login/oauth2/auth", baseUrl);
  url.searchParams.set("client_id", process.env.CANVAS_OAUTH_CLIENT_ID!);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("purpose", "Docket");
  const scopes = process.env.CANVAS_OAUTH_SCOPES?.trim().split(/\s+/).join(" ");
  if (scopes) url.searchParams.set("scope", scopes);
  return url.toString();
}

interface CanvasTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number; // seconds
}

export interface CanvasOAuthTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
}

function parseTokenResponse(data: CanvasTokenResponse): CanvasOAuthTokens {
  if (!data.access_token || typeof data.access_token !== "string") throw new Error("Canvas did not return an access token");
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
  };
}

export async function exchangeCanvasCode(code: string, redirectUri: string): Promise<CanvasOAuthTokens> {
  const baseUrl = canvasOAuthBaseUrl()!;
  const res = await fetch(new URL("/login/oauth2/token", baseUrl), {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: process.env.CANVAS_OAUTH_CLIENT_ID!,
      client_secret: process.env.CANVAS_OAUTH_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      code,
    }),
  });
  if (!res.ok) throw new Error("Canvas rejected the authorization code");
  return parseTokenResponse(await res.json());
}

/** Mints a fresh access token from a stored refresh token — Canvas refresh
 * tokens don't themselves expire (short of the user revoking access), so
 * this can run every time a near-expiry connection is used rather than
 * needing its own expiry tracking. */
/** Keep the callback URI with refresh credentials: Canvas asks for the same
 * redirect_uri on renewal. Legacy encrypted refresh tokens remain readable. */
export function encodeCanvasRefreshCredential(token: string, redirectUri?: string | null): string {
  return JSON.stringify({ token, redirectUri: redirectUri ?? null });
}
export function decodeCanvasRefreshCredential(value: string): { token: string; redirectUri: string | null } {
  try {
    const data = JSON.parse(value);
    if (typeof data.token === "string" && data.token) return { token: data.token, redirectUri: typeof data.redirectUri === "string" ? data.redirectUri : null };
  } catch {}
  return { token: value, redirectUri: null };
}
export async function refreshCanvasToken(baseUrl: string, refreshToken: string, redirectUri?: string | null): Promise<CanvasOAuthTokens> {
  if (!isCanvasOAuthConfigured() || canvasHost(baseUrl) !== canvasHost(canvasOAuthBaseUrl()!)) throw new Error("Canvas sign-in is no longer configured for this school. Please reconnect.");
  const res = await fetch(new URL("/login/oauth2/token", baseUrl), {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.CANVAS_OAUTH_CLIENT_ID!,
      client_secret: process.env.CANVAS_OAUTH_CLIENT_SECRET!,
      refresh_token: refreshToken,
      ...(redirectUri ? { redirect_uri: redirectUri } : {}),
    }),
  });
  if (!res.ok) throw new Error("Couldn't refresh the Canvas connection. It may have been revoked.");
  const tokens = parseTokenResponse(await res.json());
  // The refresh grant doesn't always return a new refresh_token; keep using
  // the one we already have when it doesn't.
  return { ...tokens, refreshToken: tokens.refreshToken ?? refreshToken };
}
