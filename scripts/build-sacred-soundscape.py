"""Original, deterministic sound design. No recordings, speech models or network calls.

Run with work/buddha-voice/.venv/bin/python. The score illustrates the sixteen
sound names in chapter one; it does not claim to reconstruct religious sounds.
"""
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'apps/web/public/soundscapes'
FFMPEG = ROOT / 'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
RATE = 32000
RNG = np.random.default_rng(860412)
SCORE = [
    ('giving', '檀波罗蜜音', '舒展的低钵与稀疏弦音', 'bowl', 146.832, [0, 7, 12]),
    ('discipline', '尸波罗蜜音', '沉静的铜磬，疏朗有序', 'bell', 220.0, [0, 5, 12]),
    ('patience', '羼提波罗蜜音', '缓缓铺开的低弓弦与温厚共鸣', 'bow', 146.832, [0, 7, 12]),
    ('diligence', '毘离耶波罗蜜音', '克制而连贯的拨弦，伴轻磬', 'pluck', 146.832, [0, 2, 7, 12, 14]),
    ('meditation', '禅波罗蜜音', '低钵长鸣，留有安静的气息', 'bowl', 110.0, [0, 7]),
    ('prajna', '般若波罗蜜音', '清透高磬与淡淡的泛音', 'bell', 293.665, [0, 7, 12]),
    ('compassion', '慈悲音', '柔和无词合声与温暖弦音', 'choir', 146.832, [0, 7, 12]),
    ('joy', '喜舍音', '轻盈散落的弦音与小铃', 'pluck', 220.0, [0, 2, 7, 9, 12]),
    ('liberation', '解脱音', '向上舒展的长笛与开阔余韵', 'flute', 293.665, [0, 2, 7, 12]),
    ('undefiled', '无漏音', '纯净的钵音与细微水滴般的磬声', 'bowl', 196.0, [0, 7, 12]),
    ('wisdom', '智慧音', '明净而疏朗的磬与古琴般拨弦', 'bell', 293.665, [0, 2, 7]),
    ('great-wisdom', '大智慧音', '宽广弓弦、低钵与无词合声', 'bow', 146.832, [0, 7, 12, 19]),
    ('lion', '师子吼音', '低沉、缓起的吼鸣与胸腔共振', 'lion', 65.406, [0]),
    ('great-lion', '大师子吼音', '更宽厚的低吼，带远处呼应', 'lion', 55.0, [0]),
    ('thunder', '云雷音', '绵长的远雷，缓缓掠过云层', 'thunder', 49.0, [0]),
    ('great-thunder', '大云雷音', '层叠云雷与深远低频，柔和收束', 'thunder', 36.708, [0]),
]


def filt(x, low, high):
    return signal.sosfilt(signal.butter(2, [low, high], btype='bandpass', fs=RATE, output='sos'), x)


def shaped_noise(n, low, high):
    x = filt(RNG.standard_normal(n), low, high)
    return x / max(np.std(x), 1e-8)


def swell(t, duration, attack=2, release=4):
    return np.sin(np.minimum(t / attack, 1) * np.pi / 2) ** 2 * np.sin(np.minimum((duration - t) / release, 1) * np.pi / 2) ** 2


def bell(hz, duration, bowl=False):
    t = np.arange(int(duration * RATE)) / RATE
    x = np.zeros(len(t))
    modes = [1, 2.01, 2.76, 3.98, 5.4, 6.79] if bowl else [1, 2.76, 5.4, 8.93]
    for k, mode in enumerate(modes):
        decay = (8 if bowl else 4.5) / (1 + k * .36)
        beat = (np.sin(2 * np.pi * hz * mode * t) + .35 * np.sin(2 * np.pi * (hz * mode + .35 + k * .14) * t))
        x += beat * np.exp(-t / decay) / (1 + k) ** 1.35
    return x * (1 - np.exp(-t * (13 if bowl else 55))) * swell(t, duration, .04, 2)


