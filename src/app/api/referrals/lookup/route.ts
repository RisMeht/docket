import { NextResponse } from "next/server";
import { ownerOf } from "@/lib/referral";

/** Public: the first name behind an invite code, for the sign-up banner. */
export async function GET(request: Request) {
  const code = (new URL(request.url).searchParams.get("code") ?? "").toUpperCase();
  const owner = await ownerOf(code).catch(() => null);
  if (!owner) return NextResponse.json({ name: null }, { status: 404 });
  return NextResponse.json({ name: owner.name.split(/\s+/)[0] || "A friend" }, { headers: { "Cache-Control": "public, max-age=300" } });
}
