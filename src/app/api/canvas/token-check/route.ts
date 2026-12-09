import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { normalizeCanvasBaseUrl, validateCanvasConnection } from "@/lib/canvas/client";

const schema = z.object({ baseUrl: z.string().trim().min(4), token: z.string().trim().min(10).max(200) });

/** The access-key paste box checks a key with Canvas as it's pasted, so a
 * wrong one is caught right there instead of after Building starts. */
export async function POST(request: NextRequest) {
  try {
    await requireUser();
    const body = schema.parse(await request.json());
    const self = await validateCanvasConnection(normalizeCanvasBaseUrl(body.baseUrl), body.token);
    return NextResponse.json({ ok: true, name: self.name });
  } catch (err) {
    return handleApiError(err);
  }
}
