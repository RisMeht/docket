import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { CanvasApiError, normalizeCanvasBaseUrl, validateCanvasConnection } from "@/lib/canvas/client";

const schema = z.object({ baseUrl: z.string().trim().min(4), token: z.string().trim().min(10).max(200) });

/** The access-key paste box checks a key with Canvas as it's pasted, so a
 * wrong one is caught right there instead of after Building starts.
 * `code` tells a refused key ("refused") from Canvas being slow, busy or at
 * another address ("canvas"), which need different words. */
export async function POST(request: NextRequest) {
  const t = Date.now();
  let userId = "";
  try {
    const user = await requireUser();
    userId = user.id;
    const body = schema.parse(await request.json());
    const self = await validateCanvasConnection(normalizeCanvasBaseUrl(body.baseUrl), body.token);
    console.log(`[connect] key_checked ${JSON.stringify({ user: userId, ok: true, ms: Date.now() - t })}`);
    return NextResponse.json({ ok: true, name: self.name, baseUrl: self.baseUrl });
  } catch (err) {
    if (err instanceof CanvasApiError) {
      const refused = err.status === 401;
      console.log(`[connect] key_checked ${JSON.stringify({ user: userId, ok: false, status: err.status ?? null, ms: Date.now() - t })}`);
      return NextResponse.json({ error: err.message, code: refused ? "refused" : "canvas" }, { status: refused ? 422 : err.status && err.status >= 500 ? 502 : 422 });
    }
    return handleApiError(err);
  }
}
