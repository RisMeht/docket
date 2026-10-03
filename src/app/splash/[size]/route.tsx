import { ImageResponse } from "next/og";
import { pwaIconMark } from "@/lib/pwa-icon";
import { SPLASH_DEVICES } from "@/lib/splash";

export const runtime = "edge";

const ALLOWED = new Set(SPLASH_DEVICES.map(([w, h, r]) => `${w * r}x${h * r}`));

/** The launch screen iOS shows while the home-screen app opens: the
 * Docket mark on a soft background, like a native app. */
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  if (!ALLOWED.has(size)) return new Response("Not found", { status: 404 });
  const [width, height] = size.split("x").map(Number);
  const icon = Math.round(width * 0.26);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
        }}
      >
        <div style={{ width: icon, height: icon, borderRadius: icon * 0.24, overflow: "hidden", display: "flex", boxShadow: "0 30px 80px -20px rgba(35,131,226,0.55)" }}>
          {pwaIconMark()}
        </div>
        <div style={{ marginTop: icon * 0.32, fontSize: icon * 0.3, fontWeight: 700, color: "#1f2937", letterSpacing: -2 }}>Docket</div>
      </div>
    ),
    { width, height, headers: { "Cache-Control": "public, max-age=31536000, immutable" } }
  );
}
