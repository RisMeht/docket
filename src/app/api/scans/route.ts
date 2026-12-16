import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireScanOwner } from "@/lib/scan-owner";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { beginScanBackup, listScanBackups, MAX_SCAN_BYTES } from "@/lib/scan-backup-server";

/** Scan backups (3.23.0): the list, and starting one. See lib/scan-backup-server.ts. */
export async function GET() {
  try {
    const user = await requireScanOwner();
    return NextResponse.json({ scans: await listScanBackups(user.id) });
  } catch (err) {
    return handleApiError(err);
  }
}

const body = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(200),
  pages: z.number().int().min(0).max(500),
  size: z.number().int().min(1).max(MAX_SCAN_BYTES),
  assignmentId: z.string().max(60).nullable().optional(),
  assignmentName: z.string().max(300).nullable().optional(),
  courseName: z.string().max(200).nullable().optional(),
  status: z.enum(["kept", "turned-in", "saved"]).optional(),
  // A small first-page picture for the Scans grid.
  thumb: z.string().max(120_000).regex(/^data:image\/(jpeg|png|webp);base64,/).nullable().optional(),
  createdAt: z.string().datetime().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireScanOwner();
    const b = body.parse(await request.json());
    try {
      return NextResponse.json(await beginScanBackup(user.id, b));
    } catch (e) {
      const m = (e as Error).message;
      if (m === "full") return jsonError("Your scan backup is full. Delete some old scans to back up new ones.", 413);
      if (m === "too-big") return jsonError("That scan is too big to back up.", 413);
      if (m === "taken") return jsonError("Not found", 404);
      throw e;
    }
  } catch (err) {
    return handleApiError(err);
  }
}
