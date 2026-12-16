import { NextRequest, NextResponse } from "next/server";

/**
 * The manifest's share_target posts here. Normally the service worker
 * answers first (public/sw.js keeps the files and opens the Share to Docket
 * sheet). This only runs when it isn't there yet: text and links still open
 * New task; files can't be kept on the server, so Today says to share again.
 */
export async function POST(request: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url), 303);
  let form: FormData;
  try { form = await request.formData(); } catch { return to("/today"); }
  const field = (k: string) => { const v = form.get(k); return typeof v === "string" ? v.slice(0, 2000) : ""; };
  const files = form.getAll("files").filter((f) => typeof f !== "string" && f.size > 0);
  if (files.length) return to("/today?shared=lost");
  const q = new URLSearchParams();
  for (const k of ["share_title", "share_text", "share_url"]) if (field(k)) q.set(k, field(k));
  return to(`/today?${q}`);
}

export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/today", request.url), 303);
}
