"""The promo film's soundtrack, synthesized from scratch (no samples, so
nothing to license). Punchy electronic, 120 BPM in D minor, 50 seconds,
laid out on the film's two-second bars:

  0-8s   filtered pulse, a sub boom under each opening word
  8s     the drop as the Mac rises: rolling bass, tight drums, a chord stab
         on every cut
  30s    second drop with a lead arpeggio (Mac and iPhone)
  40s    filter sweep and snare roll
  42s    the impact on the logo, then it rings out

    python3 scripts/promo/music.py out.wav
"""
import sys
import wave
import numpy as np

SR = 44100
LENGTH = 50.0
BEAT = 0.5
BAR = 2.0
S16 = BEAT / 4
N = int(SR * (LENGTH + 3))
rng = np.random.default_rng(11)

synths = np.zeros((N, 2))  # stabs, pads, leads: gets reverb
drums = np.zeros((N, 2))
low = np.zeros(N)          # bass and sub booms: mono, dry

def hz(note):
    names = {"C": 0, "C#": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "Bb": 10, "B": 11}
    name, octave = note[:-1], int(note[-1])
    return 440.0 * 2 ** ((names[name] + 12 * (octave + 1) - 69) / 12)

def add(buf, start, sig, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= len(buf) or i < 0: return
    sig = sig[: len(buf) - i] * gain
    if sig.ndim == 2:
        buf[i:i + len(sig)] += sig
    elif buf.ndim == 1:
        buf[i:i + len(sig)] += sig
    else:
        buf[i:i + len(sig), 0] += sig * np.sqrt(0.5 * (1 - pan))
        buf[i:i + len(sig), 1] += sig * np.sqrt(0.5 * (1 + pan))

def times(dur):
    return np.arange(int(SR * dur)) / SR

def band_noise(dur, lo, hi):
    n = max(int(SR * dur), 2)
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec[(f < lo) | (f > hi)] = 0
    out = np.fft.irfft(spec, n)
    return out / (np.abs(out).max() + 1e-9)

def saw(freq, t, cutoff, harmonics=40):
    """A band-limited saw through a moving low-pass: harmonic n is shaded by
    the cutoff (Hz, scalar or per-sample) like a 2-pole filter."""
    out = np.zeros_like(t)
    phase = rng.uniform(0, 6.28)
    for n in range(1, harmonics + 1):
        f = freq * n
        if f > SR / 2.3: break
        out += np.sin(2 * np.pi * f * t + phase * n) / n / (1 + (f / cutoff) ** 2)
    return out

def supersaw(freqs, dur, cutoff_start, cutoff_end, decay=6.0, release=0.12, voices=(-14, -6, 0, 6, 14), sweep=False):
    """Detuned saws. The cutoff falls from start to end at `decay`, or with
    sweep=True climbs from start to end across the note."""
    t = times(dur + release)
    if sweep:
        cut = cutoff_start * (cutoff_end / cutoff_start) ** np.minimum(1, t / dur)
    else:
        cut = cutoff_end + (cutoff_start - cutoff_end) * np.exp(-t * decay)
    left = np.zeros_like(t); right = np.zeros_like(t)
    for f0 in freqs:
        for i, cents in enumerate(voices):
            v = saw(f0 * 2 ** (cents / 1200), t, cut, harmonics=30)
            if i % 2 == 0: left += v
            if i % 2 == 1 or cents == 0: right += v
    env = np.minimum(1, t / 0.004) * np.where(t > dur, np.maximum(0, 1 - (t - dur) / release), 1)
    return np.stack([left * env, right * env], axis=1) / (len(freqs) * len(voices))

def square_pluck(freq, dur=0.16):
    t = times(dur + 0.05)
    out = sum(np.sin(2 * np.pi * freq * n * t) / n * np.exp(-t * (14 + n * 3)) for n in range(1, 16, 2) if freq * n < SR / 2.3)
    return out * np.minimum(1, t / 0.002)

def bass_note(freq, dur):
    t = times(dur + 0.03)
    cut = 320 + 2600 * np.exp(-t * 18)
    out = saw(freq, t, cut, harmonics=24) + 0.6 * np.sin(2 * np.pi * freq * t)
    env = np.minimum(1, t / 0.003) * np.exp(-t * 3) * np.where(t > dur, np.maximum(0, 1 - (t - dur) / 0.03), 1)
    return out * env

def kick():
    t = times(0.42)
    f = 48 + 150 * np.exp(-t * 45)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    click = band_noise(0.42, 2500, 9000) * np.exp(-t * 400) * 0.4
    return np.tanh((body + click) * 1.6)

def snare():
    t = times(0.28)
    tone_ = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)
    noise = band_noise(0.28, 1200, 9000) * np.exp(-t * 17)
    return tone_ * 0.55 + noise * 0.75

