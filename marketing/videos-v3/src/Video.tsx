import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { grid, TrackName } from "./beats";
import { Caption, CaptionSpec } from "./components/Caption";
import { Chaos, Notifs } from "./components/Chaos";
import { Phone, Zoom } from "./components/Phone";
import { bloom, FONT, INDIGO, INK } from "./theme";

export type Sfx = "whoosh" | "pop" | "tick" | "ding" | "error" | "notif" | "coins" | "riser" | "thud";

export type Shot =
  | { kind: "phone"; clip: string; from: number; rate?: number; zoom?: Zoom; enter?: "rise" | "pop" | "none"; bg?: "bloom" | "dark" | "gray"; top?: number; width?: number; tilt?: number }
  | { kind: "chaos"; variant?: "assignments" | "missing" | "tabs" }
  | { kind: "notifs"; every?: number }
  | { kind: "type"; text: string; sub?: string; bg?: string; color?: string; size?: number }
  | { kind: "split"; left: Shot; right: Shot; labels?: [string, string]; timers?: [string, string] }
  | { kind: "end" };

export type ShotEntry = Shot & {
  beats: number;
  sfx?: Sfx[]; // played at the start of the shot
  cap?: CaptionSpec; // caption over the whole shot
  cap2?: CaptionSpec & { at: number }; // second caption, `at` beats into the shot
  sfxAt?: { at: number; s: Sfx }[]; // extra sounds, `at` beats into the shot
};

export type VideoSpec = {
  id: string;
  title: string;
  track: TrackName;
  shots: ShotEntry[];
  musicVolume?: number;
};

const Bg: React.FC<{ kind?: "bloom" | "dark" | "gray" }> = ({ kind = "bloom" }) => (
  <AbsoluteFill style={{ background: kind === "dark" ? "radial-gradient(900px 900px at 50% 40%, #123c70 0%, #06142a 70%)" : kind === "gray" ? "#d5d8dc" : bloom }} />
);

