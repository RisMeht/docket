import { NextResponse, type NextRequest } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { connectCanvasToken } from "@/lib/canvas/connect-token";
import { HANDOFF_COOKIE, HANDOFF_PATH, openHandoff } from "@/lib/canvas/bookmark-handoff";

export const maxDuration = 60;

/** /canvas-connect claims the key the bookmark left (signed in now), and
 * saves it the same way every other key is saved. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const handoff = openHandoff(request.cookies.get(HANDOFF_COOKIE)?.value);
    if (!handoff) return NextResponse.json({ error: "Nothing to connect. Click Connect Docket on your Canvas again." }, { status: 404 });
    const result = await connectCanvasToken(user.id, { baseUrl: handoff.host, token: handoff.token, expiresOn: handoff.expires, background: true });
    const res = NextResponse.json({ ...result, host: handoff.host });
    res.cookies.set(HANDOFF_COOKIE, "", { path: HANDOFF_PATH, maxAge: 0 });
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
