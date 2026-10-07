"use client";

import { Suspense } from "react";
import { notFound, useSearchParams } from "next/navigation";
import { StaticScene } from "@/components/scene-background";
import { SCENES, type Scene } from "@/components/theme-provider";

/** Dev only: one scene, full screen and still, for scripts/scene-thumbs.mjs
 * to photograph into public/scenes/. Not served in production. */
function Shot() {
  const params = useSearchParams();
  const scene = params.get("scene");
  if (process.env.NODE_ENV === "production" || !scene || scene === "classic" || !SCENES.some((s) => s.id === scene)) notFound();
  return (
    <div className={`scene-shot fixed inset-0 z-[9999]${params.get("bake") ? " scene-bake" : ""}`} data-scene={scene} data-scene-theme={params.get("mode") === "dark" ? "dark" : "light"}>
      <StaticScene scene={scene as Exclude<Scene, "classic" | "custom">} />
    </div>
  );
}

export default function SceneShot() {
  return (
    <Suspense>
      <Shot />
    </Suspense>
  );
}