def clap():
    t = times(0.25)
    noise = band_noise(0.25, 900, 4000)
    env = sum(np.where(t >= o, np.exp(-(t - o) * (200 if o < 0.02 else 24)), 0) for o in (0, 0.009, 0.019))
    return noise * env * 0.7

def hat(open_=False):
    d = 0.28 if open_ else 0.045
    t = times(d)
    return band_noise(d, 7500, 17000) * np.exp(-t * (11 if open_ else 85))

def crash(d=2.6):
    t = times(d)
    return band_noise(d, 3500, 16000) * np.exp(-t * 2.0)

def boom(d=1.6):
    """A sub drop with a little grit: the hit under a word or the logo."""
    t = times(d)
    f = 34 + 70 * np.exp(-t * 6)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2) * 1.4)

def swell(d, lo=400, hi=9000):
    """Reverse-style noise swell that ends on the next downbeat."""
    t = times(d)
    k = t / d
    out = np.zeros_like(t)
    chunk = int(SR * 0.04)
    for c in range(0, len(t), chunk):
        kk = c / len(t)
        seg = band_noise(chunk / SR, lo + (hi - lo) * kk ** 2 * 0.3, lo + (hi - lo) * kk ** 1.5)
        out[c:c + len(seg)] = seg[: len(t) - c]
    return out * k ** 2.2

# i - VI - III - VII in D minor, one chord per bar.
CHORDS = [
    (["D4", "F4", "A4"], "D2"),
    (["Bb3", "D4", "F4"], "Bb1"),
    (["F4", "A4", "C5"], "F2"),
    (["C4", "E4", "G4"], "C2"),
]
# Rolling bass: sixteenths that skip the kick, root with an octave flick.
BASS = [0, 1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 2, 0, 1, 2, 1]  # 0 = rest, 1 = root, 2 = octave
LEAD = [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 4, 3, 2]  # index into chord + octave

kicks = []
for bar in range(25):
    t0 = bar * BAR
    notes, root = CHORDS[bar % 4]
    freqs = [hz(n) for n in notes]
    r = hz(root)

    if bar <= 3:
        # Intro: a muted sixteenth pulse that opens up, and a boom per word.
        for i in range(16):
            open_up = (bar * 16 + i) / 64
            f = freqs[i % 3] / 2 if i % 4 else r * 2
            add(synths, t0 + i * S16, supersaw([f], 0.09, 300 + 2800 * open_up, 250 + 900 * open_up, decay=30, release=0.03, voices=(-8, 0, 8)), pan=0.3 if i % 2 else -0.3, gain=0.35 + 0.35 * open_up)
        add(low, t0, boom(1.5), gain=0.45)
        add(drums, t0 - 0.5, swell(0.5, 600, 7000), gain=0.18 if bar else 0)
        if bar == 3:
            for i in range(8):
                add(drums, t0 + BAR / 2 + i * S16, snare(), gain=0.15 + 0.35 * (i / 7) ** 2)
            add(drums, t0, swell(BAR, 300, 12000), gain=0.35)
        continue

    if bar == 20:
        # The build: everything thins out, a snare roll speeds up, the
        # filter opens and a tone rises into the logo.
        add(synths, t0, supersaw(freqs, BAR, 400, 6000, release=0.05, sweep=True), gain=0.55)
        for i in range(16):
            when = t0 + BAR * (1 - (1 - i / 16) ** 1.6)
            add(drums, when, snare(), gain=0.12 + 0.45 * (i / 15) ** 2)
        add(drums, t0, swell(BAR, 300, 14000), gain=0.5)
        t = times(BAR)
        rise = np.sin(2 * np.pi * np.cumsum(220 * 2 ** (t / BAR * 2)) / SR) * (t / BAR) ** 2
        add(synths, t0, rise, gain=0.12)
        continue

    if bar >= 21:
        if bar == 21:
            # The logo: an impact, a wide chord that rings, a crash.
            add(low, t0, boom(3.5), gain=1.0)
            add(drums, t0, kick(), gain=1.0)
            add(drums, t0, crash(4.0), gain=0.55)
            add(synths, t0, supersaw([hz(n) for n in ["D3", "A3", "D4", "F4", "A4", "D5"]], 5.0, 9000, 1800, decay=0.7, release=1.8), gain=1.3)
        if bar == 23:
            for i, n in enumerate(["A5", "F5", "D6"]):
                add(synths, t0 + 0.5 + i * 0.5, square_pluck(hz(n), 0.6), pan=0.3 - i * 0.3, gain=0.22)
        continue

    # The drops (bars 4 to 19).
    second = bar >= 15
    # A chord stab on the downbeat, where the film cuts.
    add(synths, t0, supersaw(freqs, 0.32, 8000, 900, decay=9), gain=1.25)
    # Off-beat stabs keep it moving.
    for b in (1, 3):
        add(synths, t0 + b * BEAT + S16 * 2, supersaw(freqs, 0.1, 3500, 700, decay=20, release=0.04), pan=0.2 * (b - 2), gain=0.4)
    if bar in (4, 15, 18, 19):
        add(drums, t0, crash(), gain=0.32)
        add(low, t0, boom(1.0), gain=0.5)

    for i, step in enumerate(BASS):
        if step:
            add(low, t0 + i * S16, bass_note(r * (2 if step == 2 else 1), S16 * 0.85), gain=0.5)
    for b in range(4):
        tb = t0 + b * BEAT
        add(drums, tb, kick(), gain=0.7)
        kicks.append(tb)
        if b in (1, 3):
            add(drums, tb, snare(), pan=0.03, gain=0.55)
            add(drums, tb, clap(), pan=-0.05, gain=0.35)
        add(drums, tb + BEAT / 2, hat(open_=True), pan=0.2, gain=0.13)
        for s in (1, 3):
            add(drums, tb + s * S16, hat(), pan=-0.22, gain=0.09 if second else 0.06)
        add(drums, tb, hat(), pan=-0.22, gain=0.05)

    if second:
        for i, step in enumerate(LEAD):
            f = freqs[step % 3] * (2 if step >= 3 else 1) * 2
            add(synths, t0 + i * S16, square_pluck(f), pan=0.35 if i % 2 else -0.35, gain=0.2)
    # A short fill into every fourth bar.
    if bar % 4 == 3 and bar != 19:
        for i in range(4):
            add(drums, t0 + BAR - BEAT + i * S16, snare(), gain=0.2 + 0.08 * i)

