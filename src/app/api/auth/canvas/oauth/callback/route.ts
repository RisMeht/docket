import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeCanvasCode, canvasOAuthBaseUrl } from "@/lib/canvas/oauth";
import { validateCanvasConnection } from "@/lib/canvas/client";
import { connectCanvasAccount } from "@/lib/canvas/connect";
import { STATE_COOKIE } from "@/app/api/auth/canvas/oauth/route";

function fail(origin: string, message: string) {
  const url = new URL("/login", origin);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  if (!code || !state) return fail(origin, "Canvas sign-in was cancelled.");

  const [nonce, tzB64] = state.split(".");
  const store = await cookies();
  const expectedNonce = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);

  if (!expectedNonce || expectedNonce !== nonce) {
    return fail(origin, "That sign-in link expired — try again.");
  }

  let timezone = "America/New_York";
  try {
    if (tzB64) timezone = Buffer.from(tzB64, "base64url").toString("utf8");
  } catch {
    // keep default
  }

  const baseUrl = canvasOAuthBaseUrl();
  if (!baseUrl) return fail(origin, "Canvas sign-in isn't configured on this deployment yet.");

  try {
    const redirectUri = new URL("/api/auth/canvas/oauth/callback", origin).toString();
    const tokens = await exchangeCanvasCode(code, redirectUri);
    const self = await validateCanvasConnection(baseUrl, tokens.accessToken);

    const result = await connectCanvasAccount(
      {
        baseUrl,
        canvasUserId: String(self.id),
        canvasName: self.name,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
        timezone,
      },
      "canvas"
    );

    return NextResponse.redirect(new URL(result.isNew ? "/onboarding" : "/today", origin));
  } catch (err) {
    console.error(err);
    return fail(origin, "Canvas sign-in failed. Please try again.");
  }
}
