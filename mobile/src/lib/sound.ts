import { File, Paths } from "expo-file-system";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import Storage from "expo-sqlite/kv-store";

/*
 * Docket's check-off sounds, the same tiny synthesized tones the website
 * plays with Web Audio (src/lib/rewards/sounds.ts), rendered once into
 * short WAV files on the phone. They play only when the student has a
 * sound equipped and hasn't turned on calm mode, exactly like the web.
 */

type Wave = "sine" | "square" | "triangle" | "sawtooth";
type Tone = [freq: number, at: number, dur: number, wave?: Wave, gain?: number, slideTo?: number];

const RECIPES: Record<string, () => { tones: Tone[]; noise?: [at: number, dur: number, gain: number] }> = {
  "sound-pop": () => ({ tones: [[520, 0, 0.12, "sine", 0.07, 180]] }),
  "sound-chime": () => ({ tones: [[880, 0, 0.5, "sine", 0.045], [1318.5, 0.09, 0.6, "sine", 0.04]] }),
  "sound-arcade": () => ({ tones: [[988, 0, 0.07, "square", 0.025], [1318.5, 0.07, 0.22, "square", 0.025]] }),
  "sound-harp": () => ({ tones: [523.25, 659.25, 783.99, 1046.5].map((f, i): Tone => [f, i * 0.07, 0.55, "triangle", 0.045]) }),
  "sound-bubble": () => ({ tones: [600, 760, 940].map((f, i): Tone => [f, i * 0.06, 0.09, "sine", 0.06, f * 0.45]) }),
  "sound-marimba": () => ({ tones: [[659.25, 0, 0.32, "sine", 0.06], [987.77, 0.09, 0.4, "sine", 0.05]] }),
  "sound-zen": () => ({ tones: [[432, 0, 1.6, "sine", 0.05], [864, 0, 1.2, "sine", 0.015]] }),
  "sound-musicbox": () => ({ tones: [1046.5, 1318.5, 1568, 2093].map((f, i): Tone => [f, i * 0.12, 0.7, "sine", 0.04]) }),
  "sound-levelup": () => ({ tones: [...[523.25, 659.25, 783.99].map((f, i): Tone => [f, i * 0.08, 0.12, "square", 0.022]), [1046.5, 0.26, 0.35, "square", 0.025]] }),
  "sound-boarding": () => ({ tones: [[698.46, 0, 0.55, "sine", 0.05], [554.37, 0.32, 0.8, "sine", 0.05]] }),
  "sound-glass": () => ({ tones: [[1567.98, 0, 1.1, "sine", 0.045], [2349.32, 0.01, 0.8, "sine", 0.018], [3135.96, 0.02, 0.5, "sine", 0.008]] }),
  "sound-encore": () => ({ tones: [...[392, 493.88, 587.33, 783.99].map((f, i): Tone => [f, i * 0.05, 0.7, "triangle", 0.035]), [1174.66, 0.24, 0.6, "sine", 0.025]] }),
  "sound-fanfare": () => ({ tones: [...[392, 523.25, 659.25].map((f, i): Tone => [f, i * 0.1, 0.16, "sawtooth", 0.02]), [783.99, 0.32, 0.6, "sawtooth", 0.022]] }),
  "sound-sleighbells": () => ({ tones: [0, 0.05, 0.11, 0.16, 0.24].flatMap((d, i): Tone[] => [[2637 + (i % 2) * 300, d, 0.18, "triangle", 0.022], [3520, d + 0.01, 0.12, "sine", 0.012]]) }),
  "sound-jingle": () => ({
    tones: [0, 0.16, 0.32].flatMap((at, i): Tone[] => {
      const g = i === 2 ? 0.06 : 0.05;
      return [[1318.5, at, 0.9, "sine", g], [1318.5 * 2.76, at, 0.35, "sine", g * 0.35], [1318.5 * 5.4, at, 0.18, "sine", g * 0.15]];
    }),
    noise: [0, 0.5, 0.035],
  }),
};

export const SOUND_IDS = Object.keys(RECIPES);

const RATE = 22050;
// Web Audio gains are tiny; WAV needs headroom-scaled loudness.
const LOUD = 6;

function osc(wave: Wave, phase: number): number {
  const p = phase - Math.floor(phase);
  if (wave === "square") return p < 0.5 ? 1 : -1;
  if (wave === "triangle") return 1 - 4 * Math.abs(p - 0.5);
  if (wave === "sawtooth") return 2 * p - 1;
  return Math.sin(2 * Math.PI * p);
}

function render(id: string): Uint8Array | null {
  const recipe = RECIPES[id]?.();
  if (!recipe) return null;
  const end = Math.max(...recipe.tones.map(([, at, dur]) => at + dur + 0.05), recipe.noise ? recipe.noise[0] + recipe.noise[1] : 0);
  const n = Math.ceil(end * RATE);
  const buf = new Float32Array(n);
  for (const [freq, at, dur, wave = "sine", gain = 0.05, slideTo] of recipe.tones) {
    const s0 = Math.floor(at * RATE);
    const len = Math.floor(dur * RATE);
    let phase = 0;
    for (let i = 0; i < len && s0 + i < n; i++) {
      const x = i / len;
      const f = slideTo ? freq * Math.pow(slideTo / freq, x) : freq;
      phase += f / RATE;
      // Same envelope as the web: 12ms exponential attack, exponential decay.
      const tSec = i / RATE;
      const env = tSec < 0.012 ? Math.pow(gain / 0.0001, tSec / 0.012) * 0.0001 : gain * Math.pow(0.0001 / gain, (tSec - 0.012) / Math.max(0.001, dur - 0.012));
      buf[s0 + i] += osc(wave, phase) * env * LOUD;
    }
  }
  if (recipe.noise) {
    const [at, dur, gain] = recipe.noise;
    const s0 = Math.floor(at * RATE);
    const len = Math.floor(dur * RATE);
    let prev = 0;
    for (let i = 0; i < len && s0 + i < n; i++) {
      const w = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const hp = w - prev; // crude high-pass for the sleigh-bell shimmer
      prev = w;
      buf[s0 + i] += hp * gain * LOUD;
    }
  }
  const bytes = new Uint8Array(44 + n * 2);
  const v = new DataView(bytes.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, buf[i])) * 32767, true);
  return bytes;
}

const players = new Map<string, AudioPlayer>();
let modeSet = false;

/** Plays one of Docket's sounds by id (a shop item id like "sound-chime"). */
export function playSound(id: string | null | undefined) {
  if (!id) return;
  try {
    if (!modeSet) {
      modeSet = true;
      // Mixes with music and respects the silent switch, like a UI sound.
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }).catch(() => {});
    }
    let p = players.get(id);
    if (!p) {
      const file = new File(Paths.cache, `docket-${id}-v1.wav`);
      if (!file.exists) {
        const bytes = render(id);
        if (!bytes) return;
        file.create({ overwrite: true });
        file.write(bytes);
      }
      p = createAudioPlayer(file.uri);
      players.set(id, p);
    }
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // Sound is a nicety; never let it break a check-off.
  }
}

/** The check-off sound: the student's equipped sound unless calm mode is on
 * (read from the rewards state the app already keeps). */
export function playDone() {
  try {
    const raw = Storage.getItemSync("docket.rewards.v1");
    if (!raw) return;
    const s = JSON.parse(raw) as { equipped?: { sound?: string | null }; prefs?: { calm?: boolean } };
    if (s.prefs?.calm) return;
    playSound(s.equipped?.sound ?? null);
  } catch {}
}