# Sidechain: everything but the drums pumps under the kick.
duck = np.ones(N)
tk = times(0.42)
shape = 1 - 0.7 * np.exp(-tk * 11)
for k in kicks:
    i = int(k * SR)
    duck[i:i + len(shape)] = np.minimum(duck[i:i + len(shape)], shape[: N - i])
synths *= duck[:, None]
low *= duck

def reverb(x, seconds=2.0, wet=0.25):
    n = int(SR * seconds)
    t = np.arange(n) / SR
    out = np.zeros_like(x)
    for ch in range(2):
        ir = band_noise(seconds, 250, 8000) * np.exp(-t * 3.0)
        ir[: int(SR * 0.015)] = 0
        size = 1 << int(np.ceil(np.log2(len(x) + n)))
        y = np.fft.irfft(np.fft.rfft(x[:, ch], size) * np.fft.rfft(ir, size), size)[: len(x)]
        out[:, ch] = y / (np.abs(y).max() + 1e-9) * np.abs(x[:, ch]).max()
    return x + wet * out

mix = reverb(synths) * 1.25 + reverb(drums, 0.9, 0.08) + np.stack([low, low], axis=1) * 0.42
t = np.arange(N) / SR
mix *= np.clip((LENGTH - t) / 3.0, 0, 1)[:, None]
mix = mix[: int(SR * LENGTH)]

def master_eq(x):
    """Linear-phase EQ over the whole track: trim rumble and mud, lift
    presence and air so it still punches on laptop and phone speakers."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    db = -12 * np.clip((38 - f) / 20, 0, 1)
    db += -3 * np.exp(-((np.log2(np.maximum(f, 1) / 280)) ** 2) / 0.45)
    db += 6 * np.clip((np.log2(np.maximum(f, 1) / 1500)) / 1.5, 0, 1)
    db += 2.5 * np.clip((f - 9000) / 4000, 0, 1)
    gain = 10 ** (db / 20)
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c]) * gain, len(x)) for c in range(2)], axis=1)

mix = master_eq(mix)
mix = np.tanh(mix / (np.abs(mix).max() + 1e-9) * 3.0)
mix *= 0.89 / np.abs(mix).max()

out = sys.argv[1] if len(sys.argv) > 1 else "promo-music.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("wrote", out, f"{len(mix) / SR:.1f}s")
