import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireScanOwner } from "@/lib/scan-owner";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { CHUNK_BYTES, getScanChunk, putScanChunk } from "@/lib/scan-backup-server";

type Ctx = { params: Promise<{ id: string; idx: string }> };
export const maxDuration = 30;

const index = (raw: string) => {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n < 64 ? n : null;
};

/** One piece of a backed-up scan's PDF (base64), so a big scan downloads in parts. */
export async function GET(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireScanOwner();
    const { id, idx } = await ctx.params;
    const i = index(idx);
    if (i === null) return jsonError("Not found", 404);
    const data = await getScanChunk(user.id, id, i);
    if (data === null) return jsonError("Not found", 404);
    return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}

const body = z.object({ data: z.string().max(Math.ceil(CHUNK_BYTES / 3) * 4).regex(/^[A-Za-z0-9+/]*={0,2}$/) });

export async function PUT(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireScanOwner();
    const { id, idx } = await ctx.params;
    const i = index(idx);
    if (i === null) return jsonError("Not found", 404);
    const { data } = body.parse(await request.json());
    try {
      return NextResponse.json(await putScanChunk(user.id, id, i, data));
    } catch (e) {
      const m = (e as Error).message;
      if (m === "missing" || m === "range") return jsonError("Not found", 404);
      throw e;
    }
  } catch (err) {
    return handleApiError(err);
  }
}