def string(hz, duration, bowed=False):
    t = np.arange(int(duration * RATE)) / RATE
    phase = 2 * np.pi * hz * t + .07 * np.sin(2 * np.pi * 4.3 * t)
    x = np.zeros(len(t))
    for h in range(1, 17):
        amp = 1 / h ** (1.75 if bowed else 1.25)
        x += amp * np.sin(h * phase + .11 * h) * (1 if bowed else np.exp(-t * (.38 + h * .15)))
    if bowed:
        x += .035 * shaped_noise(len(t), 160, 1800)
        x *= swell(t, duration, 2.8, 3.6) * (.93 + .07 * np.sin(t * 1.3))
    else:
        x *= (1 - np.exp(-t * 90)) * swell(t, duration, .015, 1.5)
    return x


def choir(hz, duration):
    # Breath and independently detuned formant voices, without syllables or words.
    t = np.arange(int(duration * RATE)) / RATE
    x = np.zeros(len(t))
    for cents in [-7, -2, 4, 9]:
        f = hz * 2 ** (cents / 1200)
        phase = 2 * np.pi * f * t + .09 * np.sin(2 * np.pi * (4.5 + cents * .025) * t + cents)
        for h in range(1, min(55, int(5000 / f))):
            freq = f * h
            formant = .5 * np.exp(-((freq - 360) / 230) ** 2) + .45 * np.exp(-((freq - 780) / 300) ** 2) + .13 * np.exp(-((freq - 2400) / 500) ** 2)
            x += np.sin(h * phase + cents * .1) * (formant + .08) / h
    x += .025 * shaped_noise(len(t), 350, 2000)
    return x * swell(t, duration, 4, 4) * (.9 + .1 * np.sin(.61 * t))


def flute(hz, duration):
    t = np.arange(int(duration * RATE)) / RATE
    phase = 2 * np.pi * hz * t + .08 * np.sin(2 * np.pi * 4.6 * t)
    return (np.sin(phase) + .16 * np.sin(2 * phase) + .04 * np.sin(3 * phase) + .035 * shaped_noise(len(t), 650, 3000)) * swell(t, duration, 1.3, 2)


def rumble(hz, duration, lion=False, large=False):
    t = np.arange(int(duration * RATE)) / RATE
    n = len(t)
    drift = np.interp(t, np.arange(0, duration + 2, 1.1), RNG.uniform(.45, 1, len(np.arange(0, duration + 2, 1.1))))
    if lion:
        frequency = hz * (1 + .3 * np.sin(np.pi * t / duration)) * (1 + .045 * np.sin(2 * np.pi * 27 * t))
        phase = np.cumsum(frequency) * (2 * np.pi / RATE)
        x = sum(np.sin(h * phase) / h ** 1.3 for h in range(1, 12))
        breath = shaped_noise(n, 65, 620) * (.63 + .37 * np.sin(2 * np.pi * 29 * t) ** 2)
        x = .48 * x + .42 * breath
        if large:
            x += .16 * np.sin(phase * .5)
    else:
        x = .65 * shaped_noise(n, 24 if large else 36, 230)
        x += .2 * shaped_noise(n, 180, 1100) * (.55 + .45 * np.sin(t * .8) ** 2)
        x += .16 * np.sin(2 * np.pi * hz * t + .9 * np.sin(t * .5))
    return x * swell(t, duration, 3.8, 5) * drift


def add(stereo, mono, start, gain=1, pan=0):
    i = round(start * RATE)
    n = min(len(mono), len(stereo) - i)
    stereo[i:i+n, 0] += mono[:n] * gain * np.sqrt((1 - pan) / 2)
    stereo[i:i+n, 1] += mono[:n] * gain * np.sqrt((1 + pan) / 2)


def hall(x):
    # Small early reflections and diffuse stereo tail; no discrete repeated words.
    n = int(RATE * 3.4)
    t = np.arange(n) / RATE
    result = x.copy()
    for ch in range(2):
        impulse = shaped_noise(n, 160, 4200) * np.exp(-t * 2.4)
        impulse[:int(RATE * .035)] = 0
        impulse /= np.sqrt(np.sum(impulse ** 2))
        result[:, ch] += .23 * signal.fftconvolve(x[:, ch] * .8 + x[:, 1-ch] * .2, impulse)[:len(x)]
        for delay, gain in [(.061, .10), (.113, .07), (.179, .04)]:
            offset = int((delay + ch * .013) * RATE)
            result[offset:, ch] += x[:-offset, 1-ch] * gain
    return result


