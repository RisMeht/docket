/** Finishes Google Docs sign-in. It arrives on the Google Calendar callback
 * (an address Google already allows for Docket's client), told apart by its
 * own state cookie, so no new redirect URI has to be registered. */
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUserId } from "@/lib/auth";
import { exchangeGoogleDocsCode, GoogleDocsError, GOOGLE_DOCS_REDIRECT_PATH, saveGrant } from "@/lib/google-docs";
import { GOOGLE_DOCS_STATE_COOKIE as STATE_COOKIE } from "@/lib/google-state";

/** The pop-up tells the assignment it opened from, then closes itself.
 * Google's sign-in cuts the pop-up off from its opener, so it also speaks
 * on a same-origin BroadcastChannel. If closing isn't allowed, it says
 * what happened and offers the way back. */
function finish(origin: string, ok: boolean, message?: string) {
  const payload = JSON.stringify({ type: "docket-google-docs", ok, message: message ?? null }).replace(/</g, "\\u003c");
  const text = ok ? "Google Docs is connected. You can close this window." : `${message ?? "Google Docs didn't connect."} You can close this window.`;
  const safe = text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Docket</title>
<body style="font:15px -apple-system,system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;box-sizing:border-box;text-align:center;color:#3a3a3c;background:#f5f5f7">
<div><p style="max-width:32ch;margin:0 auto 12px">${safe}</p><a href="/" style="color:#0a84ff;font-weight:600;text-decoration:none">Back to Docket</a></div>
<script>(function(){var m=${payload};try{new BroadcastChannel("docket-google-docs").postMessage(m)}catch(e){}try{if(window.opener)window.opener.postMessage(m,${JSON.stringify(origin)})}catch(e){}setTimeout(function(){window.close()},150)})()</script></body>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function finishGoogleDocsConnect(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const userId = await getSessionUserId();
  if (!userId) return finish(origin, false, "Sign in to Docket first.");
  const params = request.nextUrl.searchParams;
  if (params.get("error") === "unconfigured") return finish(origin, false, "Google Docs isn't set up on Docket yet.");
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return finish(origin, false, params.get("error") === "access_denied" ? undefined : "Google Docs didn't connect.");

  const store = await cookies();
  const expected = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);
  if (!expected || expected !== state) return finish(origin, false, "That sign-in window expired. Try again.");

  try {
    const grant = await exchangeGoogleDocsCode(code, new URL(GOOGLE_DOCS_REDIRECT_PATH, origin).toString(), userId);
    saveGrant(store, grant);
    return finish(origin, true);
  } catch (err) {
    console.error(err);
    return finish(origin, false, err instanceof GoogleDocsError ? err.message : "Google Docs didn't connect. Try again.");
  }
}
