import {promises as fs} from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {presenceStore} from './presence-store.mjs';
import {validId,withLibraryLock,publishedMixes,mixFile,localChoirAccess,sendJSON} from './choir-library.mjs';

export const CONSENT_VERSION='choir-2026-12-v1';
export const MAX_BYTES=6*1024*1024;
export const PIECES=new Set(['body','speech','mind','purification','land','opening','dedication']);
const digest=s=>createHash('sha256').update(s).digest('hex');
export function inspectWave(b){
  if(b.length<44||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE')throw new Error('请提交可播放的录音。');
  let format,pcm;let offset=12;
  while(offset+8<=b.length){
    const name=b.toString('ascii',offset,offset+4),size=b.readUInt32LE(offset+4),start=offset+8;
    if(size>b.length-start)throw new Error('录音文件不完整。');
    if(name==='fmt '&&size>=16)format={code:b.readUInt16LE(start),channels:b.readUInt16LE(start+2),rate:b.readUInt32LE(start+4),align:b.readUInt16LE(start+12),bits:b.readUInt16LE(start+14)};
    if(name==='data')pcm=b.subarray(start,start+size);
    offset=start+size+(size%2);
  }
  if(!format||!pcm||format.code!==1||format.channels!==1||format.rate!==16000||format.bits!==16||format.align!==2||pcm.length%2)throw new Error('录音格式暂不支持，请在页面内重新选择文件。');
  const duration=pcm.length/32000;
  if(duration<.5||duration>180)throw new Error('录音需在半秒至三分钟之间。');
  let sum=0;for(let i=0;i<pcm.length;i+=2){const v=pcm.readInt16LE(i)/32768;sum+=v*v;}
  if(Math.sqrt(sum/(pcm.length/2))<.0003)throw new Error('录音中未检测到声音，请试听后重录。');
  return {durationMs:Math.round(duration*1000),bytes:b.length,sha256:digest(b)};
}
export function choirStore(directory){
  const submissions=new Map();
  const file=(id,ext)=>path.join(directory,id+'.'+ext);
  const save=async(id,meta)=>{await fs.writeFile(file(id,'json.tmp'),JSON.stringify(meta,null,2)+'\n',{mode:0o600});await fs.rename(file(id,'json.tmp'),file(id,'json'));};
  async function authorized(id,token){
    if(!validId(id)||typeof token!=='string'||token.length!==64)throw new Error('未找到这份录音的管理凭证。');
    const meta=JSON.parse(await fs.readFile(file(id,'json'),'utf8'));
    if(!timingSafeEqual(Buffer.from(meta.tokenHash,'hex'),Buffer.from(digest(token),'hex')))throw new Error('未找到这份录音的管理凭证。');
    return meta;
  }
  const published=()=>publishedMixes(directory,CONSENT_VERSION);
  return {
    async submit(audio,{piece,consentVersion,id=randomUUID(),token=randomBytes(32).toString('hex'),role='participant'}){
      if(!PIECES.has(piece)||consentVersion!==CONSENT_VERSION)throw new Error('请先选择诵念内容并同意合声用途。');
      if(!validId(id)||!/^[a-f0-9]{64}$/.test(token))throw new Error('录音凭证无效，请重新录制。');
      if(audio.length>MAX_BYTES)throw new Error('录音过大，请控制在三分钟以内。');
      const info=inspectWave(audio);
      // A receipt exists on the client before upload. Retrying a lost response must
      // neither create another recording nor make the original impossible to revoke.
      while(submissions.has(id))await submissions.get(id);
      let unlock;submissions.set(id,new Promise(r=>unlock=r));
      try{
      await fs.mkdir(directory,{recursive:true,mode:0o700});
      let prior;
      try{prior=await authorized(id,token);}catch(error){if(error.code!=='ENOENT')throw error;}
      if(prior){
        if(prior.status==='withdrawn')throw new Error('这份录音已撤回，请重新选择录音。');
        if(prior.piece!==piece||prior.sha256!==info.sha256)throw new Error('录音与已有凭证不一致。');
        return {id,token,piece,status:prior.status,durationMs:prior.durationMs,createdAt:prior.createdAt};
      }
      const meta={id,piece,status:'pending',role:role==='author'?'author':'participant',consentVersion,consentedAt:new Date().toISOString(),createdAt:new Date().toISOString(),tokenHash:digest(token),...info};
      await fs.writeFile(file(id,'wav'),audio,{flag:'wx',mode:0o600});
      try{await save(id,meta);}catch(error){await fs.unlink(file(id,'wav')).catch(()=>{});throw error;}
      return {id,token,piece,status:'pending',durationMs:info.durationMs,createdAt:meta.createdAt};
      }finally{submissions.delete(id);unlock();}
    },
    async status(id,token){const m=await authorized(id,token),included=(await published()).some(mix=>mix.sources.includes(id));return {id:m.id,piece:m.piece,status:included?'included':m.status,createdAt:m.createdAt,durationMs:m.durationMs};},
    async withdraw(id,token){
      return withLibraryLock(directory,async()=>{
        const m=await authorized(id,token);
        // Mark revoked first: all raw, draft and published endpoints recheck sources.
        m.status='withdrawn';m.withdrawnAt=new Date().toISOString();await save(id,m);
        await fs.unlink(file(id,'wav')).catch(error=>{if(error.code!=='ENOENT')throw error;});
        return {id,status:'withdrawn'};
      });
    },
    async mixes(){
      return (await published()).map(item=>({piece:item.piece,src:'/api/choir/mixes/'+item.piece,people:item.people,authorIncluded:item.authorIncluded,renderMode:item.renderMode??'human-layer',durationMs:item.durationMs}));
    },
    async mix(piece){const entry=(await published()).find(m=>m.piece===piece);if(!entry)throw new Error('未找到合声。');return fs.readFile(path.join(directory,'mixes',mixFile(entry)));},
  };
}
export function choirMiddleware(directory){
  const store=choirStore(directory),presence=presenceStore(),active=new Set();
  return async(req,res,next)=>{
    const pathname=new URL(req.url??'/', 'http://localhost').pathname;
    if(!pathname.startsWith('/api/choir/'))return next();
    const json=(code,value)=>sendJSON(res,code,value);
    const denied=localChoirAccess(req);if(denied)return json(403,{message:denied});
    try{
      if(pathname==='/api/choir/presence'&&req.method==='GET')return json(200,presence.view());
      if(['/api/choir/presence','/api/choir/presence/leave'].includes(pathname)&&req.method==='POST'){
        if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{message:'同听请求格式无效。'});
        const parts=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>2048)return json(413,{message:'同听请求过大。'});parts.push(chunk);}
        const data=JSON.parse(Buffer.concat(parts).toString('utf8'));return json(200,pathname.endsWith('/leave')?presence.leave(data):presence.join(data));
      }
      if(req.method==='GET'&&pathname==='/api/choir/status')return json(200,{available:true,localOnly:true,consentVersion:CONSENT_VERSION,maxSeconds:180,mixes:await store.mixes()});
      if(req.method==='GET'&&pathname.startsWith('/api/choir/mixes/')){const b=await store.mix(pathname.split('/').pop());res.setHeader('Content-Type','audio/wav');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Length',b.length);return res.end(b);}
      if(req.method==='POST'&&pathname==='/api/choir/contributions'){
        if(active.size>=2)return json(429,{message:'音源库正在保存录音，请稍后重试。'});
        if(req.headers['content-type']!=='audio/wav')return json(415,{message:'请在页面内选择或录制音频。'});
        if(Number(req.headers['content-length'])>MAX_BYTES)return json(413,{message:'录音超过大小限制。'});
        if(req.headers['x-choir-consent']!==CONSENT_VERSION)return json(400,{message:'请先同意合声用途。'});
        active.add(req);let size=0;const parts=[];
        try{for await(const chunk of req){size+=chunk.length;if(size>MAX_BYTES)return json(413,{message:'录音超过大小限制。'});parts.push(chunk);}
          const result=await store.submit(Buffer.concat(parts),{piece:req.headers['x-choir-piece'],consentVersion:req.headers['x-choir-consent'],id:req.headers['x-choir-id'],token:req.headers['x-choir-token']});return json(201,result);
        }finally{active.delete(req);}
      }
      const id=pathname.match(/^\/api\/choir\/contributions\/([a-f0-9-]{36})$/)?.[1];
      const token=req.headers.authorization?.replace(/^Bearer /,'');
      if(id&&req.method==='GET')return json(200,await store.status(id,token));
      if(id&&req.method==='DELETE')return json(200,await store.withdraw(id,token));
      return json(404,{message:'未找到此音源。'});
    }catch(error){return json(error.code==='ENOENT'?404:400,{message:error.code==='ENOENT'?'未找到这份录音。':(/[\u4e00-\u9fff]/.test(error.message??'')?error.message:'请求暂未完成，请稍后重试。')});}
  };
}
