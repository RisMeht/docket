/**
 * Canvas's real OAuth2 flow — the same mechanism "Log in with Google"
 * uses, just pointed at a school's Canvas instance instead of Google.
 * Unlike Google/GitHub/etc, Canvas has no single global OAuth app: each
 * school's Canvas instance needs its own Developer Key registered by that
 * school's Canvas admin (Admin → Developer Keys → + Developer Key →
 * redirect URI `${APP_URL}/api/auth/canvas/oauth/callback`), which is why
 * this whole app can't just ship "Login with Canvas" the way it ships
 * "Login with Google" — it only lights up for schools that have done that.
 * Configured here for a single institution at a time via env vars; see
 * isCanvasOAuthConfigured().
 */

export function isCanvasOAuthConfigured(): boolean {
  return Boolean(process.env.CANVAS_OAUTH_BASE_URL && process.env.CANVAS_OAUTH_CLIENT_ID && process.env.CANVAS_OAUTH_CLIENT_SECRET);
}

export function canvasOAuthBaseUrl(): string | null {
  return process.env.CANVAS_OAUTH_BASE_URL ?? null;
}

export function buildCanvasAuthUrl(redirectUri: string, state: string): string {
  const baseUrl = process.env.CANVAS_OAUTH_BASE_URL!;
  const url = new URL("/login/oauth2/auth", baseUrl);
  url.searchParams.set("client_id", process.env.CANVAS_OAUTH_CLIENT_ID!);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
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
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
  };
}

export async function exchangeCanvasCode(code: string, redirectUri: string): Promise<CanvasOAuthTokens> {
  const baseUrl = process.env.CANVAS_OAUTH_BASE_URL!;
  const res = await fetch(new URL("/login/oauth2/token", baseUrl), {
    method: "POST",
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
export async function refreshCanvasToken(baseUrl: string, refreshToken: string): Promise<CanvasOAuthTokens> {
  const res = await fetch(new URL("/login/oauth2/token", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.CANVAS_OAUTH_CLIENT_ID!,
      client_secret: process.env.CANVAS_OAUTH_CLIENT_SECRET!,
      refresh_token: refreshToken,
    }),
  });
  if (!res.ok) throw new Error("Couldn't refresh the Canvas connection. It may have been revoked.");
  const tokens = parseTokenResponse(await res.json());
  // The refresh grant doesn't always return a new refresh_token; keep using
  // the one we already have when it doesn't.
  return { ...tokens, refreshToken: tokens.refreshToken ?? refreshToken };
}
