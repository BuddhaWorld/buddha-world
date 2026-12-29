import {promises as fs,existsSync} from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {choirStore,CONSENT_VERSION,PIECES,inspectWave} from './choir-store.mjs';
import {randomUUID} from 'node:crypto';
import {validId,readMembers,readIndex,withLibraryLock} from './choir-library.mjs';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const defaultFfmpeg=path.join(root,'work/media-tools/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1');
const encoder=()=>process.env.FFMPEG_PATH??(existsSync(defaultFfmpeg)?defaultFfmpeg:"ffmpeg");
async function run(args){
  return new Promise((resolve,reject)=>{
    const child=spawn(encoder(),['-hide_banner','-loglevel','error','-nostdin',...args],{stdio:['ignore','ignore','pipe']});
    const timer=setTimeout(()=>child.kill('SIGKILL'),120000);
    child.stderr.resume();
    child.once('error',()=>{clearTimeout(timer);reject(new Error('本机音频工具未就绪，请检查音频工具配置。'));});
    child.once('close',code=>{clearTimeout(timer);code===0?resolve():reject(new Error('音频整理未完成，请检查录音后重试。'));});
  });
}
const wavArgs=['-ac','1','-ar','16000','-c:a','pcm_s16le'];
function wavePCM(b){let p=12;while(p+8<=b.length){const size=b.readUInt32LE(p+4);if(b.toString('ascii',p,p+4)==='data')return b.subarray(p+8,p+8+size);p+=8+size+(size%2);}throw Error('未找到音频数据');}
function wave(pcm){const b=Buffer.alloc(44+pcm.length);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(pcm.length,40);pcm.copy(b,44);return b;}
function trimmed(buffer){const pcm=wavePCM(buffer),samples=pcm.length/2,threshold=130;let start=0,end=samples;
  // Keep a short lead and tail; alignment remains phrase-level and must be auditioned.
  while(start<end&&Math.abs(pcm.readInt16LE(start*2))<threshold)start++;
  while(end>start&&Math.abs(pcm.readInt16LE((end-1)*2))<threshold)end--;
  start=Math.max(0,start-1600);end=Math.min(samples,end+2400);return wave(pcm.subarray(start*2,end*2));}
