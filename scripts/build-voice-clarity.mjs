import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {voiceRoles} from './voice-roles.mjs';
import {claritySource} from './voice-name-flow.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),run=promisify(execFile),hash=value=>createHash('sha256').update(value).digest('hex');
const digest=file=>hash(fs.readFileSync(file));

/** Reuses private dry caches, never calls a synthesis API; publishes the index last. */
export async function buildVoiceClarity(){
 const manifestFile=path.join(root,'apps/web/public/voices/manifest.json'),manifest=JSON.parse(fs.readFileSync(manifestFile));
 const script=path.join(root,'scripts/voice-clarity.py'),processHash=digest(script),python=path.join(root,'work/buddha-voice/.venv/bin/python');
 const entries=Object.values(manifest.entries);let cursor=0,rendered=0,reused=0;
 const workers=Array.from({length:3},async()=>{
  while(cursor<entries.length){
   const entry=entries[cursor++];
   if(voiceRoles[entry.speakerId]?.sound==='clear'){
    entry.clean={src:entry.src,sha256:entry.sha256,durationMs:entry.durationMs,processVersion:'original-clear'};reused++;continue;
   }
   const raw=claritySource(entry),sourceSha256=digest(raw);
   const fingerprint=hash(sourceSha256+processHash).slice(0,12),src=`/voices/${entry.speakerId}/${entry.chapterId}-${entry.segmentId}-clear-${fingerprint}.mp3`,target=path.join(root,'apps/web/public'+src);
   if(entry.clean?.src===src&&fs.existsSync(target)&&digest(target)===entry.clean.sha256){reused++;continue;}
   const temporary=target+'.tmp';
   try{
    const {stdout}=await run(python,[script,raw,temporary],{timeout:180000});const metrics=JSON.parse(stdout);fs.renameSync(temporary,target);
    entry.clean={src,sha256:digest(target),sourceSha256,processHash,...metrics};rendered++;
    if(rendered%100===0)console.log(`已整理 ${rendered} 段清晰人声`);
   }finally{fs.rmSync(temporary,{force:true});}
  }
 });
 await Promise.all(workers);
 manifest.clearVariantsComplete=entries.every(e=>e.clean);manifest.updatedAt=new Date().toISOString();
 fs.writeFileSync(manifestFile+'.tmp',JSON.stringify(manifest,null,2)+'\n');fs.renameSync(manifestFile+'.tmp',manifestFile);
 return {segments:entries.length,rendered,reused,complete:manifest.clearVariantsComplete};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await buildVoiceClarity()));
