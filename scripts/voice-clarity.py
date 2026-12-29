"""Master a cached voice without added echo, denoising, pitch shifting, or text changes."""
import json,subprocess,sys
from pathlib import Path
import numpy as np

root=Path(__file__).resolve().parents[1]
ff=root/'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
source,target=map(Path,sys.argv[1:3]);rate=32000
def decode(path):
 return np.frombuffer(subprocess.run([str(ff),'-v','error','-i',str(path),'-f','f32le','-ar',str(rate),'-ac','1','-'],capture_output=True,check=True).stdout,dtype='<f4').copy()
dry=decode(source)
if len(dry)<rate*.15 or not np.isfinite(dry).all() or np.max(np.abs(dry))<.001:raise ValueError('干声无有效信号')
data=subprocess.run([str(ff),'-v','error','-i',str(source),'-af','loudnorm=I=-19:LRA=11:TP=-3','-f','f32le','-ar',str(rate),'-ac','1','-'],capture_output=True,check=True).stdout
normalized=np.frombuffer(data,dtype='<f4').copy();normalized*=min(1,.80/max(.001,float(np.max(np.abs(normalized)))))
target.parent.mkdir(parents=True,exist_ok=True)
for attempt in range(3):
 subprocess.run([str(ff),'-v','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','160k','-f','mp3',str(target)],input=normalized.tobytes(),capture_output=True,check=True)
 final=decode(target);peak=float(np.max(np.abs(final)))
 if peak<=.9:break
 normalized*=.86/peak
else:raise ValueError('编码后峰值检查未通过')
if not np.isfinite(final).all() or abs(len(final)-len(dry))>rate*.03:raise ValueError('编码后时长或信号异常')
print(json.dumps({'durationMs':round(len(final)/rate*1000),'peak':peak,'processVersion':'clarity-v1'}))
