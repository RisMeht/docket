import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeCanvasCode, canvasOAuthBaseUrl, isCanvasOAuthConfigured } from "@/lib/canvas/oauth";
import { validateCanvasConnection } from "@/lib/canvas/client";
import { connectCanvasAccount, linkCanvasAccount } from "@/lib/canvas/connect";
import { getCurrentUser, getSession } from "@/lib/auth";
import { readCanvasOAuthState, STATE_COOKIE } from "@/lib/canvas/oauth-state";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const store = await cookies();
  const context = await readCanvasOAuthState(store.get(STATE_COOKIE)?.value, request.nextUrl.searchParams.get("state"));
  store.delete(STATE_COOKIE);
  const fail = (message: string) => {
    const url = new URL(context?.mode === "connect" ? "/settings?tab=connections" : "/login", origin);
    url.searchParams.set(context?.mode === "connect" ? "canvas_error" : "error", message);
    return NextResponse.redirect(url);
  };
  if (!context) return fail("That Canvas sign-in link expired. Please try again.");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || request.nextUrl.searchParams.has("error")) return fail("Canvas connection cancelled. You can try again whenever you're ready.");
  const baseUrl = canvasOAuthBaseUrl();
  if (!baseUrl || !isCanvasOAuthConfigured()) return fail("Canvas sign-in isn't configured for this school yet.");
  try {
    // Linking must finish in the same personal workspace that began it.
    const user = context.mode === "connect" ? await getCurrentUser() : null;
    const session = context.mode === "connect" ? await getSession() : null;
    if (context.mode === "connect" && (!user || user.id !== context.userId || session?.via)) return fail("Your workspace changed during setup. Please connect Canvas again.");
    const redirectUri = new URL("/api/auth/canvas/oauth/callback", origin).toString();
    const tokens = await exchangeCanvasCode(code, redirectUri);
    const self = await validateCanvasConnection(baseUrl, tokens.accessToken);
    const account = { baseUrl, canvasUserId: String(self.id), canvasName: self.name, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, expiresAt: tokens.expiresAt, timezone: context.timezone, oauthRedirectUri: redirectUri };
    if (user) await linkCanvasAccount(user.id, account);
    else await connectCanvasAccount(account, "canvas");
    return NextResponse.redirect(new URL(context.mode === "connect" && context.returnTo === "settings" ? "/settings?tab=connections&canvas_connected=1" : "/today", origin));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "CANVAS_ALREADY_LINKED") {
      return fail("This Canvas account is already connected to Docket. Sign in with Canvas to open it, or disconnect it from the other account first.");
    }
    return fail("Couldn't connect Canvas. Please try again. If it keeps happening, ask your school's Canvas administrator to check Docket's access.");
  }
}
