import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { unsubscribeToken } from "@/lib/email";

function valid(u: string | null, t: string | null) {
  if (!u || !t) return false;
  const expected = Buffer.from(unsubscribeToken(u));
  const got = Buffer.from(t);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

async function unsubscribe(u: string) {
  await prisma.user.updateMany({ where: { id: u }, data: { emailNotificationsEnabled: false, weeklySummaryEnabled: false } });
}

/** RFC 8058 one-click unsubscribe (mail providers POST here). */
export async function POST(request: NextRequest) {
  const u = request.nextUrl.searchParams.get("u");
  const t = request.nextUrl.searchParams.get("t");
  if (!valid(u, t)) return NextResponse.json({ error: "Invalid link" }, { status: 400 });
  await unsubscribe(u!);
  return NextResponse.json({ ok: true });
}

/** Someone clicked the link in a mail client: unsubscribe and confirm. */
export async function GET(request: NextRequest) {
  const u = request.nextUrl.searchParams.get("u");
  const t = request.nextUrl.searchParams.get("t");
  const ok = valid(u, t);
  if (ok) await unsubscribe(u!);
  const body = ok
    ? "You're unsubscribed from Docket's daily and weekly emails. You can turn them back on any time in Settings."
    : "That unsubscribe link isn't valid. You can change email settings in Docket under Settings.";
  return new NextResponse(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Docket emails</title></head><body style="font-family:-apple-system,sans-serif;background:#f4f3f0;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0"><div style="background:#fff;border-radius:18px;padding:32px;max-width:420px;text-align:center;border:1px solid #ecebe8"><h1 style="font-size:20px;margin:0 0 8px">${ok ? "Unsubscribed" : "Hmm"}</h1><p style="color:#6b6a67;line-height:1.6;margin:0 0 20px">${body}</p><a href="https://docketplanner.me/settings" style="color:#1b76d0;font-weight:600">Email settings →</a></div></body></html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