def encode(audio, filename):
    audio = hall(audio)
    t = np.arange(len(audio)) / RATE
    audio *= swell(t, len(audio) / RATE, 1.6, 4)[:, None]
    audio = signal.sosfilt(signal.butter(2, 25, btype='highpass', fs=RATE, output='sos'), audio, axis=0)
    audio *= .64 / max(np.max(np.abs(audio)), 1e-8)
    target = OUT / filename
    # Consistent quiet source loudness, with an independent quieter player bus.
    command = [str(FFMPEG), '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0', '-af', 'loudnorm=I=-23:TP=-6:LRA=10', '-ar', str(RATE), '-codec:a', 'libmp3lame', '-b:a', '128k', str(target)]
    subprocess.run(command, input=audio.astype('<f4').tobytes(), check=True)
    return {'src': '/soundscapes/' + filename, 'durationSeconds': round(len(audio)/RATE, 3), 'sha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'bytes': target.stat().st_size}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tracks = []
    for index, (key, name, description, kind, root, notes) in enumerate(SCORE):
        duration = 30
        x = np.zeros((RATE * duration, 2))
        if kind in ['lion', 'thunder']:
            add(x, rumble(root, 20, kind == 'lion', key.startswith('great')), 1.5, .72, -.2)
            add(x, rumble(root * 1.015, 18, kind == 'lion', key.startswith('great')), 8, .35, .36)
            add(x, choir(110, 26), 1, .10, 0)
            add(x, bell(146.832, 15, True), 12, .10, .05)
        else:
            interval = 15 / max(len(notes)-1, 1)
            for j, note in enumerate(notes):
                hz = root * 2 ** (note / 12)
                length = 14 if kind in ['bowl', 'bow', 'choir'] else 10
                synth = {'bowl': lambda: bell(hz, length, True), 'bell': lambda: bell(hz, length), 'bow': lambda: string(hz, length, True), 'pluck': lambda: string(hz, length), 'choir': lambda: choir(hz, length), 'flute': lambda: flute(hz, length)}[kind]
                add(x, synth(), 1+j*interval, .48/(1+j*.12), (-.35 if j % 2 else .35))
            if kind in ['pluck', 'flute', 'bell']:
                add(x, string(146.832, 26, True), 1, .12, 0)
            elif kind in ['bow', 'choir']:
                add(x, bell(293.665, 15, True), 8, .17, -.25)
            else:
                add(x, choir(110, 26), 1, .10, 0)
        entry = {'id': key, 'name': name, 'description': description, **encode(x, key+'.mp3')}
        tracks.append(entry)
        print(name, entry['bytes'], flush=True)

    duration = 64
    bed = np.zeros((RATE * duration, 2))
    for start in [0, 20, 40]:
        for hz, gain, pan in [(73.416, .20, -.25), (110, .10, .3), (146.832, .07, 0)]:
            add(bed, choir(hz, 24), start, gain, pan)
    for start, hz, pan in [(1, 146.832, -.35), (23, 220, .3), (43, 293.665, -.2)]:
        add(bed, bell(hz, 18, True), start, .08, pan)
    manifest = {'version': 1, 'title': '十六微妙音声', 'artistic': '依第一品音声名目创作的声音意境；低钵、磬、弓弦、无词合声、合成低吼与远雷，不是历史声音复原，也不是玩家录音。', 'source': {'file': 'content/sutras/dizang-jing/chapters/01-daolitian/scripture.json', 'segmentIds': ['dz01-pT13p0777c1205-c0189', 'dz01-pT13p0777c1205-c0265']}, 'bed': {'id': 'assembly-bed', 'name': '法会底韵', **encode(bed, 'assembly-bed.mp3')}, 'tracks': tracks}
    (OUT/'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    main()
