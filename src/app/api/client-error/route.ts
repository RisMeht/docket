import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const body = z.object({
  kind: z.string().max(40),
  name: z.string().max(60),
  message: z.string().max(300),
  path: z.string().max(120),
  digest: z.string().max(40).optional(),
  build: z.string().max(40).nullable().optional(),
  online: z.boolean().optional(),
});

/** A page crashed in someone's browser (the "can't reach its data" screen).
 * Logged so the cause shows up in Vercel logs; nothing is stored. */
export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const e = parsed.data;
  console.warn(`[client-error] ${e.kind} ${e.name}: ${e.message} | path=${e.path} digest=${e.digest ?? "-"} build=${e.build ?? "-"} online=${e.online ?? "-"}`);
  return NextResponse.json({ ok: true });
}
