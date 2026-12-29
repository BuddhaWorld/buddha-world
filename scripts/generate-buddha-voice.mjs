import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {Converter} from 'opencc-js';
import {postMiniMax} from './minimax-direct.mjs';
import {voiceRoles,performanceText} from './voice-roles.mjs';
import {buildVoiceClarity} from './build-voice-clarity.mjs';
import {speechInput,speechCachePayload} from './speech-pronunciation.mjs';
import {prepareNameFlow,voiceProcessFingerprint} from './voice-name-flow.mjs';
const runFile=promisify(execFile);

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const work=path.join(root,'work/buddha-voice');
const output=path.join(root,'apps/web/public/voices');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const hash=value=>createHash('sha256').update(value).digest('hex');
const save=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(value,null,2)+'\n');fs.renameSync(file+'.tmp',file);};
const convert=Converter({from:'tw',to:'cn'});
const chaptersRoot=path.join(root,'content/sutras/dizang-jing/chapters');
const chapters=fs.readdirSync(chaptersRoot).filter(dir=>fs.existsSync(path.join(chaptersRoot,dir,'scripture.json'))).map(dir=>read(path.join(chaptersRoot,dir,'scripture.json'))).sort((a,b)=>Number(a.id.split('-')[1])-Number(b.id.split('-')[1]));
const allEntries=chapters.flatMap(chapter=>chapter.segments.map(s=>({chapterId:chapter.id,segmentId:s.id,speakerId:s.speakerId,text:convert(s.text),rawTextSha256:hash(s.text),...speechInput(convert(s.text))})));
for(const entry of allEntries)entry.speechText=performanceText(entry);
const entries=allEntries.filter(e=>/[\p{L}\p{N}]/u.test(e.text));
const silentEntries=allEntries.filter(e=>!/[\p{L}\p{N}]/u.test(e.text));
const billable=text=>Array.from(text).reduce((n,c)=>n+(/\p{Script=Han}/u.test(c)?2:1),0);
const totalCharacters=entries.reduce((n,e)=>n+billable(e.text),0);
const command=process.argv[2]??'plan';
const option=(name,fallback)=>{const index=process.argv.indexOf(name);return index<0?fallback:process.argv[index+1];};
const baseSettings={model:'speech-2.8-hd',speed:.92,vol:1,pitch:0,emotion:'calm',sampleRate:32000,bitrate:128000};
const plan={speakers:Object.keys(voiceRoles).length,segments:entries.length,sourceSegments:allEntries.length,silentSegments:silentEntries.length,billableCharacters:totalCharacters,synthesisEstimateCny:Number((totalCharacters*3.5/10000).toFixed(3)),voiceActivationEstimateCny:29.7,settings:baseSettings};
if(command==='plan'){save(path.join(work,'plan.json'),{...plan,entries,silentEntries});console.log(JSON.stringify(plan,null,2));process.exit(0);}
if(command!=='generate')throw new Error('使用 plan 或 generate。');
const profiles=Object.fromEntries(Object.entries(voiceRoles).map(([id,role])=>{
 const file=role.profile&&path.join(work,role.profile);
 const privateProfile=file&&fs.existsSync(file)?read(file):undefined;
 const ready=!role.custom||['preview-ready','cloned'].includes(privateProfile?.status);
 const settings={...baseSettings,speed:role.speed,pitch:role.pitch,emotion:role.emotion};
 const voiceId=privateProfile?.voiceId??role.voiceId;
 return [id,{...role,voiceId,settings,ready,voiceFingerprint:hash(JSON.stringify({voiceId,...settings}))}];
}));
const env=Object.fromEntries(fs.readFileSync(path.join(root,'.env.local'),'utf8').split(/\r?\n/).filter(line=>line.includes('=')&&!line.trim().startsWith('#')).map(line=>[line.slice(0,line.indexOf('=')),line.slice(line.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,'')]));
if(!env.MINIMAX_API_KEY)throw new Error('缺少本地语音密钥。');
const networkInterface=option('--interface',env.MINIMAX_DIRECT_INTERFACE??'');
const budget=Number(option('--budget-cny','55'));
const concurrency=Number(option('--concurrency','2'));
const rpm=Number(option('--rpm','9'));
const limit=Number(option('--limit',String(entries.length)));
if(!Number.isFinite(budget)||budget<=0||!Number.isInteger(concurrency)||concurrency<1||concurrency>3||!Number.isInteger(limit)||limit<1||!Number.isFinite(rpm)||rpm<1||rpm>60)throw new Error('预算、并发、速率或数量参数无效。');
const selected=entries.filter(e=>(!option('--speaker','')||option('--speaker','').split(',').includes(e.speakerId))&&(!process.argv.includes('--ready-only')||profiles[e.speakerId]?.ready)&&(!option('--segment','')||e.segmentId===option('--segment',''))&&(!option('--chapter','')||e.chapterId===`dizang-${option('--chapter','').padStart(2,'0')}`)&&(!process.argv.includes('--changed-only')||e.pronunciationChanges.length)).slice(0,limit);
if(!selected.length)throw new Error('未找到指定经句。');
for(const e of selected)if(!profiles[e.speakerId]?.ready)throw new Error(`${e.speakerId} 的参考音色尚未就绪。`);
const ledgerPath=path.join(work,'ledger.json');
const ledger=fs.existsSync(ledgerPath)?read(ledgerPath):[];
const manifestPath=path.join(output,'manifest.json');
const manifest=fs.existsSync(manifestPath)?read(manifestPath):{version:1,synthetic:true,label:'地藏经人物合成配音',entries:{}};
// Migrate finished Buddha clips without changing their paths or cache identities.
const legacy=path.join(output,'shakyamuni/manifest.json');
if(fs.existsSync(legacy))for(const [key,value] of Object.entries(read(legacy).entries))if(!manifest.entries[key])manifest.entries[key]=value;
manifest.silentSegments=Object.fromEntries(silentEntries.map(e=>[`${e.chapterId}/${e.segmentId}`,{...e,reason:'本屏只有标点，保持静音'}]));
manifest.expectedSegments=entries.length;
manifest.roles=Object.fromEntries(Object.entries(voiceRoles).map(([id,r])=>[id,{style:r.style,synthetic:true}]));
save(manifestPath,manifest);
const uncertain=ledger.filter(item=>['pending','unknown'].includes(item.status)&&!fs.existsSync(path.join(work,'dry',item.cacheId+'.mp3')));
if(uncertain.length&&!process.argv.includes('--retry-uncertain'))throw new Error('存在结果未确认的收费请求；核对 ledger.json 后，可使用 --retry-uncertain 在保留原请求预算的前提下重试。');
const lock=path.join(work,'generation.lock');
if(fs.existsSync(lock)){
 const pid=Number(fs.readFileSync(lock,'utf8'));
 try{process.kill(pid,0);throw new Error('另一个配音进程正在运行。');}catch(error){if(error.code!=='ESRCH')throw error;fs.unlinkSync(lock);}
}
fs.writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600});
const python=path.join(work,'.venv/bin/python');
const effects=Object.fromEntries(['hall','clear'].map(sound=>{const file=path.join(root,'scripts',sound==='hall'?'voice-reverb.py':'voice-clean.py');return [sound,{file,fingerprint:hash(fs.readFileSync(file))}];}));
fs.mkdirSync(path.join(work,'dry'),{recursive:true});fs.mkdirSync(output,{recursive:true});
const spent=()=>ledger.reduce((n,x)=>n+(x.costEstimateCny??0),0);
let cursor=0,finished=0,stopped=false,interrupted=false;
process.on('SIGTERM',()=>{interrupted=true;});
process.on('SIGINT',()=>{interrupted=true;});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let gate=Promise.resolve(),lastRequest=0,cooldownUntil=0;
function requestSlot(){
 const slot=gate.then(async()=>{
  while(Date.now()<Math.max(lastRequest+60000/rpm,cooldownUntil))await sleep(Math.min(30000,Math.max(lastRequest+60000/rpm,cooldownUntil)-Date.now()));
  lastRequest=Date.now();
 });
 gate=slot.catch(()=>{});return slot;
}
async function synthesize(entry,dry,cacheId){
 const profile=profiles[entry.speakerId],settings=profile.settings;
 const activation=!profile.custom||ledger.some(x=>x.voiceId===profile.voiceId&&x.kind==='synthesis'&&['pending','success','unknown'].includes(x.status))?0:9.9;
 const estimate=billable(entry.speechText)*3.5/10000+activation;
 if(spent()+estimate>budget)throw new Error('达到本次预算上限，已保留完成的经句。');
 const record={kind:'synthesis',cacheId,voiceId:profile.voiceId,key:`${entry.chapterId}/${entry.segmentId}`,status:'pending',startedAt:new Date().toISOString(),costEstimateCny:estimate};
 ledger.push(record);save(ledgerPath,ledger);
 let response;
 try{
  for(let attempt=0;attempt<4;attempt++){
   await requestSlot();record.lastAttemptAt=new Date().toISOString();save(ledgerPath,ledger);
   const payload={model:settings.model,text:entry.speechText,stream:false,voice_setting:{voice_id:profile.voiceId,speed:settings.speed,vol:settings.vol,pitch:settings.pitch,emotion:settings.emotion},audio_setting:{sample_rate:settings.sampleRate,bitrate:settings.bitrate,format:'mp3',channel:1},language_boost:'Chinese',output_format:'hex',...(entry.pronunciationTones?.length?{pronunciation_dict:{tone:entry.pronunciationTones}}:{})};
   if(networkInterface)response=await postMiniMax('/v1/t2a_v2',payload,env.MINIMAX_API_KEY,networkInterface);
   else{
   const http=await fetch('https://api.minimax.cn/v1/t2a_v2',{
    method:'POST',headers:{Authorization:`Bearer ${env.MINIMAX_API_KEY}`,'Content-Type':'application/json'},signal:AbortSignal.timeout(150000),
    body:JSON.stringify(payload),
   });
   if(!http.ok)throw new Error(`语音接口返回状态 ${http.status}，需核对请求结果。`);
   response=await http.json();
   }
   if(response.base_resp?.status_code!==1002||attempt===3)break;
   cooldownUntil=Date.now()+61000;console.log('接口限流，等待本轮额度恢复后继续。');
  }
 }catch(error){record.status='unknown';record.message=error.name==='TimeoutError'?'请求超时，计费结果未确认':`${error.message} (${error.cause?.code??error.name})`;save(ledgerPath,ledger);throw error;}
 const code=response.base_resp?.status_code;
 if(code!==0){record.status='failed';record.costEstimateCny=0;record.providerCode=code;save(ledgerPath,ledger);throw new Error(`语音接口未完成，错误码 ${code}：${response.base_resp?.status_msg??'未知错误'}`);}
 const audio=response.data?.audio;
 if(typeof audio!=='string'||audio.length<100||audio.length%2||!/^[0-9a-f]+$/i.test(audio)){
  record.status='unknown';record.message='接口成功但音频数据无效';save(ledgerPath,ledger);throw new Error(record.message);
 }
 fs.writeFileSync(dry,Buffer.from(audio,'hex'));
 record.status='success';record.finishedAt=new Date().toISOString();record.usage=response.extra_info??{};
 record.costEstimateCny=(record.usage.usage_characters??billable(entry.text))*3.5/10000+(record.usage.usage_voice_count??(activation?1:0))*9.9;
 save(ledgerPath,ledger);
}
async function worker(){
 while(!stopped&&!interrupted&&cursor<selected.length){
  const entry=selected[cursor++],key=`${entry.chapterId}/${entry.segmentId}`;
  try{
   const profile=profiles[entry.speakerId],voiceFingerprint=profile.voiceFingerprint,effect=effects[profile.sound],processFingerprint=voiceProcessFingerprint(effect.fingerprint,entry);
   const cacheId=hash(JSON.stringify(speechCachePayload(voiceFingerprint,entry)));
   const dry=path.join(work,'dry',cacheId+'.mp3');
   const filename=`${entry.chapterId}-${entry.segmentId}-${hash(cacheId+processFingerprint).slice(0,12)}.mp3`;
   const target=path.join(output,entry.speakerId,filename);fs.mkdirSync(path.dirname(target),{recursive:true});
   const existing=manifest.entries[key];
   if(existing?.src===`/voices/${entry.speakerId}/${filename}`&&existing.rawTextSha256===entry.rawTextSha256&&fs.existsSync(target)&&hash(fs.readFileSync(target))===existing.sha256){finished++;continue;}
   if(!fs.existsSync(dry))await synthesize(entry,dry,cacheId);
   const prepared=await prepareNameFlow(entry,dry);
   const temporary=path.join(work,'rendered',`${process.pid}-${filename}`);
   const priorEffect=existing?.nameFlow?hash(effect.fingerprint+existing.nameFlow.fingerprint):effect.fingerprint;
   const priorFile=existing&&path.join(root,'apps/web/public'+existing.src);
   const preserveMaster=!prepared.nameFlow?.removedMs&&!existing?.nameFlow?.removedMs&&existing?.cacheId===cacheId&&existing.src.endsWith(hash(cacheId+priorEffect).slice(0,12)+'.mp3')&&fs.existsSync(priorFile)&&hash(fs.readFileSync(priorFile))===existing.sha256;
   let metrics;
   if(preserveMaster){fs.copyFileSync(priorFile,target);metrics={durationMs:existing.durationMs};}
   else{const {stdout}=await runFile(python,[effect.file,prepared.source,temporary],{encoding:'utf8',timeout:180000});metrics=JSON.parse(stdout);fs.renameSync(temporary,target);}
   manifest.clearVariantsComplete=false;
   manifest.entries[key]={...entry,src:`/voices/${entry.speakerId}/${filename}`,durationMs:metrics.durationMs,sha256:hash(fs.readFileSync(target)),voiceFingerprint,cacheId,...(prepared.nameFlow?{nameFlow:prepared.nameFlow}:{})};
   manifest.updatedAt=new Date().toISOString();manifest.expectedSegments=entries.length;manifest.complete=entries.every(e=>{const saved=manifest.entries[`${e.chapterId}/${e.segmentId}`],p=profiles[e.speakerId];return p?.ready&&saved?.rawTextSha256===e.rawTextSha256&&saved.voiceFingerprint===p.voiceFingerprint&&saved.cacheId===hash(JSON.stringify(speechCachePayload(p.voiceFingerprint,e)))&&saved.src.endsWith(hash(saved.cacheId+voiceProcessFingerprint(effects[p.sound].fingerprint,e)).slice(0,12)+'.mp3');});
   save(manifestPath,manifest);finished++;
   if(finished===1||finished%10===0||finished===selected.length)console.log(JSON.stringify({completed:finished,selected:selected.length,totalAvailable:Object.keys(manifest.entries).length,costEstimateCny:Number(spent().toFixed(4)),role:entry.speakerId,last:entry.segmentId}));
  }catch(error){stopped=true;console.error(error.message);process.exitCode=1;}
 }
}
try{
 await Promise.all(Array.from({length:concurrency},()=>worker()));
 if(!stopped&&!interrupted)await buildVoiceClarity();
 console.log(JSON.stringify({status:stopped?'stopped':interrupted?'interrupted':'complete',completed:finished,selected:selected.length,available:Object.keys(manifest.entries).length,costEstimateCny:Number(spent().toFixed(4))}));
}finally{fs.unlinkSync(lock);}
