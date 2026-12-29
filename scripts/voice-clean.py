"""Normalize narration and human dialogue without hall reverberation."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
ffmpeg=root/'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
source,target=map(Path,sys.argv[1:3])
pcm=subprocess.run([str(ffmpeg),'-v','error','-i',str(source),'-f','f32le','-ar','32000','-ac','1','-'],capture_output=True,check=True).stdout
samples=np.frombuffer(pcm,dtype=np.float32)
if len(samples)<4800 or float(np.sqrt(np.mean(samples**2)))<.0001: raise ValueError('音频过短或无有效人声')
target.parent.mkdir(parents=True,exist_ok=True)
subprocess.run([str(ffmpeg),'-v','error','-y','-i',str(source),'-af','loudnorm=I=-19:LRA=11:TP=-1.5','-ar','32000','-ac','1','-b:a','128k','-f','mp3',str(target)],check=True)
print(json.dumps({'durationMs':round(len(samples)/32),'effectVersion':'clear-v1'}))
