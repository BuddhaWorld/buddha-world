"""Decode every current soundtrack; signal metrics are not a listening-quality verdict."""
import argparse,concurrent.futures,hashlib,json,subprocess,importlib.util
from pathlib import Path
import numpy as np

parser=argparse.ArgumentParser();parser.add_argument('--output',default='work/all-voice-review/audio-audit.json');args=parser.parse_args()
root=Path(__file__).resolve().parents[1];ff=root/'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
read=lambda p:json.loads((root/p).read_text());items=[]
spec=importlib.util.spec_from_file_location('name_flow',root/'scripts/voice-name-flow.py');name_flow=importlib.util.module_from_spec(spec);spec.loader.exec_module(name_flow)
for key,e in read('apps/web/public/voices/manifest.json')['entries'].items():
 items.append({'kind':'scripture','key':key,'speaker':e['speakerId'],'path':'apps/web/public'+e['src'],'sha256':e['sha256'],'durationMs':e['durationMs'],'raw':'work/buddha-voice/dry/'+e['cacheId']+'.mp3',**({'nameFlow':e['nameFlow']} if e.get('nameFlow',{}).get('removedMs') else {})})
 if e.get('clean') and e['clean']['src']!=e['src']:
  c=e['clean'];items.append({'kind':'clear-scripture','key':key+'/clear','speaker':e['speakerId'],'path':'apps/web/public'+c['src'],'sha256':c['sha256'],'durationMs':c['durationMs']})
for key,e in read('apps/web/public/voices/ceremony/manifest.json')['entries'].items():
 items.append({'kind':'ceremony','key':key,'speaker':'assembly','path':'apps/web/public'+e['src'],'sha256':e['sha256'],'durationMs':e['durationMs']})
for name,e in read('apps/web/public/voices/ceremony/accompaniment.json').get('entries',{}).items() if (root/'apps/web/public/voices/ceremony/accompaniment.json').exists() else []:
 items.append({'kind':'accompaniment','key':name,'speaker':'companion','path':'apps/web/public'+e['src'],'sha256':e['sha256']})
registry=read('packages/shared-assets/registry.json')
companion='apps/web/public/voices/ceremony/opening-companion.mp3'
for asset in registry:
 if companion in asset.get('sha256',{}):
  items.append({'kind':'accompaniment','key':'opening-companion','speaker':'companion','path':companion,'sha256':asset['sha256'][companion]});break
library=root/'.local-data/choir/mixes'
if (library/'index.json').exists():
 for e in json.loads((library/'index.json').read_text()).get('entries',[]):
  name=e.get('file',e['piece']+'.wav')
  if Path(name).name!=name:raise ValueError('合声文件名无效')
  # Read-only inspection; no private source identifiers appear in the report.
  items.append({'kind':'published-choir','key':e['piece'],'speaker':'published-choir','path':str((library/name).relative_to(root)),'durationMs':e['durationMs']})
sound=read('apps/web/public/soundscapes/manifest.json')
for e in [sound['bed'],*sound['tracks'],read('content/ceremony/arrival-sound.json')['clip']]:
 items.append({'kind':'environment','key':e.get('id','arrival'),'speaker':'environment','path':'apps/web/public'+e['src'],'sha256':e['sha256']})
def metrics(path):
 result=subprocess.run([str(ff),'-v','error','-i',str(root/path),'-f','f32le','-ar','32000','-ac','2','-'],capture_output=True,check=True);x=np.frombuffer(result.stdout,dtype='<f4').reshape(-1,2);n=len(x)//640
 if not n:raise ValueError('音频过短')
 rms=np.sqrt(np.mean(x[:n*640].reshape(n,640,2)**2,axis=(1,2)));peak=float(np.abs(x).max())
 return {'durationSeconds':len(x)/32000,'peak':peak,'channelPeaks':np.abs(x).max(axis=0).tolist(),'clippedSamples':int((np.abs(x)>=.999).sum()),'finite':bool(np.isfinite(x).all()),'rms':float(np.sqrt(np.mean(x*x))),'maxSampleStep':float(np.abs(np.diff(x,axis=0)).max()),'quietFrameDb':float(20*np.log10(max(np.percentile(rms,10),1e-9))),'nearSilentFraction':float((rms<.0001).mean())}
def audit(e):
 row={**e,'errors':[]}
 try:
  p=root/e['path'];row['hashMatches']=not e.get('sha256') or hashlib.sha256(p.read_bytes()).hexdigest()==e['sha256'];row['signal']=metrics(e['path'])
  if not row['hashMatches']:row['errors'].append('文件校验值不符')
  if not row['signal']['finite'] or row['signal']['rms']<.00001:row['errors'].append('无效或静音信号')
  if row['signal']['clippedSamples']:row['errors'].append('存在触顶采样')
  if e.get('durationMs') and abs(row['signal']['durationSeconds']*1000-e['durationMs'])>160:row['errors'].append('目录时长不符')
  if e.get('raw'):
   row['rawSignal']=metrics(e['raw'])
   if not row['rawSignal']['finite'] or row['rawSignal']['rms']<.00001:row['errors'].append('干声无效或静音')
   if row['rawSignal']['clippedSamples']:row['errors'].append('干声存在触顶采样')
  if e.get('nameFlow'):
   flow=e['nameFlow'];wav=root/'work/buddha-voice/name-flow'/(flow['cacheId']+'.wav')
   def mono(p):return np.frombuffer(subprocess.run([str(ff),'-v','error','-i',str(p),'-ar','32000','-ac','1','-f','f32le','-'],check=True,capture_output=True).stdout,dtype='<f4')
   original=mono(root/e['raw']);actual=mono(wav);gaps=name_flow.quiet_gaps(original);cuts=[(round(c['start']*32000),round(c['end']*32000)) for c in flow['cuts']]
   if any(c not in gaps for c in cuts):row['errors'].append('名号剪辑涉及非静音区间')
   if any(not any(r['name']==c['name'] and c['start']>r['start']+.099 and c['end']<r['end']-.099 for r in flow['ranges']) for c in flow['cuts']):row['errors'].append('剪辑超出完整名号范围')
   rebuilt=name_flow.compress(original,cuts)
   if len(actual)!=len(rebuilt) or not np.array_equal(actual,rebuilt):row['errors'].append('名号处理改变了约定静音区间以外的采样')
   if hashlib.sha256(wav.read_bytes()).hexdigest()!=flow['outputSha256']:row['errors'].append('名号处理缓存校验值不符')
   row['nameFlowSamplesPreserved']=not row['errors']
 except Exception as error:row['errors'].append(str(error))
 return row
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:results=list(pool.map(audit,items))
roles={}
for r in results:
 key=r['speaker'];roles.setdefault(key,{'clips':0,'errors':0,'peak':0,'seconds':0});a=roles[key];a['clips']+=1;a['errors']+=len(r['errors']);a['peak']=max(a['peak'],r.get('signal',{}).get('peak',0));a['seconds']+=r.get('signal',{}).get('durationSeconds',0)
report={'checkedFiles':len(results),'rawCachesChecked':sum('rawSignal' in r for r in results),'errors':[{'key':r['key'],'errors':r['errors']} for r in results if r['errors']],'roles':roles,'scope':'逐文件解码、校验值、时长、有限值、触顶、静音检查；不代替主观毛刺、音色及逐字读音审听。','results':results}
out=root/args.output;out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:report[k] for k in ('checkedFiles','rawCachesChecked','errors','roles')},ensure_ascii=False,indent=2))
if report['errors']:raise SystemExit(1)