const TypeCard: React.FC<{ text: string; sub?: string; bg?: string; color?: string; size?: number }> = ({ text, sub, bg = INDIGO, color = "#fff", size = 150 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 11, mass: 0.6 } });
  return (
    <AbsoluteFill style={{ background: bg, alignItems: "center", justifyContent: "center", fontFamily: FONT }}>
      <div style={{ position: "absolute", left: 70, width: 880, top: 0, bottom: 380, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        <div style={{ color, fontWeight: 900, fontSize: size, lineHeight: 0.98, letterSpacing: -size * 0.04, transform: `scale(${interpolate(s, [0, 1], [1.18, 1])})`, whiteSpace: "pre-line" }}>{text}</div>
        {sub && <div style={{ color, opacity: 0.85 * s, fontSize: 52, fontWeight: 700, marginTop: 34, whiteSpace: "pre-line", lineHeight: 1.15 }}>{sub}</div>}
      </div>
    </AbsoluteFill>
  );
};

export const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const icon = spring({ frame, fps, config: { damping: 10, mass: 0.7 } });
  const t1 = spring({ frame: frame - 6, fps, config: { damping: 14 } });
  const t2 = spring({ frame: frame - 12, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ background: bloom, fontFamily: FONT, alignItems: "center" }}>
      <div style={{ position: "absolute", left: 70, width: 880, top: 430, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <Img src={staticFile("icon.svg")} style={{ width: 260, height: 260, transform: `scale(${icon}) rotate(${interpolate(icon, [0, 1], [-25, 0])}deg)`, filter: "drop-shadow(0 30px 50px rgba(35,131,226,0.45))" }} />
        <div style={{ marginTop: 50, fontSize: 150, fontWeight: 900, color: INK, letterSpacing: -6, opacity: t1, transform: `translateY(${interpolate(t1, [0, 1], [40, 0])}px)` }}>Docket</div>
        <div style={{ marginTop: 10, fontSize: 46, fontWeight: 700, color: "#3d5170", opacity: t2, whiteSpace: "nowrap" }}>Your Canvas classes, finally clear.</div>
        <div style={{ marginTop: 56, fontSize: 64, fontWeight: 900, color: "#fff", background: INDIGO, padding: "18px 44px 24px", borderRadius: 999, opacity: t2, transform: `scale(${interpolate(t2, [0, 1], [0.8, 1])})`, boxShadow: "0 20px 50px rgba(90,84,216,.4)" }}>
          Free · docketplanner.me
        </div>
      </div>
      <div style={{ position: "absolute", top: 1440, width: "100%", textAlign: "center", fontSize: 30, color: "#5f718c", fontWeight: 600 }}>Not affiliated with Instructure</div>
    </AbsoluteFill>
  );
};

const Label: React.FC<{ text: string; dark?: boolean; x: number; timer?: string }> = ({ text, dark, x, timer }) => (
  <div style={{ position: "absolute", top: 250, left: x, width: 540, display: "flex", flexDirection: "column", alignItems: "center", gap: 12, fontFamily: FONT }}>
    <div style={{ fontSize: 54, fontWeight: 900, color: "#fff", background: dark ? "#55606b" : INDIGO, padding: "8px 30px 12px", borderRadius: 999 }}>{text}</div>
    {timer && <div style={{ fontSize: 46, fontWeight: 800, color: dark ? "#c62828" : "#1b8a4b", background: "#fff", padding: "4px 20px", borderRadius: 16, fontVariantNumeric: "tabular-nums" }}>{timer}</div>}
  </div>
);

const ShotView: React.FC<{ shot: Shot }> = ({ shot }) => {
  switch (shot.kind) {
    case "phone":
      return (
        <AbsoluteFill>
          <Bg kind={shot.bg} />
          <Phone clip={shot.clip} from={shot.from} rate={shot.rate} zoom={shot.zoom} enter={shot.enter} top={shot.top} width={shot.width} tilt={shot.tilt} />
        </AbsoluteFill>
      );
    case "chaos":
      return <Chaos variant={shot.variant} />;
    case "notifs":
      return <Notifs every={shot.every} />;
    case "type":
      return <TypeCard {...shot} />;
    case "end":
      return <EndCard />;
    case "split":
      return (
        <AbsoluteFill>
          <div style={{ position: "absolute", left: 0, top: 0, width: 540, height: 1920, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: -270, top: 0, width: 1080, height: 1920, transform: "scale(1)", transformOrigin: "50% 50%" }}>
              <ShotView shot={shot.left} />
            </div>
          </div>
          <div style={{ position: "absolute", left: 540, top: 0, width: 540, height: 1920, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: -270, top: 0, width: 1080, height: 1920 }}>
              <ShotView shot={shot.right} />
            </div>
          </div>
          <div style={{ position: "absolute", left: 537, top: 0, width: 6, height: 1920, background: "#fff" }} />
          {shot.labels && (
            <>
              <Label text={shot.labels[0]} dark x={0} timer={shot.timers?.[0]} />
              <Label text={shot.labels[1]} x={540} timer={shot.timers?.[1]} />
            </>
          )}
        </AbsoluteFill>
      );
  }
};

/** Running timer text for split races, e.g. "0:01.4". */
export const raceTimer = (frame: number, stopAt: number | null) => {
  const f = stopAt === null ? frame : Math.min(frame, stopAt);
  const s = f / 30;
  return `0:${String(Math.floor(s)).padStart(2, "0")}.${Math.floor((s % 1) * 10)}${stopAt !== null && frame >= stopAt ? " ✓" : ""}`;
};

const SplitRace: React.FC<{ shot: Extract<Shot, { kind: "split" }>; stopLeft: number | null; stopRight: number | null }> = ({ shot, stopLeft, stopRight }) => {
  const frame = useCurrentFrame();
  return <ShotView shot={{ ...shot, timers: shot.timers ?? [raceTimer(frame, stopLeft), raceTimer(frame, stopRight)] }} />;
};

export function layout(spec: VideoSpec) {
  const g = grid(spec.track);
  let beat = 0;
  const placed = spec.shots.map((s) => {
    const start = beat === 0 ? 0 : g.frameOf(beat);
    beat += s.beats;
    const end = g.frameOf(beat);
    return { shot: s, start, dur: end - start };
  });
  return { placed, total: placed[placed.length - 1].start + placed[placed.length - 1].dur, g };
}

export const Video: React.FC<{ spec: VideoSpec }> = ({ spec }) => {
  const { placed, total, g } = layout(spec);
  const frame = useCurrentFrame();
  const vol = spec.musicVolume ?? 0.75;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio
        src={staticFile(`music/${spec.track}.mp3`)}
        trimBefore={Math.round(g.bestStart * 30)}
        volume={(f) => vol * interpolate(f, [0, 4, total - 20, total], [0.6, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
      />
      {placed.map(({ shot, start, dur }, i) => (
        <Sequence key={i} from={start} durationInFrames={dur}>
          {shot.kind === "split" ? (
            <SplitRace shot={shot} stopLeft={null} stopRight={Math.round(g.beatFrames * 2)} />
          ) : (
            <ShotView shot={shot} />
          )}
          {shot.cap && <Caption {...shot.cap} instant={i === 0 || shot.cap.instant} />}
          {shot.cap2 && (
            <Sequence from={Math.round(shot.cap2.at * g.beatFrames)}>
              <Caption {...shot.cap2} />
            </Sequence>
          )}
          {(shot.sfx ?? []).map((s, k) => (
            <Audio key={k} src={staticFile(`sfx/${s}.wav`)} volume={s === "whoosh" ? 0.45 : s === "notif" ? 0.5 : 0.7} />
          ))}
          {(shot.sfxAt ?? []).map(({ at, s }, k) => (
            <Sequence key={"a" + k} from={Math.round(at * g.beatFrames)}>
              <Audio src={staticFile(`sfx/${s}.wav`)} volume={0.6} />
            </Sequence>
          ))}
          {shot.kind === "notifs" &&
            Array.from({ length: 7 }).map((_, k) => (
              <Sequence key={"n" + k} from={k * 2 * (shot.every ?? 4)}>
                <Audio src={staticFile("sfx/notif.wav")} volume={0.35} />
              </Sequence>
            ))}
        </Sequence>
      ))}
      {/* frame counter guard: keep at least something drawn */}
      <div style={{ display: frame < 0 ? "block" : "none" }} />
    </AbsoluteFill>
  );
};
