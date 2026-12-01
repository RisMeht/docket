import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { audit } from "@/lib/admin-tables";
import { saveShopAsset } from "@/lib/rewards/shop-config-server";

/* Uploads a picture for an admin-made piece (a banner or an avatar
   backdrop). The page shrinks it to a WebP first; this only checks it. */
export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = (await req.json().catch(() => null)) as { dataUrl?: unknown; name?: unknown } | null;
    const m = typeof body?.dataUrl === "string" ? /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(body.dataUrl) : null;
    if (!m) return NextResponse.json({ error: "That isn't a picture Docket can use (WebP, PNG or JPEG)" }, { status: 400 });
    const bytes = Buffer.from(m[2], "base64");
    if (bytes.length > 400_000) return NextResponse.json({ error: "That picture is too big. Keep it under 400 KB." }, { status: 400 });
    const url = await saveShopAsset(m[1], bytes);
    await audit("shop_asset", null, `${typeof body?.name === "string" ? body.name.slice(0, 60) : "picture"} (${Math.round(bytes.length / 1024)} KB)`);
    return NextResponse.json({ url });
  } catch (err) {
    return handleApiError(err);
  }
}
