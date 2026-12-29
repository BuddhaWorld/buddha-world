"""Add a quiet, deterministic room tail to speech; never change words or pitch."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

parser = argparse.ArgumentParser()
parser.add_argument('input')
parser.add_argument('output')
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
ffmpeg = shutil.which('ffmpeg') or str(root / 'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
rate = 32000
decoded = subprocess.run([ffmpeg, '-v', 'error', '-i', args.input, '-f', 'f32le', '-ac', '1', '-ar', str(rate), 'pipe:1'], check=True, capture_output=True).stdout
dry = np.frombuffer(decoded, dtype='<f4').astype(np.float64)
if len(dry) < rate * .15 or not np.isfinite(dry).all() or np.max(np.abs(dry)) < .001:
    raise ValueError('合成人声为空或音量异常，未写入成品。')

# A 35 ms pre-delay preserves consonants; the diffuse tail drops 60 dB in 1.25 s.
rng = np.random.default_rng(86)
time = np.arange(round(rate * 1.4)) / rate
tail = sosfilt(butter(2, 3400, fs=rate, output='sos'), rng.normal(size=len(time))) * np.exp(-6.908 * time / 1.25)
tail /= np.sqrt(np.sum(tail * tail))
impulse = np.pad(tail * .055, (round(rate * .035), 0))
for delay, gain in [(0.064, .065), (.111, .035), (.173, .018)]:
    impulse[round(rate * delay)] += gain
wet = fftconvolve(dry, impulse)
mixed = np.pad(dry, (0, len(wet) - len(dry))) + wet
Path(args.output).parent.mkdir(parents=True, exist_ok=True)
subprocess.run([ffmpeg, '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(rate), '-i', 'pipe:0',
    '-af', 'loudnorm=I=-19:LRA=11:TP=-1.5', '-ar', str(rate), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '128k', args.output],
    input=mixed.astype('<f4').tobytes(), check=True, capture_output=True)
print(json.dumps({'durationMs': round(len(mixed) / rate * 1000), 'dryDurationMs': round(len(dry) / rate * 1000), 'reverb': 'light-room-v1', 'sampleRate': rate}))
