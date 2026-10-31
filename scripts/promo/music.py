"""The promo film's soundtrack, synthesized from scratch (no samples, so
nothing to license). 120 BPM in D major, 50 seconds, laid out on the film's
two-second bars: a soft intro under the opening words, drums when the Mac
rises (8s), a melody for the iPhone (30s), a riser into the logo hit (42s).

    python3 scripts/promo/music.py out.wav
"""
import sys
import wave
import numpy as np

SR = 44100
LENGTH = 50.0
BEAT = 0.5
BAR = 2.0
N = int(SR * (LENGTH + 3))
rng = np.random.default_rng(7)

music = np.zeros((N, 2))   # pads, keys, plucks, melody: gets reverb
drums = np.zeros((N, 2))   # kept drier
bass = np.zeros(N)

def hz(note):
    names = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    name, octave = note[:-1], int(note[-1])
    return 440.0 * 2 ** ((names[name] + 12 * (octave + 1) - 69) / 12)

def add(buf, start, sig, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= len(buf): return
    sig = sig[: len(buf) - i] * gain
    if sig.ndim == 2:
        buf[i:i + len(sig)] += sig
    elif buf.ndim == 1:
        buf[i:i + len(sig)] += sig
    else:
        buf[i:i + len(sig), 0] += sig * np.sqrt(0.5 * (1 - pan))
        buf[i:i + len(sig), 1] += sig * np.sqrt(0.5 * (1 + pan))

def tone(freq, dur, amps, decays, attack=0.004, release=0.08, inharm=0.0):
    t = np.arange(int(SR * (dur + release))) / SR
    out = np.zeros_like(t)
    for n, (a, d) in enumerate(zip(amps, decays), start=1):
        f = freq * n * np.sqrt(1 + inharm * n * n)
        if f > SR / 2.2: break
        out += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-d * t)
    env = np.minimum(1, t / attack)
    env *= np.where(t > dur, np.maximum(0, 1 - (t - dur) / release), 1)
    return out * env

def piano(freq, dur=1.6):
    n = np.arange(1, 9)
    return tone(freq, dur, 1 / n ** 1.3, 1.6 + n * 1.1, release=0.25, inharm=0.0004)

def pluck(freq, dur=0.35):
    n = np.arange(1, 11)
    return tone(freq, dur, 1 / n, 7 + n * 2.6, attack=0.002, release=0.05)

def bell(freq, dur=0.9):
    return tone(freq, dur, [1, 0.35, 0.18, 0.08], [3.2, 5, 7, 9], attack=0.003, release=0.2)

def pad(freqs, dur, brightness=4.0):
    t = np.arange(int(SR * (dur + 0.8))) / SR
    left = np.zeros_like(t); right = np.zeros_like(t)
    for f0 in freqs:
        for cents, side in [(-7, 0), (0, 2), (7, 1)]:
            f = f0 * 2 ** (cents / 1200)
            v = sum(np.sin(2 * np.pi * f * n * t + rng.uniform(0, 6.28)) * np.exp(-n / brightness) / n for n in range(1, 11) if f * n < 9000)
            if side in (0, 2): left += v
            if side in (1, 2): right += v
    env = np.minimum(1, t / 0.45) * np.where(t > dur, np.maximum(0, 1 - (t - dur) / 0.8), 1)
    return np.stack([left * env, right * env], axis=1) / (len(freqs) * 3)

def band_noise(dur, lo, hi):
    n = int(SR * dur)
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec[(f < lo) | (f > hi)] = 0
    out = np.fft.irfft(spec, n)
    return out / (np.abs(out).max() + 1e-9)

def kick():
    t = np.arange(int(SR * 0.45)) / SR
    f = 46 + 95 * np.exp(-t * 32)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    click = band_noise(0.45, 1500, 6000) * np.exp(-t * 300) * 0.25
    return body + click

