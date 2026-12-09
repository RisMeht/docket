import analysis from "../music/analysis.json";
import { FPS } from "./theme";

export type TrackName = keyof typeof analysis;
export const tracks = analysis;

/** Beat grid for a track that starts playing at its bestStart. */
export function grid(track: TrackName) {
  const t = analysis[track];
  const phase = (((t.beat0 - t.bestStart) % t.beat) + t.beat) % t.beat;
  // frame of beat k after the video starts (beat 0 = first beat after frame 0)
  const frameOf = (k: number) => Math.round((phase + k * t.beat) * FPS);
  return { ...t, phase, frameOf, beatFrames: t.beat * FPS };
}
