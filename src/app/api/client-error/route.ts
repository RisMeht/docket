import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth";
import { saveClientReport } from "@/lib/client-reports-server";

const device = z.object({
  ua: z.string().max(300), platform: z.string().max(40), screen: z.string().max(20), viewport: z.string().max(20), dpr: z.number(),
  standalone: z.boolean(), memory: z.number().nullable(), cores: z.number().nullable(), net: z.string().max(20).nullable(), theme: z.string().max(10), version: z.string().max(20),
}).partial();

const body = z.object({
  kind: z.string().max(40),
  name: z.string().max(60),
  message: z.string().max(300),
  path: z.string().max(120),
  digest: z.string().max(40).optional(),
  build: z.string().max(40).nullable().optional(),
  online: z.boolean().optional(),
  detail: z.string().max(2000).optional(),
  note: z.string().max(1000).optional(),
  // "Report a glitch" only: a small JPEG the student chose to send.
  screenshot: z.string().max(700_000).regex(/^data:image\/(jpeg|png|webp);base64,/).optional(),
  device: device.optional(),
});

// Per server instance: enough for real crashes, not for a loop flooding the log.
const recent = new Map<string, number[]>();
function allowed(key: string, max: number) {
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= max) return false;
  hits.push(now);
  recent.set(key, hits);
  if (recent.size > 5000) recent.clear();
  return true;
}

/** A page crashed or misbehaved in someone's browser, or they reported a
 * glitch. Logged to Vercel logs and kept for Admin > Reports. */
export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const e = parsed.data;
  console.warn(`[client-error] ${e.kind} ${e.name}: ${e.message} | path=${e.path} digest=${e.digest ?? "-"} build=${e.build ?? "-"} online=${e.online ?? "-"}`);
  const userId = await getSessionUserId().catch(() => null);
  const who = userId ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (!allowed(who, e.kind === "glitch" ? 10 : 30)) return NextResponse.json({ ok: true, kept: false });
  try {
    await saveClientReport({
      userId,
      kind: e.kind,
      name: e.name,
      message: e.message,
      detail: [e.digest ? `digest ${e.digest}` : "", e.online === false ? "offline" : "", e.detail ?? ""].filter(Boolean).join("\n") || null,
      note: e.note ?? null,
      screenshot: e.screenshot ?? null,
      path: e.path,
      build: e.build ?? null,
      device: e.device ? JSON.stringify(e.device) : null,
    });
  } catch (err) {
    console.error("client report", err);
  }
  return NextResponse.json({ ok: true });
}
