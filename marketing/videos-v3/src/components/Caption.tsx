import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT, INDIGO, INK, RED, SAFE } from "../theme";

export type CaptionStyle = "box" | "native" | "big" | "red" | "white-box";
export type CaptionSpec = { text: string; style?: CaptionStyle; y?: number; size?: number; instant?: boolean };

/**
 * Kinetic caption: words pop in one after another (2 frames apart) and lines sit in
 * rounded boxes, the way Quizlet and Knowunity ads do it. Text stays inside SAFE.
 * Use "\n" to force a line break and *word* to highlight a word.
 */
export const Caption: React.FC<CaptionSpec & { delay?: number }> = ({ text, style = "box", y = 250, size, delay = 0, instant }) => {
  // the hook caption is fully on screen at frame 0 (it only settles from a slight scale)
  const frame = useCurrentFrame() - delay + (instant ? 40 : 0);
  const raw = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fontSize = size ?? (style === "big" ? 104 : style === "native" ? 62 : 66);
  const lines = text.split("\n");
  let wordIndex = 0;
  const boxBg = style === "box" ? INDIGO : style === "red" ? RED : style === "white-box" ? "#ffffff" : "transparent";
  const color = style === "white-box" ? INK : "#ffffff";
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.left,
        width: SAFE.right - SAFE.left,
        top: y,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: style === "native" ? 4 : 14,
        fontFamily: FONT,
        fontWeight: style === "native" ? 800 : 900,
        fontSize,
        lineHeight: 1.08,
        letterSpacing: style === "big" ? -3 : -1.2,
        textAlign: "center",
        transform: instant ? `scale(${interpolate(raw, [0, 6], [1.08, 1], { extrapolateRight: "clamp" })})` : undefined,
      }}
    >
      {lines.map((line, li) => {
        const words = line.split(" ").filter(Boolean);
        const lineStart = wordIndex;
        const boxIn = spring({ frame: frame - lineStart * 2, fps, config: { damping: 14, mass: 0.6 } });
        return (
          <div
            key={li}
            style={{
              background: boxBg,
              color,
              padding: style === "native" || style === "big" ? 0 : "10px 26px 14px",
              borderRadius: 22,
              transform: `scale(${interpolate(boxIn, [0, 1], [0.7, 1])})`,
              opacity: boxIn,
              boxShadow: boxBg !== "transparent" ? "0 10px 30px rgba(20,70,150,0.25)" : undefined,
              textShadow:
                style === "native" || style === "big"
                  ? "0 0 2px #000, 0 0 2px #000, 0 3px 0 #000, 3px 0 0 #000, -3px 0 0 #000, 0 -3px 0 #000, 0 6px 18px rgba(0,0,0,.45)"
                  : undefined,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              columnGap: fontSize * 0.26,
            }}
          >
            {words.map((w) => {
              const i = wordIndex++;
              const s = spring({ frame: frame - i * 2, fps, config: { damping: 12, mass: 0.5 } });
              const hl = w.startsWith("*") && w.endsWith("*");
              const word = hl ? w.slice(1, -1) : w;
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    opacity: s,
                    transform: `translateY(${interpolate(s, [0, 1], [18, 0])}px)`,
                    color: hl ? (style === "white-box" ? INDIGO : "#ffe14d") : undefined,
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
