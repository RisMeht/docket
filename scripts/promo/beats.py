"""Fits the film to a real song: finds its tempo and first downbeat, then
writes the piece the film plays to (from the downbeat, faded out at the end).

    afconvert -f WAVE -d LEI16@44100 -c 2 song.mp3 song.wav   # macOS, any format in
    python3 scripts/promo/beats.py song.wav out.wav [--start 12.5] [--bpm 124]

--start skips into the song (say, to begin on a quieter part); --bpm
overrides the tempo it finds. Prints the bar length and offset that
render.mjs takes (--bar, --offset), so every cut lands on a downbeat.
"""
import json
import sys
import wave
import numpy as np

FILM_BARS = 25  # the film is 25 bars long (two seconds each at 120 BPM)

def read(path):
    with wave.open(path) as w:
        sr, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float64) / 32768
    return sr, x.reshape(-1, ch) if ch > 1 else np.stack([x, x], axis=1)

def onset_envelope(mono, sr, hop=512):
    """Spectral flux: how much new energy arrives in each short window."""
    n = 2048
    frames = range(0, len(mono) - n, hop)
    window = np.hanning(n)
    prev = None
    env = []
    for i in frames:
        mag = np.log1p(np.abs(np.fft.rfft(mono[i:i + n] * window))[:400] * 10)
        env.append(0.0 if prev is None else np.maximum(0, mag - prev).sum())
        prev = mag
    env = np.array(env)
    return (env - env.mean()) / (env.std() + 1e-9), sr / hop

def tempo(env, rate, lo=85, hi=160):
    ac = np.correlate(env, env, "full")[len(env) - 1:]
    lags = np.arange(len(ac))
    bpms = 60 * rate / np.maximum(lags, 1)
    ok = (bpms >= lo) & (bpms <= hi)
    # Prefer tempos near 120, where the film's pacing was designed.
    weight = np.exp(-0.5 * (np.log2(np.maximum(bpms, 1) / 120) / 0.6) ** 2)
    best = lags[ok][np.argmax((ac * weight)[ok])]
    return 60 * rate / best

def refine(env, rate, bpm, span=60.0):
    """Nudge the tempo to the value whose beat grid lines up best with the
    onsets across the whole film, so cuts don't drift late by the end."""
    best, best_score = bpm, -1e9
    for cand in np.arange(bpm - 1.5, bpm + 1.5, 0.01):
        beat = 60 / cand
        grid = np.arange(0, span, beat)
        for phase in np.arange(0, beat, 0.01):
            idx = ((phase + grid) * rate).astype(int)
            idx = idx[idx < len(env)]
            score = env[idx].mean()
            if score > best_score:
                best, best_score = cand, score
    return best

def chroma(mono, sr, a, b):
    """How much of each of the twelve notes sounds between a and b seconds."""
    seg = mono[int(a * sr):int(b * sr)]
    if len(seg) < 256: return np.zeros(12)
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg))))
    f = np.fft.rfftfreq(len(seg), 1 / sr)
    keep = (f > 60) & (f < 2000)
    pc = np.round(12 * np.log2(f[keep] / 440)).astype(int) % 12
    c = np.bincount(pc, weights=spec[keep] ** 2, minlength=12)
    return c / (np.linalg.norm(c) + 1e-9)

def downbeat(env, rate, bpm, mono, sr, search=24.0):
    """Line the beat grid up with the onsets, then take as the downbeat the
    beat where the harmony changes most: songs change chords on the one."""
    beat = 60 / bpm
    best_phase, best_score = 0.0, -1e9
    for phase in np.arange(0, beat, 0.005):
        idx = ((phase + np.arange(0, search, beat)) * rate).astype(int)
        idx = idx[idx < len(env)]
        score = env[idx].sum()
        if score > best_score:
            best_phase, best_score = phase, score
    beats = best_phase + np.arange(0, search, beat)
    chromas = [chroma(mono, sr, b, b + beat) for b in beats]
    change = np.array([0.0] + [1 - float(np.dot(chromas[i], chromas[i - 1])) for i in range(1, len(chromas))])
    strength = np.array([env[min(int(b * rate), len(env) - 1)] for b in beats])
    scores = []
    for k in range(4):
        sel = np.arange(k, len(beats), 4)
        sel = sel[sel > 0]
        scores.append(change[sel].mean() * 2 + strength[sel].mean() * 0.1)
    return best_phase + int(np.argmax(scores)) * beat

def main():
    args = sys.argv[1:]
    src, out = args[0], args[1]
    start = float(args[args.index("--start") + 1]) if "--start" in args else 0.0
    forced = float(args[args.index("--bpm") + 1]) if "--bpm" in args else None
    sr, x = read(src)
    x = x[int(start * sr):]
    env, rate = onset_envelope(x.mean(axis=1), sr)
    bpm = forced or refine(env, rate, tempo(env, rate))
    first = downbeat(env, rate, bpm, x.mean(axis=1), sr)
    bar = 4 * 60 / bpm
    length = FILM_BARS * bar
    piece = x[int(first * sr): int((first + length) * sr)]
    if len(piece) < int(length * sr * 0.98):
        sys.exit(f"The song is too short from there: needs {length:.1f}s after the first downbeat.")
    # Fade the last three seconds so the film ends cleanly.
    t = np.arange(len(piece)) / sr
    piece = piece * np.clip((length - t) / 3.0, 0, 1)[:, None]
    piece *= 0.89 / (np.abs(piece).max() + 1e-9)
    with wave.open(out, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((piece * 32767).astype("<i2").tobytes())
    print(json.dumps({"bpm": round(bpm, 2), "bar": round(bar, 4), "offset": 0, "songStart": round(start + first, 3), "length": round(length, 2)}))

if __name__ == "__main__":
    main()
