import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#2383E2",
        }}
      >
        <svg width="126" height="126" viewBox="0 0 32 32" fill="none">
          <rect x="8" y="8.5" width="16" height="2.4" rx="1.2" fill="white" fillOpacity="0.55" />
          <path d="M10 17.5L14 21.5L22 12.5" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
