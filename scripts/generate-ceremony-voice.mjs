import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {postMiniMax} from './minimax-direct.mjs';
import {speechInput,amitabhaPronunciation} from './speech-pronunciation.mjs';

const run=promisify(execFile);
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const work=path.join(root,'work/ceremony-audio');
const out=path.join(root,'apps/web/public/voices/ceremony');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const save=(p,v)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p+'.tmp',JSON.stringify(v,null,2)+'\n');fs.renameSync(p+'.tmp',p);};
const text=read(path.join(root,'content/ceremony/liturgy.json'));
const command=process.argv[2]??'plan';
const allowed=['plan','generate','mix','validate'];
if(!allowed.includes(command))throw new Error('使用 plan、generate、mix 或 validate。');
const MAX_NEW_CNY=1.5,MAX_TOTAL_CNY=55;
const tones={
 body:['唵/(ong1)','修多利/(xiu1)(duo1)(li4)','修摩利/(xiu1)(mo2)(li4)','娑婆喝/(suo1)(po2)(he1)'],
 speech:['唵/(ong1)','修利/(xiu1)(li4)','摩喝/(mo2)(he1)','萨婆喝/(sa4)(po2)(he1)'],
 mind:['唵/(ong1)','哇字辣达喝贺轰/(wa1)(zi4)(la4)(da2)(he1)(he4)(hong1)'],
 purification:['唵/(ong1)','娑哇/(suo1)(wa1)','婆哇熟驮/(po2)(wa1)(shu2)(tuo2)','达摩/(da2)(mo2)','婆哇熟度憾/(po2)(wa1)(shu2)(du4)(han4)'],
 land:['拿摩三满多/(na2)(mo2)(san1)(man3)(duo1)','母驮南/(mu3)(tuo2)(nan2)','唵/(ong1)','度噜/(du4)(lu1)','地尾/(di4)(wei3)','娑婆喝/(suo1)(po2)(he1)'],
};
const profiles=[
 {id:'lead',voice:'Chinese (Mandarin)_Gentleman',speed:.78,pitch:-1},
 {id:'companion',voice:'Chinese (Mandarin)_Wise_Women',speed:.78,pitch:0},
 {id:'young',voice:'Chinese (Mandarin)_Gentle_Youth',speed:.93,pitch:0},
];
const authorFile=path.join(root,'.local-data/author-voice/profile.json');
const authorProfile=fs.existsSync(authorFile)?read(authorFile):undefined;
const authorReady=['cloned','active'].includes(authorProfile?.status);
const authorVoice=authorReady?{id:'author',voice:authorProfile.voiceId,speed:.94,pitch:0}:undefined;
const entries=[
 ...text.pieces.map(p=>({...p,voices:[profiles[0],profiles[1]],chorus:true})),
 ...text.welcomes.map((w,i)=>({...w,speechText:w.text,voices:[authorVoice??{...profiles[i],speed:.94}],chorus:false})),
 ...Object.entries(text.invitation).map(([key,value])=>({id:'invite-'+key,text:value,speechText:value,voices:[{...profiles[0],speed:.92}],chorus:false})),
];
const entryOption=process.argv.indexOf('--entry');
const entryId=entryOption<0?'':process.argv[entryOption+1];
if(entryOption>=0&&!entries.some(e=>e.id===entryId))throw new Error('指定的仪轨片段不存在。');
const selected=entryId?entries.filter(e=>e.id===entryId):entries;
const billed=s=>Array.from(s).reduce((n,c)=>n+(/\p{Script=Han}/u.test(c)?2:1),0);
const requestEstimate=selected.reduce((n,e)=>n+billed(e.speechText)*e.voices.length*3.5/10000,0);
const plan={entries:selected.length,totalEntries:entries.length,requests:selected.reduce((n,e)=>n+e.voices.length,0),estimatedCny:Number(requestEstimate.toFixed(4)),maxNewCny:MAX_NEW_CNY,maxTotalCny:MAX_TOTAL_CNY,distinctSyntheticVoices:profiles.length,humanSources:0};
fs.mkdirSync(work,{recursive:true});fs.mkdirSync(out,{recursive:true});
if(command==='plan'){save(path.join(work,'plan.json'),plan);console.log(JSON.stringify(plan));process.exit(0);}
const ffmpeg=path.join(root,'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1');
const python=path.join(root,'work/buddha-voice/.venv/bin/python');
const ledgerPath=path.join(work,'ledger.json');
const ledger=fs.existsSync(ledgerPath)?read(ledgerPath):[];
const spent=()=>ledger.reduce((n,x)=>n+(x.costEstimateCny??0),0);
const oldSpent=()=>read(path.join(root,'work/buddha-voice/ledger.json')).reduce((n,x)=>n+(x.costEstimateCny??0),0);
const env=command==='generate'?Object.fromEntries(fs.readFileSync(path.join(root,'.env.local'),'utf8').split(/\r?\n/).filter(l=>l.includes('=')&&!l.trim().startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,'')])):{};
const manifestPath=path.join(out,'manifest.json');
const manifest=entryId&&fs.existsSync(manifestPath)?read(manifestPath):{version:1,synthetic:true,label:'参会仪轨合成领诵与伴诵',humanSources:0,authorIncluded:false,entries:{}};
if(command==='validate'){
 const current=read(manifestPath);
 for(const e of entries){
  const asset=current.entries[e.id];if(!asset||asset.text!==e.text||asset.synthetic!==true||asset.voices!==e.voices.length)throw new Error('仪轨目录不匹配：'+e.id);
  if(asset.sources?.length!==e.voices.length||e.voices.some((v,i)=>asset.sources[i].cacheId!==sha(JSON.stringify(speechPayload(e,v)))))throw new Error('仪轨配音读音或设置待更新：'+e.id);
  const file=path.join(root,'apps/web/public',asset.src);
  if(sha(fs.readFileSync(file))!==asset.sha256)throw new Error('音频哈希不匹配：'+e.id);
  await run(ffmpeg,['-v','error','-i',file,'-f','null','-']);
 }
 console.log(JSON.stringify({validated:entries.length,humanSources:0,estimatedCostCny:spent()}));process.exit(0);
}
const lock=path.join(work,'generation.lock');
if(fs.existsSync(lock)){
 const pid=Number(fs.readFileSync(lock,'utf8'));
 try{process.kill(pid,0);throw new Error('仪轨配音已有进程在运行。');}catch(e){if(e.code!=='ESRCH')throw e;fs.unlinkSync(lock);}
}
fs.writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600});
let cancelled=false,lastRequest=0;
process.on('SIGTERM',()=>{cancelled=true;});process.on('SIGINT',()=>{cancelled=true;});
const mixScript=String.raw`import sys,json,subprocess,numpy as np
from pathlib import Path
from scipy.signal import fftconvolve
ffmpeg,out,chorus,*files=sys.argv[1:]
rate=32000
def decode(file,tempo=None):
 args=[ffmpeg,'-v','error','-i',file]
 if tempo: args+=['-af','atempo='+str(tempo)]
 args+=['-f','f32le','-ac','1','-ar',str(rate),'pipe:1']
 data=subprocess.run(args,capture_output=True,check=True).stdout
 x=np.frombuffer(data,dtype='<f4').astype(np.float64)
 if len(x)<rate*.2 or not np.isfinite(x).all() or np.max(np.abs(x))<.001: raise ValueError('音频为空或无有效人声')
 nonzero=np.flatnonzero(np.abs(x)>.006)
 if len(nonzero): x=x[max(0,nonzero[0]-round(rate*.10)):min(len(x),nonzero[-1]+round(rate*.18))]
 x/=max(.12,np.max(np.abs(x)))
 return x
lead=decode(files[0]); leadN=len(lead); tail=round(rate*.85)
mix=np.zeros((leadN+tail,2)); mix[:leadN,:]=lead[:,None]*.70
if chorus=='1':
 for i,file in enumerate(files[1:]):
  companion=decode(file); ratio=len(companion)/leadN
  companion=decode(file,min(2,max(.5,ratio)))
  delay=round(rate*.045); n=min(len(companion),len(mix)-delay)
  mix[delay:delay+n,0]+=companion[:n]*.16
  mix[delay:delay+n,1]+=companion[:n]*.24
 # Early reflections broaden two synthetic sources; they are not additional singers.
 for delay,gain in [(.078,.055),(.143,.036),(.219,.022),(.361,.012)]:
  d=round(delay*rate); n=min(leadN,len(mix)-d)
  mix[d:d+n,0]+=lead[:n]*gain
  mix[d:d+n,1]+=lead[:n]*gain*.82
else:
 d=round(.09*rate); n=min(leadN,len(mix)-d); mix[d:d+n,:]+=lead[:n,None]*.035
mix*=min(1,.90/max(.001,np.max(np.abs(mix))))
Path(out).parent.mkdir(parents=True,exist_ok=True)
normalized=subprocess.run([ffmpeg,'-v','error','-f','f32le','-ac','2','-ar',str(rate),'-i','pipe:0','-af','loudnorm=I=-19:LRA=9:TP=-3','-f','f32le','-ac','2','-ar',str(rate),'pipe:1'],input=mix.astype('<f4').tobytes(),capture_output=True,check=True).stdout
master=np.frombuffer(normalized,dtype='<f4').copy()
master*=min(1,.80/max(.001,float(np.max(np.abs(master)))))
for attempt in range(3):
 subprocess.run([ffmpeg,'-v','error','-y','-f','f32le','-ac','2','-ar',str(rate),'-i','pipe:0','-c:a','libmp3lame','-b:a','128k',out],input=master.tobytes(),capture_output=True,check=True)
 final=subprocess.run([ffmpeg,'-v','error','-i',out,'-f','f32le','-ac','2','-ar',str(rate),'pipe:1'],capture_output=True,check=True).stdout
 decoded=np.frombuffer(final,dtype='<f4');peak=float(np.max(np.abs(decoded)))
 if np.isfinite(decoded).all() and peak<=.9:break
 if not np.isfinite(decoded).all():raise ValueError('编码后出现无效采样')
 master*=.86/peak
else:raise ValueError('编码后峰值检查失败')
print(json.dumps({'durationMs':round(len(final)/8/rate*1000),'dryDurationMs':round(leadN/rate*1000),'sampleRate':rate,'channels':2,'peak':peak,'processVersion':'headroom-v2'}))
`;
fs.writeFileSync(path.join(work,'mix.py'),mixScript);
function speechPayload(entry,profile){
 // Mantras already have reviewed phonetic input; only share the requested Buddha-name rule.
 const spoken=speechInput(entry.speechText,[amitabhaPronunciation]);
 const pronunciationTones=[...(tones[entry.id]??[]),...(spoken.pronunciationTones??[])];
 return {model:'speech-2.8-hd',text:spoken.speechText,stream:false,voice_setting:{voice_id:profile.voice,speed:profile.speed,vol:1,pitch:profile.pitch,emotion:'calm'},audio_setting:{sample_rate:32000,bitrate:128000,format:'mp3',channel:1},language_boost:'Chinese',output_format:'hex',...(pronunciationTones.length?{pronunciation_dict:{tone:pronunciationTones}}:{})};
}
async function synthesize(entry,profile){
 const payload=speechPayload(entry,profile);
 const hash=sha(JSON.stringify(payload)),file=path.join(work,hash+'.mp3');
 if(fs.existsSync(file))return {file,cacheId:hash,profile:profile.id};
 if(command!=='generate')throw new Error('缺少缓存音频：'+entry.id+'/'+profile.id);
 if(cancelled)throw new Error('已停止新的配音请求。');
 if(ledger.some(x=>x.cacheId===hash&&['pending','unknown'].includes(x.status)))throw new Error('此片段有未确认请求，请先核对账单。');
 const estimate=billed(entry.speechText)*3.5/10000;
 if(spent()+estimate>MAX_NEW_CNY||oldSpent()+spent()+(authorReady?authorProfile.activationEstimateCny:0)+estimate>MAX_TOTAL_CNY)throw new Error('达到仪轨配音预算上限。');
 if(!env.MINIMAX_API_KEY||!env.MINIMAX_DIRECT_INTERFACE)throw new Error('缺少本地语音服务配置。');
 const wait=Math.max(0,lastRequest+4200-Date.now());if(wait)await new Promise(r=>setTimeout(r,wait));lastRequest=Date.now();
 const row={id:entry.id,profile:profile.id,cacheId:hash,status:'pending',startedAt:new Date().toISOString(),costEstimateCny:estimate};ledger.push(row);save(ledgerPath,ledger);
 try{
  const result=await postMiniMax('/v1/t2a_v2',payload,env.MINIMAX_API_KEY,env.MINIMAX_DIRECT_INTERFACE);
  if(result.base_resp?.status_code!==0){row.status='failed';row.costEstimateCny=0;row.providerCode=result.base_resp?.status_code;save(ledgerPath,ledger);throw new Error('语音服务未完成片段，状态 '+row.providerCode);}
  if(typeof result.data?.audio!=='string'||!/^[0-9a-f]+$/i.test(result.data.audio)||result.data.audio.length<100)throw new Error('成功回执没有有效音频。');
  fs.writeFileSync(file,Buffer.from(result.data.audio,'hex'));
  if(profile.id==='author'){authorProfile.status='active';authorProfile.activatedAt??=new Date().toISOString();save(authorFile,authorProfile);fs.chmodSync(authorFile,0o600);}
  row.status='success';row.finishedAt=new Date().toISOString();row.usageCharacters=result.extra_info?.usage_characters;row.costEstimateCny=(row.usageCharacters??billed(entry.speechText))*3.5/10000;save(ledgerPath,ledger);
  console.log(JSON.stringify({id:entry.id,voice:profile.id,status:'generated',estimatedCostCny:Number(spent().toFixed(4))}));
  return {file,cacheId:hash,profile:profile.id};
 }catch(error){if(row.status==='pending'){row.status='unknown';save(ledgerPath,ledger);}throw error;}
}
try{
 for(const e of selected){
  const sources=[];for(const v of e.voices)sources.push(await synthesize(e,v));
  const output=path.join(out,e.id+'.mp3');
  const processed=await run(python,[path.join(work,'mix.py'),ffmpeg,output,e.chorus?'1':'0',...sources.map(s=>s.file)]);
  const metrics=JSON.parse(processed.stdout.trim());
  manifest.entries[e.id]={src:'/voices/ceremony/'+e.id+'.mp3',durationMs:metrics.durationMs,text:e.text,...speechInput(e.speechText,[amitabhaPronunciation]),synthetic:true,voices:e.voices.length,sha256:sha(fs.readFileSync(output)),sources:sources.map(s=>({synthetic:true,profile:s.profile,cacheId:s.cacheId})),...metrics};
  if(e.id.startsWith('welcome-')&&authorReady){manifest.authorWelcome=true;manifest.authorWelcomeLabel='迎请采用作者授权的合成音色';}
  manifest.complete=Object.keys(manifest.entries).length===entries.length;save(manifestPath,manifest);
 }
 save(path.join(work,'result.json'),{...plan,completed:true,estimatedCostCny:spent(),manifestSha256:sha(fs.readFileSync(manifestPath)),completedAt:new Date().toISOString()});
 console.log(JSON.stringify({status:'complete',entries:entries.length,estimatedCostCny:spent(),humanSources:0}));
}finally{fs.rmSync(lock,{force:true});}
