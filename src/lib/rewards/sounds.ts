"use client";

/** Tiny synthesized check-off sounds (Web Audio, no files). Quiet by
 * design, and only played when the student has equipped one. */
let ctx: AudioContext | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType = "sine", gain = 0.05, slideTo?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + dur + 0.03);
}

export function playRewardSound(id: string | null | undefined) {
  if (!id) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  switch (id) {
    case "sound-jingle": {
      // "Jingle bells": three bright bell notes with a shake of sleigh bells.
      const bell = (f: number, at: number, g = 0.05) => {
        tone(c, f, at, 0.9, "sine", g);
        tone(c, f * 2.76, at, 0.35, "sine", g * 0.35);
        tone(c, f * 5.4, at, 0.18, "sine", g * 0.15);
      };
      bell(1318.5, t);
      bell(1318.5, t + 0.16);
      bell(1318.5, t + 0.32, 0.06);
      const n = Math.floor(c.sampleRate * 0.5);
      const buf = c.createBuffer(1, n, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2) * (0.6 + 0.4 * Math.sin(i / 380));
      const src = c.createBufferSource();
      src.buffer = buf;
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 6000;
      const g = c.createGain();
      g.gain.value = 0.035;
      src.connect(hp).connect(g).connect(c.destination);
      src.start(t);
      break;
    }
    case "sound-sleighbells":
      [0, 0.05, 0.11, 0.16, 0.24].forEach((d, i) => { tone(c, 2637 + (i % 2) * 300, t + d, 0.18, "triangle", 0.022); tone(c, 3520, t + d + 0.01, 0.12, "sine", 0.012); });
      break;
    case "sound-musicbox":
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(c, f, t + i * 0.12, 0.7, "sine", 0.04));
      break;
    case "sound-pop":
      tone(c, 520, t, 0.12, "sine", 0.07, 180);
      break;
    case "sound-chime":
      tone(c, 880, t, 0.5, "sine", 0.045);
      tone(c, 1318.5, t + 0.09, 0.6, "sine", 0.04);
      break;
    case "sound-arcade":
      tone(c, 988, t, 0.07, "square", 0.025);
      tone(c, 1318.5, t + 0.07, 0.22, "square", 0.025);
      break;
    case "sound-harp":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, f, t + i * 0.07, 0.55, "triangle", 0.045));
      break;
    case "sound-bubble":
      [600, 760, 940].forEach((f, i) => tone(c, f, t + i * 0.06, 0.09, "sine", 0.06, f * 0.45));
      break;
    case "sound-marimba":
      tone(c, 659.25, t, 0.32, "sine", 0.06);
      tone(c, 987.77, t + 0.09, 0.4, "sine", 0.05);
      break;
    case "sound-zen":
      tone(c, 432, t, 1.6, "sine", 0.05);
      tone(c, 864, t, 1.2, "sine", 0.015);
      break;
    case "sound-levelup":
      [523.25, 659.25, 783.99].forEach((f, i) => tone(c, f, t + i * 0.08, 0.12, "square", 0.022));
      tone(c, 1046.5, t + 0.26, 0.35, "square", 0.025);
      break;
    case "sound-boarding":
      tone(c, 698.46, t, 0.55, "sine", 0.05);
      tone(c, 554.37, t + 0.32, 0.8, "sine", 0.05);
      break;
    case "sound-glass":
      tone(c, 1567.98, t, 1.1, "sine", 0.045);
      tone(c, 2349.32, t + 0.01, 0.8, "sine", 0.018);
      tone(c, 3135.96, t + 0.02, 0.5, "sine", 0.008);
      break;
    case "sound-encore":
      [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(c, f, t + i * 0.05, 0.7, "triangle", 0.035));
      tone(c, 1174.66, t + 0.24, 0.6, "sine", 0.025);
      break;
    case "sound-fanfare":
      [392, 523.25, 659.25].forEach((f, i) => tone(c, f, t + i * 0.1, 0.16, "sawtooth", 0.02));
      tone(c, 783.99, t + 0.32, 0.6, "sawtooth", 0.022);
      break;
  }
}
