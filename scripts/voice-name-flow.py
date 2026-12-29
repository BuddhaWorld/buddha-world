"""Compress only long near-silent gaps strictly inside aligned sacred names.

Uses the saved transcript for alignment, never ASR guesses or global silence removal.
The original paid synthesis cache is immutable. Output is lossless before mastering.
"""
import json
import re
import subprocess
import sys
from pathlib import Path
import numpy as np

RATE = 32000
FRAME = 320
MIN_GAP = .24
KEEP_GAP = .08


def quiet_gaps(samples):
    frames = samples[:len(samples)//FRAME*FRAME].reshape(-1, FRAME)
    quiet = (np.sqrt(np.mean(frames**2, axis=1)) < .0012) & (np.max(np.abs(frames), axis=1) < .006)
    edges = np.diff(np.r_[False, quiet, False].astype(int))
    return [(int(a*FRAME), int(b*FRAME)) for a, b in zip(np.where(edges == 1)[0], np.where(edges == -1)[0]) if (b-a)*FRAME/RATE >= MIN_GAP]


def compress(samples, gaps):
    result = samples.copy()
    for a, b in reversed(gaps):
        left = a + round(KEEP_GAP*RATE/2)
        right = b - round(KEEP_GAP*RATE/2)
        # Fade only the near-silent join; spoken samples are never cut or stretched.
        fade = round(.005*RATE)
        result[left-fade:left] *= np.linspace(1, 0, fade)
        result[right:right+fade] *= np.linspace(0, 1, fade)
        result = np.concatenate((result[:left], result[right:]))
    return result


def main():
    config = json.loads(Path(sys.argv[1]).read_text())
    root = Path(__file__).resolve().parents[1]
    ffmpeg = str(root/'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
    pcm = subprocess.run([ffmpeg, '-v', 'error', '-i', config['source'], '-ar', str(RATE), '-ac', '1', '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    samples = np.frombuffer(pcm, dtype='<f4')
    if len(samples) < RATE*.15 or not np.isfinite(samples).all():
        raise ValueError('名号连读输入无效')
    gaps = quiet_gaps(samples)
    ranges, cuts = [], []
    if gaps:
        from faster_whisper import WhisperModel
        from faster_whisper.tokenizer import Tokenizer
        from faster_whisper.audio import pad_or_trim
        from scipy.signal import resample_poly
        text = re.sub(r'\([^)]*\)|<#[\d.]+#>', '', config['text'])
        if len(samples)/RATE > 30:
            raise ValueError('名号对齐需要分窗，未自动剪切超过三十秒的经句')
        model = WhisperModel('tiny', device='cpu', compute_type='int8', cpu_threads=2,
                             download_root=str(root/'work/buddha-voice/asr-model'), local_files_only=True)
        features = model.feature_extractor(resample_poly(samples, 1, 2).astype(np.float32))
        tokenizer = Tokenizer(model.hf_tokenizer, model.model.is_multilingual, task='transcribe', language='zh')
        aligned = model.find_alignment(tokenizer, [tokenizer.encode(text)], model.encode(pad_or_trim(features)), min(features.shape[-1], 3000))[0]
        if ''.join(w['word'] for w in aligned) != text:
            raise ValueError('名号对齐文字不一致，未写入剪辑')
        positions, offset = [], 0
        for word in aligned:
            positions.append((offset, offset+len(word['word']), float(word['start']), float(word['end'])))
            offset += len(word['word'])
        occupied = set()
        for name in config['names']:
            start = 0
            while (index := text.find(name['spoken'], start)) >= 0:
                end = index + len(name['spoken'])
                start = end
                indices = set(range(index, end))
                if occupied & indices:
                    continue
                occupied |= indices
                words = [w for w in positions if w[0] < end and w[1] > index]
                if not words:
                    raise ValueError('名号缺少时间范围')
                begin, finish = words[0][2], words[-1][3]
                ranges.append({'name': name['name'], 'start': round(begin, 3), 'end': round(finish, 3)})
                for a, b in gaps:
                    # Keep speech on both sides inside this name, and never touch a sentence gap.
                    if a/RATE > begin+.1 and b/RATE < finish-.1 and (a, b) not in [(c['a'], c['b']) for c in cuts]:
                        cuts.append({'a': a, 'b': b, 'name': name['name'], 'start': round(a/RATE, 3), 'end': round(b/RATE, 3), 'removedMs': round((b-a)/RATE*1000-KEEP_GAP*1000)})
    cuts.sort(key=lambda c: c['a'])
    result = compress(samples, [(c['a'], c['b']) for c in cuts])
    target = Path(config['output'])
    if cuts:
        target.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([ffmpeg, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'pcm_f32le', str(target)], input=result.astype('<f4').tobytes(), check=True, capture_output=True)
    report = {'version': 1, 'alignmentModel': 'Whisper tiny', 'names': [n['name'] for n in config['names']], 'ranges': ranges,
              'cuts': [{k: v for k, v in c.items() if k not in ['a', 'b']} for c in cuts],
              'durationMs': round(len(result)/RATE*1000), 'removedMs': round((len(samples)-len(result))/RATE*1000)}
    print(json.dumps(report, ensure_ascii=False))


if __name__ == '__main__':
    main()
