"""Prepare the original generated crowd loop and a reproducible seating cue."""
import hashlib
import json
from pathlib import Path
import subprocess
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
FF=ROOT/'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
WORK=ROOT/'work/arrival-crowd'
SOURCE=WORK/'source.mp3'
OUT=ROOT/'apps/web/public/soundscapes/arrival/crowd.mp3'
RATE=32000

def decode(path):
    r=subprocess.run([str(FF),'-v','error','-xerror','-i',str(path),'-ar',str(RATE),'-ac','2','-f','f32le','-'],capture_output=True,check=True)
    return np.frombuffer(r.stdout,dtype='<f4').reshape(-1,2).copy()

x=decode(SOURCE)
assert abs(len(x)/RATE-20)<.15 and np.isfinite(x).all()
cross=round(.8*RATE)
phase=np.linspace(0,np.pi/2,cross)[:,None]
seam=x[-cross:]*np.cos(phase)+x[:cross]*np.sin(phase)
loop=np.concatenate([x[cross:-cross],seam])
OUT.parent.mkdir(parents=True,exist_ok=True)
filters=f'highpass=f=90,lowpass=f=4200,loudnorm=I=-24:TP=-5:LRA=7,afade=t=in:d=0.008,afade=t=out:st={len(loop)/RATE-.008}:d=0.008'
subprocess.run([str(FF),'-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','2','-i','pipe:0','-af',filters,'-ar',str(RATE),'-c:a','libmp3lame','-b:a','128k',str(OUT)],input=loop.astype('<f4').tobytes(),check=True)
audio=decode(OUT)
assert np.max(np.abs(audio))<.65 and np.sqrt(np.mean(audio**2))>.002
voices=json.loads((ROOT/'apps/web/public/voices/ceremony/manifest.json').read_text())
settings={'version':1,'clip':{'src':'/soundscapes/arrival/crowd.mp3','sha256':hashlib.sha256(OUT.read_bytes()).hexdigest(),'durationSeconds':len(audio)/RATE,'sampleRate':RATE,'channels':2},'seatingCue':{'stepId':'welcome-a','phrase':'这边请坐','timeSeconds':2.4,'voiceSha256':voices['entries']['welcome-a']['sha256']},'artistic':'合成人群环境声，用于模拟来会大众入场；不是在线会友麦克风或真人法会录音。'}
(ROOT/'content/ceremony/arrival-sound.json').write_text(json.dumps(settings,ensure_ascii=False,indent=2)+'\n')
report={'sourceDurationSeconds':len(x)/RATE,'loopDurationSeconds':len(audio)/RATE,'peakDb':float(20*np.log10(np.max(np.abs(audio)))),'rmsDb':float(20*np.log10(np.sqrt(np.mean(audio**2)))),'seamDifference':float(np.max(np.abs(audio[0]-audio[-1]))),'sourceSha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'processedSha256':settings['clip']['sha256']}
(WORK/'audio-audit.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
