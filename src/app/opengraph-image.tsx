import { ImageResponse } from "next/og";

export const alt = "Docket — the free, calm planner for Canvas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(160deg, #e8f4ff 0%, #ffffff 45%, #f3ecff 100%)",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "#1b76d0",
              color: "white",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 40,
              fontWeight: 700,
            }}
          >
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, color: "#1f1e1b" }}>Docket</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 800, color: "#1f1e1b", letterSpacing: -3, lineHeight: 1.02 }}>Your Canvas,</div>
          <div style={{ display: "flex", alignItems: "center", fontSize: 84, fontWeight: 800, letterSpacing: -3, lineHeight: 1.1 }}>
            <span style={{ color: "#1f1e1b" }}>actually&nbsp;</span>
            <span style={{ color: "#1b76d0" }}>organized.</span>
          </div>
          <div style={{ marginTop: 24, fontSize: 32, color: "#6b6a67" }}>Every assignment, due date and grade in one calm planner. Free.</div>
        </div>
      </div>
    ),
    size
  );
}
