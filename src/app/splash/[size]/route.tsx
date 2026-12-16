import { ImageResponse } from "next/og";
import { pwaIconMark } from "@/lib/pwa-icon";
import { SPLASH_LOOK, splashSizes } from "@/lib/splash";

export const runtime = "edge";

const ALLOWED = new Set(splashSizes());

/** The launch screen iOS shows while the home-screen app opens: the
 * Docket mark on a soft background, like a native app. Light and dark, the
 * same picture as the page's own hand-off (#launch-splash). */
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  if (!ALLOWED.has(size)) return new Response("Not found", { status: 404 });
  const dark = size.endsWith("-dark");
  const [width, height] = size.replace("-dark", "").split("x").map(Number);
  const look = SPLASH_LOOK[dark ? "dark" : "light"];
  // Sized by the short side, so an iPad on its side looks the same.
  const icon = Math.round(Math.min(width, height) * 0.26);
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
          background: `linear-gradient(180deg, ${look.from} 0%, ${look.to} 100%)`,
        }}
      >
        <div style={{ width: icon, height: icon, borderRadius: icon * 0.24, overflow: "hidden", display: "flex", boxShadow: dark ? "0 30px 80px -20px rgba(0,0,0,0.7)" : "0 30px 80px -20px rgba(35,131,226,0.55)" }}>
          {pwaIconMark()}
        </div>
        <div style={{ marginTop: icon * 0.32, fontSize: icon * 0.3, fontWeight: 700, color: look.text, letterSpacing: -2 }}>Docket</div>
      </div>
    ),
    { width, height, headers: { "Cache-Control": "public, max-age=31536000, immutable" } }
  );
}
