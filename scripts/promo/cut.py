"""Cuts "Creative Technology Showreel" (Pumpupthemind, Pixabay) down to the
film's 59 seconds, the way an editor would: whole bars, joined where the
drop's four-bar loop repeats, so the joins can't be heard.

    afconvert -f WAVE -d LEI16@44100 -c 2 creative-technology-showreel-241274.mp3 song.wav
    python3 scripts/promo/cut.py song.wav film.wav

The song is 150 BPM (1.6 s bars, the first downbeat at 0.058 s): an eight-bar
intro, the drop (bars 8-32), a breakdown (33-39), the second drop (40-63) and
its ending. The film plays, in bars:
    6-19   the last two intro bars, then the drop      (film 0-22.4, drop at 3.2)
    28-43  the end of the drop, breakdown, second drop (film 22.4-48)
    60-    the last four bars and the song's own ending (film 48-59)
"""
import sys
import wave
import numpy as np

FIRST, BAR = 0.058, 1.6
PIECES = [(6, 20), (28, 44), (60, None)]
LENGTH = 59.0
FADE = 2.4  # the ring-out under the logo fades for the last 2.4 s
XFADE = 0.012  # a short equal-power crossfade at each join

def read(path):
    with wave.open(path) as w:
        sr, ch = w.getframerate(), w.getnchannels()
        x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float64) / 32768
    return sr, x.reshape(-1, ch)

def main():
    src, out = sys.argv[1], sys.argv[2]
    sr, x = read(src)
    at = lambda bar: int(round((FIRST + bar * BAR) * sr))
    xf = int(XFADE * sr)
    film = np.zeros((0, x.shape[1]))
    for a, b in PIECES:
        # Each piece starts a little early so the crossfade ends right on the downbeat.
        start = at(a) - xf
        end = at(b) if b is not None else len(x)
        piece = x[start:end]
        if len(film):
            k = np.linspace(0, np.pi / 2, xf)[:, None]
            film[-xf:] = film[-xf:] * np.cos(k) + piece[:xf] * np.sin(k)
            piece = piece[xf:]
        film = np.concatenate([film, piece])
    # The first piece's early start would put the film's bar grid 12 ms late.
    film = film[xf:][: int(LENGTH * sr)]
    t = np.arange(len(film)) / sr
    film *= np.clip((LENGTH - t) / FADE, 0, 1)[:, None]
    peak = np.abs(film).max()
    if peak > 0.98:
        film *= 0.98 / peak
    with wave.open(out, "wb") as w:
        w.setnchannels(film.shape[1]); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((film * 32767).astype("<i2").tobytes())
    print(f"{len(film) / sr:.2f}s, peak {20 * np.log10(peak):.1f} dBFS")

if __name__ == "__main__":
    main()
