"use client";

import { useTheme } from "@/components/theme-provider";

export function SceneBackground() {
  const { scene } = useTheme();
  if (scene === "classic") return null;

  return (
    <div className="scene-backdrop" aria-hidden="true">
      <div
        className="scene-blob"
        style={{
          top: "-12%",
          left: "-10%",
          width: "52vw",
          height: "52vw",
          background: "var(--scene-blob-1)",
          animation: "drift-a 26s ease-in-out infinite",
        }}
      />
      <div
        className="scene-blob"
        style={{
          top: "18%",
          right: "-14%",
          width: "44vw",
          height: "44vw",
          background: "var(--scene-blob-2)",
          animation: "drift-b 32s ease-in-out infinite",
        }}
      />
      <div
        className="scene-blob"
        style={{
          bottom: "-18%",
          left: "22%",
          width: "48vw",
          height: "48vw",
          background: "var(--scene-blob-3)",
          animation: "drift-c 29s ease-in-out infinite",
        }}
      />
    </div>
  );
}