def clap():
    t = np.arange(int(SR * 0.3)) / SR
    noise = band_noise(0.3, 900, 3200)
    env = sum(np.where(t >= o, np.exp(-(t - o) * (180 if o < 0.02 else 22)), 0) for o in (0, 0.011, 0.023))
    return noise * env * 0.7

def hat(open_=False):
    d = 0.32 if open_ else 0.06
    t = np.arange(int(SR * d)) / SR
    return band_noise(d, 7000, 16000) * np.exp(-t * (9 if open_ else 70))

def crash():
    t = np.arange(int(SR * 2.4)) / SR
    return band_noise(2.4, 3500, 15000) * np.exp(-t * 2.2)

# I-V-vi-IV in D, one chord per bar.
CHORDS = [
    (["D4", "F#4", "A4", "D5"], "D2"),
    (["C#4", "E4", "A4", "C#5"], "A1"),
    (["D4", "F#4", "B4", "D5"], "B1"),
    (["D4", "G4", "B4", "D5"], "G1"),
]
ARP = [0, 2, 1, 3, 2, 1, 3, 2]
MELODY = [
    [("A4", 0), ("D5", 1), ("F#5", 2), ("E5", 3), ("D5", 3.5)],
    [("C#5", 0), ("E5", 1), ("A5", 2), ("F#5", 3), ("E5", 3.5)],
    [("D5", 0), ("F#5", 1), ("B5", 2), ("A5", 3), ("F#5", 3.5)],
    [("G5", 0), ("F#5", 1), ("E5", 2), ("D5", 3)],
]

kicks = []
for bar in range(25):
    t0 = bar * BAR
    notes, root = CHORDS[bar % 4]
    freqs = [hz(n) for n in notes]
    final = bar >= 21

    if final:
        if bar == 21:
            # The logo: a big D chord that rings out to the end.
            add(music, t0, pad([hz(n) for n in ["D3", "A3", "D4", "F#4", "A4"]], 6.5, brightness=5.5), gain=1.25)
            for n, delay in zip(["D3", "A3", "D4", "F#4", "A4", "D5"], [0, .02, .04, .06, .08, .1]):
                add(music, t0 + delay, piano(hz(n), 4.5), pan=(delay * 6 - .3), gain=0.32)
            add(bass, t0, tone(hz("D1"), 4.0, [1, .3], [0.6, 1.2], attack=0.01, release=0.8), gain=0.9)
            add(drums, t0, crash(), gain=0.5)
            add(drums, t0, kick(), gain=1.1)
        if bar == 23:
            for i, n in enumerate(["A5", "F#5", "D6"]):
                add(music, t0 + 0.5 + i * 0.5, bell(hz(n), 1.6), pan=0.3 - i * .3, gain=0.22)
        continue

    breakdown = bar == 20
    add(music, t0, pad([f / 2 for f in freqs] + freqs[1:3], BAR, brightness=3.0 if breakdown else 6.0), gain=0.55 if bar < 4 else 0.45)

    # Keys: a soft chord on each bar (the opening words land on these).
    if bar < 4 or bar >= 15:
        for i, f in enumerate(freqs):
            add(music, t0 + i * 0.012, piano(f, 1.4), pan=-0.2 + i * 0.13, gain=0.2 if bar < 4 else 0.13)

    # Plucked arpeggio: eighths in the intro, sixteenths once the beat is in.
    if not breakdown:
        step = BEAT / 2 if bar >= 4 else BEAT
        for i in range(int(BAR / step)):
            f = freqs[ARP[i % 8]]
            add(music, t0 + i * step, pluck(f), pan=0.35 if i % 2 else -0.35, gain=0.17 if bar >= 4 else 0.12)

    if 15 <= bar <= 19:
        for note, beat in MELODY[bar % 4]:
            add(music, t0 + beat * BEAT, bell(hz(note)), pan=0.1, gain=0.26)

    if 4 <= bar <= 19:
        for b in range(4):
            tb = t0 + b * BEAT
            add(drums, tb, kick(), gain=0.65)
            kicks.append(tb)
            if b in (1, 3): add(drums, tb, clap(), pan=0.05, gain=0.42)
            add(drums, tb + BEAT / 2, hat(open_=(b == 3 and bar % 2 == 1)), pan=0.25, gain=0.11)
            if bar >= 8:
                add(drums, tb + BEAT / 4, hat(), pan=-0.25, gain=0.045)
                add(drums, tb + 3 * BEAT / 4, hat(), pan=-0.25, gain=0.045)
            # Bass: root eighths, the second one pushed up an octave.
            for k in range(2):
                f = hz(root) * (2 if k else 1) * 2
                add(bass, tb + k * BEAT / 2, tone(f, 0.2, [1, .6, .35, .15], [4, 7, 10, 13], attack=0.006, release=0.06), gain=0.4)
        if bar in (4, 15, 18, 19):
            add(drums, t0, crash(), gain=0.3)

    if breakdown:
        # A rising snare roll and a filtered noise sweep into the logo.
        for i in range(16):
            add(drums, t0 + i * BEAT / 4, clap(), pan=0, gain=0.08 + 0.3 * (i / 15) ** 2)
        d = BAR
        n = int(SR * d)
        sweep = np.zeros(n)
        chunk = int(SR * 0.05)
        for c in range(0, n, chunk):
            k = c / n
            seg = band_noise(chunk / SR, 300 + 9000 * k ** 2, 1200 + 12000 * k ** 2)
            sweep[c:c + len(seg)] = seg[: n - c] * (0.05 + 0.5 * k ** 2)
        add(drums, t0, sweep, gain=0.45)

