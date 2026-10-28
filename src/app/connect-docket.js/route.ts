import { NextResponse, type NextRequest } from "next/server";
import { bookmarkletScript } from "@/lib/canvas/bookmarklet";

/** The latest "Connect Docket" script, loaded by the saved bookmark (see
 * lib/canvas/bookmarklet.ts), so fixes reach bookmarks already saved. */
export function GET(request: NextRequest) {
  return new NextResponse(bookmarkletScript(request.nextUrl.origin), {
    headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
