import { readShopAsset } from "@/lib/rewards/shop-config-server";

/* Pictures for admin-made Shop pieces. They never change once uploaded
   (a new upload gets a new id), so browsers keep them for a year. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const asset = /^[a-z0-9]{8,24}$/.test(id) ? await readShopAsset(id) : null;
  if (!asset) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(asset.bytes), { headers: { "Content-Type": asset.type, "Cache-Control": "public, max-age=31536000, immutable" } });
}
