import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {namePronunciations} from './speech-names.mjs';
import {pronunciationRules} from './speech-pronunciation.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),run=promisify(execFile);
const hash=v=>createHash('sha256').update(v).digest('hex');
const script=path.join(root,'scripts/voice-name-flow.py');
const processorHash=hash(fs.readFileSync(script));

export function nameFlowPlan(entry){
 const names=namePronunciations(entry.text,pronunciationRules).map(({name,spoken})=>({name,spoken}));
 return names.length?{names,fingerprint:hash(JSON.stringify({processorHash,names,text:entry.speechText??entry.text}))}:null;
}
export function voiceProcessFingerprint(effectFingerprint,entry){
 const plan=nameFlowPlan(entry);return plan?hash(effectFingerprint+plan.fingerprint):effectFingerprint;
}
export async function prepareNameFlow(entry,raw){
 const plan=nameFlowPlan(entry);if(!plan)return {source:raw};
 const sourceSha256=hash(fs.readFileSync(raw)),cacheId=hash(sourceSha256+plan.fingerprint);
 const directory=path.join(root,'work/buddha-voice/name-flow'),wav=path.join(directory,cacheId+'.wav'),reportFile=path.join(directory,cacheId+'.json');
 if(fs.existsSync(reportFile)){
  const saved=JSON.parse(fs.readFileSync(reportFile));
  if(!saved.removedMs||fs.existsSync(wav)&&hash(fs.readFileSync(wav))===saved.outputSha256)return {source:saved.removedMs?wav:raw,nameFlow:saved};
 }
 fs.mkdirSync(directory,{recursive:true});
 const config=path.join(directory,cacheId+'.input.json');
 fs.writeFileSync(config,JSON.stringify({source:raw,output:wav,text:entry.speechText??entry.text,names:plan.names}));
 const {stdout}=await run(path.join(root,'work/buddha-voice/.venv/bin/python'),[script,config],{timeout:180000,maxBuffer:1024*1024});
 const metrics=JSON.parse(stdout),saved={...metrics,cacheId,sourceSha256,processorHash,fingerprint:plan.fingerprint,...(metrics.removedMs?{outputSha256:hash(fs.readFileSync(wav))}:{})};
 fs.writeFileSync(reportFile,JSON.stringify(saved,null,2)+'\n');
 return {source:metrics.removedMs?wav:raw,nameFlow:saved};
}

export function claritySource(entry){
 const raw=path.join(root,'work/buddha-voice/dry',entry.cacheId+'.mp3');
 const flow=entry.nameFlow;if(!flow?.removedMs)return raw;
 if(flow.fingerprint!==nameFlowPlan(entry)?.fingerprint||hash(fs.readFileSync(raw))!==flow.sourceSha256)throw Error('名号连读缓存已过期：'+entry.segmentId);
 const wav=path.join(root,'work/buddha-voice/name-flow',flow.cacheId+'.wav');
 if(!fs.existsSync(wav)||hash(fs.readFileSync(wav))!==flow.outputSha256)throw Error('名号连读缓存缺失或校验失败：'+entry.segmentId);
 return wav;
}