function tempo(rate){const parts=[];while(rate>2){parts.push('atempo=2');rate/=2;}while(rate<.5){parts.push('atempo=0.5');rate*=2;}parts.push('atempo='+rate.toFixed(6));return parts.join(',');}
export async function prepareMix(directory,piece,ids,{durationMs,includeGuide=false}={}){
  if(!PIECES.has(piece))throw Error('请选择诵念段落。');
  const members=await readMembers(directory,piece,ids,CONSENT_VERSION);
  if(includeGuide&&(piece!=='opening'||!members.some(m=>m.role==='author')))throw Error('作者领诵需要至少一份已确认的作者开经偈录音。');
  if(!durationMs){const manifest=JSON.parse(await fs.readFile(path.join(root,'apps/web/public/voices/ceremony/manifest.json'),'utf8'));durationMs=manifest.entries[piece].durationMs;}
  const seconds=durationMs/1000;if(!Number.isFinite(seconds)||seconds<.5||seconds>180)throw Error('合声时长无效。');
  const dir=path.join(directory,'drafts');await fs.mkdir(dir,{recursive:true,mode:0o700});const scratch=await fs.mkdtemp(path.join(dir,'.prepare-'));
  try{
    const files=[];
    for(const member of members){const source=trimmed(await fs.readFile(path.join(directory,member.id+'.wav'))),info=inspectWave(source),rate=info.durationMs/durationMs;
      if(rate<.4||rate>2.5)throw Error('录音节奏与领诵差异较大，请重录或人工剪辑后提交。录音编号：'+member.id.slice(0,8));
      const input=path.join(scratch,member.id+'.wav'),output=path.join(scratch,member.id+'-aligned.wav');await fs.writeFile(input,source,{mode:0o600});
      await run(['-i',input,'-af',tempo(rate)+',loudnorm=I=-23:TP=-3:LRA=7,apad','-t',String(seconds),...wavArgs,'-y',output]);files.push(output);
    }
    if(includeGuide){
      const input=path.join(root,'apps/web/public/voices/ceremony/opening-companion.mp3'),output=path.join(scratch,'companion.wav');
      const decoded=path.join(scratch,'companion-raw.wav');await run(['-i',input,...wavArgs,'-y',decoded]);
      const source=trimmed(await fs.readFile(decoded)),info=inspectWave(source);await fs.writeFile(decoded,source,{mode:0o600});
      await run(['-i',decoded,'-af',tempo(info.durationMs/durationMs)+',loudnorm=I=-23:TP=-3:LRA=7,apad','-t',String(seconds),...wavArgs,'-y',output]);files.push(output);
    }
    const weights=includeGuide?`:weights='${members.map(()=>1/members.length).join(' ')} 0.28'`:'';
    const output=path.join(scratch,'mixed.wav');await run([...files.flatMap(f=>['-i',f]),'-filter_complex',`amix=inputs=${files.length}:duration=longest:normalize=1${weights},alimiter=limit=0.85:level=0${includeGuide?',loudnorm=I=-19:TP=-1.5:LRA=7':''}`,'-t',String(seconds),...wavArgs,'-y',output]);
    const latest=await readMembers(directory,piece,ids,CONSENT_VERSION),info=inspectWave(await fs.readFile(output)),id=randomUUID();
    const draft={id,piece,renderMode:includeGuide?'author-duet':'human-layer',sources:ids,people:ids.length,authorIncluded:latest.some(m=>m.role==='author'),durationMs:info.durationMs,sha256:info.sha256,createdAt:new Date().toISOString()};
    await fs.chmod(output,0o600);await fs.rename(output,path.join(dir,id+'.wav'));
    const metadata=path.join(scratch,'draft.json');await fs.writeFile(metadata,JSON.stringify(draft,null,2)+'\n',{mode:0o600});await fs.rename(metadata,path.join(dir,id+'.json'));
    return draft;
  }finally{await fs.rm(scratch,{recursive:true,force:true});}
}
export async function readDraft(directory,id){
  if(!validId(id))throw Error('试听稿编号无效。');
  const draft=JSON.parse(await fs.readFile(path.join(directory,'drafts',id+'.json'),'utf8'));
  if(draft.id!==id||!PIECES.has(draft.piece))throw Error('试听稿信息无效。');
  const members=await readMembers(directory,draft.piece,draft.sources,CONSENT_VERSION);
  const audio=await fs.readFile(path.join(directory,'drafts',id+'.wav'));
  if(inspectWave(audio).sha256!==draft.sha256)throw Error('试听稿文件已变化，请重新生成。');
  return {draft:{...draft,people:members.length,authorIncluded:members.some(m=>m.role==='author')},audio};
}
export async function publishDraft(directory,id){
  return withLibraryLock(directory,async()=>{
    const {draft,audio}=await readDraft(directory,id),dir=path.join(directory,'mixes');
    await fs.mkdir(dir,{recursive:true,mode:0o700});
    const index=await readIndex(directory),file=draft.piece+'-'+id+'.wav';
    const entry={piece:draft.piece,renderMode:draft.renderMode??'human-layer',sources:draft.sources,people:draft.people,authorIncluded:draft.authorIncluded,durationMs:draft.durationMs,createdAt:new Date().toISOString(),draftId:id,file};
    // The index is switched only after the new immutable audio is complete.
    const temporary=path.join(dir,'.publish-'+randomUUID());
    await fs.writeFile(temporary,audio,{mode:0o600});await fs.rename(temporary,path.join(dir,file));
    const next={version:1,entries:[...index.entries.filter(e=>e.piece!==entry.piece),entry]};
    try{await fs.writeFile(temporary,JSON.stringify(next,null,2)+'\n',{mode:0o600});await fs.rename(temporary,path.join(dir,'index.json'));}
    finally{await fs.rm(temporary,{force:true});}
    return entry;
  });
}
export async function unpublishMix(directory,piece){
  if(!PIECES.has(piece))throw Error('请选择诵念段落。');
  return withLibraryLock(directory,async()=>{
    const dir=path.join(directory,'mixes'),index=await readIndex(directory);
    if(!index.entries.some(e=>e.piece===piece))return;
    const temporary=path.join(dir,'.index-'+randomUUID());
    try{await fs.writeFile(temporary,JSON.stringify({...index,entries:index.entries.filter(e=>e.piece!==piece)},null,2)+'\n',{mode:0o600});await fs.rename(temporary,path.join(dir,'index.json'));}
    finally{await fs.rm(temporary,{force:true});}
  });
}
export async function curateMix(directory,piece,ids,options={}){
  const draft=await prepareMix(directory,piece,ids,options);return publishDraft(directory,draft.id);
}
async function main(){
  const [command,piece,...args]=process.argv.slice(2),directory=path.resolve(process.env.CHOIR_STORE_DIR??path.join(root,'.local-data/choir'));
  if(command==='list'){
    const files=await fs.readdir(directory).catch(()=>[]);const rows=[];
    for(const name of files.filter(n=>/^[a-f0-9-]{36}\.json$/.test(n))){const m=JSON.parse(await fs.readFile(path.join(directory,name),'utf8'));rows.push({id:m.id,piece:m.piece,role:m.role,status:m.status,seconds:m.durationMs/1000});}console.log(JSON.stringify(rows,null,2));return;
  }
  if(command==='import-author'){
    if(!PIECES.has(piece)||!args[0]||!args.includes('--consent'))throw Error('用法：import-author 段落编号 录音文件 --consent（作者本人同意剪辑混音并供参会者播放）');
    await fs.mkdir(directory,{recursive:true,mode:0o700});const temporary=await fs.mkdtemp(path.join(directory,'.author-'));
    try{const target=path.join(temporary,'author.wav');await run(['-i',path.resolve(args[0]),'-t','181',...wavArgs,'-y',target]);const result=await choirStore(directory).submit(await fs.readFile(target),{piece,consentVersion:CONSENT_VERSION,role:'author'});await fs.writeFile(path.join(directory,result.id+'.receipt.json'),JSON.stringify(result,null,2)+'\n',{mode:0o600});console.log('作者录音已存入待整理音源库，编号：'+result.id+'。管理凭证单独保存在私有目录中。');}finally{await fs.rm(temporary,{recursive:true,force:true});}return;
  }
  if(command==='mix'){console.log(JSON.stringify(await curateMix(directory,piece,args),null,2));return;}
  throw Error('用法：node scripts/choir-curate.mjs list | import-author 段落编号 文件 --consent | mix 段落编号 录音编号…');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
