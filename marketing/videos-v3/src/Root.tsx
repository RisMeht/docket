import React from "react";
import { Composition } from "remotion";
import { FPS, H, W } from "./theme";
import { allVideos } from "./videos";
import { layout, Video } from "./Video";

export const Root: React.FC = () => (
  <>
    {allVideos.map((spec) => (
      <Composition
        key={spec.id}
        id={spec.id}
        component={Video}
        durationInFrames={layout(spec).total}
        fps={FPS}
        width={W}
        height={H}
        defaultProps={{ spec }}
      />
    ))}
  </>
);
