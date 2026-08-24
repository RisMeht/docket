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
          <rect x="10" y="4" width="3" height="7" rx="1.5" fill="white" />
          <rect x="19" y="4" width="3" height="7" rx="1.5" fill="white" />
          <rect x="7" y="9" width="18" height="17" rx="3" fill="white" fillOpacity="0.16" stroke="white" strokeWidth="1.6" />
          <line x1="7" y1="14.2" x2="25" y2="14.2" stroke="white" strokeWidth="1.6" />
          <rect x="12" y="17" width="8" height="6" rx="1.8" fill="white" />
          <path d="M13.8 20.1L15.2 21.5L18.3 18.2" stroke="#2383E2" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
