import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireScanOwner } from "@/lib/scan-owner";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { deleteScanBackup, updateScanBackup } from "@/lib/scan-backup-server";

type Ctx = { params: Promise<{ id: string }> };

/** Rename a backed-up scan or note where it went. */
export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireScanOwner();
    const { id } = await ctx.params;
    const patch = z.object({ name: z.string().min(1).max(200).optional(), status: z.enum(["kept", "turned-in", "saved"]).optional() }).parse(await request.json());
    if (!(await updateScanBackup(user.id, id, patch))) return jsonError("Not found", 404);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Delete everywhere: other devices drop their copy on their next sync. */
export async function DELETE(_request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireScanOwner();
    const { id } = await ctx.params;
    await deleteScanBackup(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