# Sidechain: pads, plucks and bass duck under each kick, the dance-pop pump.
duck = np.ones(N)
tk = np.arange(int(SR * 0.4)) / SR
shape = 1 - 0.55 * np.exp(-tk * 9)
for k in kicks:
    i = int(k * SR)
    duck[i:i + len(shape)] = np.minimum(duck[i:i + len(shape)], shape[: N - i])
music *= duck[:, None]
bass *= duck

def reverb(x, seconds=2.4, wet=0.28):
    n = int(SR * seconds)
    t = np.arange(n) / SR
    out = np.zeros_like(x)
    for ch in range(2):
        ir = band_noise(seconds, 200, 7000) * np.exp(-t * 2.6)
        ir[: int(SR * 0.012)] = 0
        size = 1 << int(np.ceil(np.log2(len(x) + n)))
        y = np.fft.irfft(np.fft.rfft(x[:, ch], size) * np.fft.rfft(ir, size), size)[: len(x)]
        out[:, ch] = y / (np.abs(y).max() + 1e-9) * np.abs(x[:, ch]).max()
    return x + wet * out

mix = reverb(music) * 0.9 + reverb(drums, 1.2, 0.12) + np.stack([bass, bass], axis=1) * 0.65
# Fade the tail to silence right as the film ends.
t = np.arange(N) / SR
mix *= np.clip((LENGTH - t) / 3.5, 0, 1)[:, None]
mix = mix[: int(SR * LENGTH)]

def master_eq(x):
    """Linear-phase EQ over the whole track: trim rumble, lift presence and
    air so it still sounds bright on laptop and phone speakers."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    db = -9 * np.clip((45 - f) / 25, 0, 1)                      # below ~45 Hz
    db += -2.5 * np.exp(-((np.log2(np.maximum(f, 1) / 250)) ** 2) / 0.5)  # less mud
    db += 7 * np.clip((np.log2(np.maximum(f, 1) / 1200)) / 1.6, 0, 1)  # presence shelf
    db += 2 * np.clip((f - 9000) / 4000, 0, 1)                   # air
    gain = 10 ** (db / 20)
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c]) * gain, len(x)) for c in range(2)], axis=1)

mix = master_eq(mix)
mix = np.tanh(mix / (np.abs(mix).max() + 1e-9) * 2.4)
mix *= 0.89 / np.abs(mix).max()

out = sys.argv[1] if len(sys.argv) > 1 else "promo-music.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("wrote", out, f"{len(mix) / SR:.1f}s")
