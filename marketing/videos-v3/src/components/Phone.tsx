import React from "react";
import { interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export type Zoom = { s: number; x: number; y: number }; // scale and focus point (0..1 of the screen)

/**
 * Simulator footage inside a phone body. Footage is 720x1566 (iPhone 17 Pro ratio).
 * `zoom` punches in toward a point over the shot; `enter` picks how the phone arrives.
 */
export const Phone: React.FC<{
  clip: string;
  from: number;
  rate?: number;
  width?: number;
  top?: number;
  zoom?: Zoom;
  enter?: "rise" | "pop" | "none";
  tilt?: number;
}> = ({ clip, from, rate = 1, width = 640, top = 430, zoom, enter = "pop", tilt = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const screenW = width - 32;
  const screenH = Math.round(screenW * (1566 / 720));
  const s = spring({ frame, fps, config: { damping: 15, mass: 0.7 } });
  const enterY = enter === "rise" ? interpolate(s, [0, 1], [260, 0]) : 0;
  const enterS = enter === "pop" ? interpolate(s, [0, 1], [0.9, 1]) : 1;
  const z = zoom ? interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [1, zoom.s], { extrapolateRight: "clamp" }) : 1;
  return (
    <div
      style={{
        position: "absolute",
        left: (1080 - width) / 2,
        top,
        width,
        height: screenH + 32,
        borderRadius: 96,
        background: "#0d0d12",
        padding: 16,
        boxShadow: "0 40px 90px rgba(15,60,140,0.35), 0 0 0 3px #2b2a33 inset",
        transform: `translateY(${enterY}px) scale(${enterS * z}) rotate(${tilt}deg)`,
        transformOrigin: zoom ? `${zoom.x * 100}% ${zoom.y * 100}%` : "50% 40%",
      }}
    >
      <div style={{ width: screenW, height: screenH, borderRadius: 80, overflow: "hidden", background: "#eef5ff" }}>
        <OffthreadVideo
          src={staticFile(`footage/${clip}.mp4`)}
          trimBefore={Math.round(from * 30)}
          playbackRate={rate}
          muted
          style={{ width: screenW, height: screenH, objectFit: "cover" }}
        />
      </div>
    </div>
  );
};
