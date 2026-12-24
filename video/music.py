"""Composes assets/music.m4a from scratch: marimba, plucked upright bass, blown bottles, finger snaps and brushes, with a light swing.
Every sound is made by code. Nothing is sampled, so there is nothing to license. Needs numpy and ffmpeg.   python3 video/music.py [seconds]"""
import subprocess
import sys
from pathlib import Path

import numpy as np

SR, BPM = 44100, 118
BEAT = 60 / BPM
LENGTH = float(sys.argv[1]) if len(sys.argv) > 1 else 80.0
BARS = int((LENGTH - 4) / (4 * BEAT))  # the last chord rings out for the rest
N = int(SR * LENGTH)
rng = np.random.default_rng(41)
dry, room = np.zeros((N, 2)), np.zeros((N, 2))


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def put(sound, at, gain, pan=0.0, wet=0.2):
    i = int((at + rng.normal(0, 0.003)) * SR)
    if i < 0 or i >= N:
        return
    s = sound[: N - i, None] * gain * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)])
    dry[i : i + len(s)] += s
    room[i : i + len(s)] += s * wet


def marimba(m, hard=1.0):
    f, t = hz(m), np.arange(int(SR * 1.3)) / SR
    decay = 3.2 * (f / 260) ** 0.6
    body = np.sin(2 * np.pi * f * t) * np.exp(-decay * t)
    bar = 0.28 * hard * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-decay * 4.5 * t) + 0.07 * hard * np.sin(2 * np.pi * 9.5 * f * t) * np.exp(-decay * 11 * t)
    knock = rng.normal(0, 1, len(t)) * np.exp(-420 * t) * 0.05 * hard
    return (body + bar + knock) * np.minimum(1, t * 900)


def bass(m, long):
    f, n = hz(m), int(SR * (long + 0.12))
    t = np.arange(n) / SR
    s = sum(a * np.sin(2 * np.pi * f * k * t * (1 + 0.0004 * k * k)) * np.exp(-(1.9 + 1.5 * k) * t) for k, a in [(1, 1), (2, 0.5), (3, 0.2), (4, 0.1)])
    return s * np.minimum(1, t * 260) * np.clip((long + 0.12 - t) / 0.09, 0, 1)


def bottle(m, long):
    """Air blown over a bottle neck: a soft tone with breath around it."""
    f, n = hz(m), int(SR * long)
    t = np.arange(n) / SR
    spec = np.fft.rfft(rng.normal(0, 1, n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    air = np.fft.irfft(spec * (np.exp(-(((fr - f) / (0.05 * f)) ** 2)) + 0.05 * np.exp(-(((fr - 2.4 * f) / f) ** 2))), n)
    env = np.minimum(1, t / 0.09) * np.clip((long - t) / 0.2, 0, 1)
    return (np.sin(2 * np.pi * f * t + 0.12 * np.sin(2 * np.pi * 4.6 * t)) * 0.8 + air / (np.abs(air).max() + 1e-9) * 0.35) * env


def noise(long, low, high, decay):
    n = int(SR * long)
    s, fr = np.fft.rfft(rng.normal(0, 1, n)), np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(s * (fr > low) * (fr < high), n)
    return x / np.abs(x).max() * np.exp(-decay * np.arange(n) / SR)


def snap():
    return noise(0.16, 1300, 5200, 45) + 0.5 * np.roll(noise(0.16, 1800, 3200, 70), int(0.011 * SR))


def swing(eighth):
    return (eighth // 2 + (0.6 if eighth % 2 else 0)) * BEAT


# G major with a small turn: G6, Em7, Am7, D9 | G6, B7, Cmaj7, D9
CHORDS = [(43, [59, 62, 64, 67]), (40, [59, 62, 64, 67]), (45, [60, 64, 67, 69]), (38, [60, 64, 66, 69]), (43, [59, 62, 64, 67]), (47, [57, 63, 66, 69]), (48, [59, 64, 67, 71]), (38, [60, 64, 66, 69])]
TUNE = [
    [(0, 79), (1, 76), (3, 74), (4, 71), (6, 74)], [(0, 76), (3, 74), (5, 71)], [(0, 72), (1, 74), (3, 76), (4, 79), (7, 81)], [(1, 78), (3, 74), (4, 76)],
    [(0, 79), (1, 76), (3, 74), (4, 71), (6, 74)], [(0, 75), (3, 78), (5, 81)], [(0, 83), (2, 79), (3, 76), (5, 79)], [(0, 78), (1, 76), (3, 74), (6, 69)],
]
for bar in range(BARS):
    at, (root, notes) = bar * 4 * BEAT, CHORDS[bar % 8]
    part = bar // 8
    last = bar >= BARS - 1
    if last:
        break
    if bar >= 2:
        fifth = root + 7 if root < 45 else root - 5
        for e, m, l in [(0, root, 1.3), (3, root, 0.4), (4, fifth, 1.1), (7, root + (12 if root < 43 else 0), 0.3)]:
            put(bass(m, l * BEAT), at + swing(e), 0.36, 0, 0.06)
    # Left hand keeps a rolling pattern; it is thinner in every third part.
    pattern = [0, 2, 1, 3, 2, 1, 3, 2] if part % 3 != 2 else [0, None, 2, None, 1, None, 3, None]
    for e, k in enumerate(pattern):
        if k is not None:
            put(marimba(notes[k], 0.7), at + swing(e), 0.15 + 0.03 * (e % 4 == 0), -0.35)
    if bar >= 4 and part % 3 != 2:
        for e, m in TUNE[bar % 8]:
            put(marimba(m), at + swing(e), 0.25, 0.25, 0.35)
            if part % 3 == 1:
                put(marimba(m + 12, 0.5), at + swing(e), 0.06, 0.45, 0.6)
    if part >= 1 and part % 3 != 0 or part % 3 == 2:
        for k, m in enumerate((notes[1], notes[3])):
            put(bottle(m + 12, 3.7 * BEAT), at, 0.045, 0.6 - 1.2 * k, 0.7)
    if bar >= 4:
        for b in (1, 3):
            put(snap(), at + b * BEAT, 0.15, 0.12, 0.45)
    if bar >= 8:
        for e in range(8):
            put(noise(0.12, 5200, 13000, 38 if e % 2 else 24), at + swing(e), 0.035 + 0.02 * (e % 4 == 2), -0.2, 0.15)
end = (BARS - 1) * 4 * BEAT
for k, m in enumerate([43, 55, 59, 62, 67, 71, 76, 79]):
    put(marimba(m) if k else bass(m, 2.6), end + k * 0.055, 0.24, k / 8 - 0.4, 0.6)
put(bottle(71, 3), end + 0.1, 0.05, 0, 0.8)

n = int(SR * 1.1)
hall = rng.normal(0, 1, (n, 2)) * np.exp(-6.5 * np.arange(n) / SR)[:, None]
size = 1 << int(np.ceil(np.log2(N + n)))
wet = np.stack([np.fft.irfft(np.fft.rfft(room[:, c], size) * np.fft.rfft(hall[:, c], size), size)[:N] for c in (0, 1)], 1)
mix = dry + wet * 0.028
mix = np.tanh(mix / np.abs(mix).max() * 1.25)
mix *= np.minimum(1, (N - np.arange(N)) / (SR * 1.5))[:, None] * 0.89 / np.abs(mix).max()
out = Path(__file__).parent / "assets/music.m4a"
out.parent.mkdir(exist_ok=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "loudnorm=I=-17:TP=-1.5", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", str(out)], input=mix.astype("<f4").tobytes(), check=True)
print(f"{LENGTH:.1f} s, {BARS} bars")
