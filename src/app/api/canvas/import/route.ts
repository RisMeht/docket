import { after, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { canvasImportStatus, finishCanvasImport, runCanvasImport } from "@/lib/canvas/import";

export const maxDuration = 60;

/** Where the first Canvas import stands ("Importing your classes: 4 of 7"). */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json(await canvasImportStatus(user.id), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Runs the next few import steps (about 20 seconds at most) and says where
 * it stands. The open Docket tab calls this until the import is done. */
export async function POST() {
  try {
    const user = await requireUser();
    const r = await runCanvasImport(user.id);
    if (r.finished) after(() => finishCanvasImport(user.id));
    const status: Omit<typeof r, "finished"> & { finished?: boolean } = { ...r };
    delete status.finished;
    return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}
