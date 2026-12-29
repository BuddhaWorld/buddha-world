import {promises as fs} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {CONSENT_VERSION,PIECES} from './choir-store.mjs';
import {prepareMix,readDraft,publishDraft,unpublishMix} from './choir-curate.mjs';
import {validId,readMembers,publishedMixes,withLibraryLock,localChoirAccess,sendJSON,sendWave} from './choir-library.mjs';

const safeError=error=>/[\u4e00-\u9fff]/.test(error.message??'')?error.message:'暂时未能完成，请刷新后重试。';
const safeDraft=d=>({id:d.id,renderMode:d.renderMode??'human-layer',piece:d.piece,sources:d.sources,people:d.people,authorIncluded:d.authorIncluded,durationMs:d.durationMs,createdAt:d.createdAt});
export function choirAdmin(directory){
  let job=null;
  return {
    async library(){
      const mixes=await publishedMixes(directory,CONSENT_VERSION),records=[],drafts=[];let unreadable=0;
      const names=await fs.readdir(directory).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
      for(const name of names.filter(n=>validId(n.replace(/\.json$/,''))&&n.endsWith('.json'))){
        try{
          const m=JSON.parse(await fs.readFile(path.join(directory,name),'utf8'));
          if(!validId(m.id)||!PIECES.has(m.piece))throw Error();
          const audioAvailable=m.status!=='withdrawn'&&await fs.access(path.join(directory,m.id+'.wav')).then(()=>true,()=>false);
          const included=mixes.some(mix=>mix.sources.includes(m.id));
          records.push({id:m.id,piece:m.piece,role:m.role==='author'?'author':'participant',status:m.status==='withdrawn'?'withdrawn':!audioAvailable?'missing':included?'included':'pending',createdAt:m.createdAt,durationMs:m.durationMs,audioAvailable,consented:m.consentVersion===CONSENT_VERSION});
        }catch{unreadable++;}
      }
      const files=await fs.readdir(path.join(directory,'drafts')).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
      for(const file of files.filter(n=>n.endsWith('.json')&&validId(n.slice(0,-5)))){
        try{
          const metadata=JSON.parse(await fs.readFile(path.join(directory,'drafts',file),'utf8'));
          if(metadata.id!==file.slice(0,-5)||!PIECES.has(metadata.piece))throw Error();
          try{const {draft}=await readDraft(directory,metadata.id);drafts.push({...safeDraft(draft),available:true,published:mixes.some(m=>m.draftId===draft.id)});}
          catch(error){drafts.push({...safeDraft(metadata),available:false,published:false,reason:safeError(error)});}
        }catch{unreadable++;}
      }
      records.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));drafts.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      return {localOnly:true,directory:path.resolve(directory),records,drafts,mixes:mixes.map(({piece,sources,people,authorIncluded,durationMs,createdAt,draftId,renderMode})=>({piece,sources,people,authorIncluded,durationMs,createdAt,draftId,renderMode})),job,unreadable};
    },
    async recording(id){
      if(!validId(id))throw Error('录音编号无效。');
      const m=JSON.parse(await fs.readFile(path.join(directory,id+'.json'),'utf8'));
      await readMembers(directory,m.piece,[id],CONSENT_VERSION);
      return fs.readFile(path.join(directory,id+'.wav'));
    },
    async setRole(id,role,confirmedOwn){
      if(!validId(id)||!['author','participant'].includes(role)||(role==='author'&&confirmedOwn!==true))throw Error('标记前请确认这是你本人的声音。');
      return withLibraryLock(directory,async()=>{
        const target=path.join(directory,id+'.json'),m=JSON.parse(await fs.readFile(target,'utf8'));
        await readMembers(directory,m.piece,[id],CONSENT_VERSION);
        m.role=role;const tmp=target+'.role-'+randomUUID();
        try{await fs.writeFile(tmp,JSON.stringify(m,null,2)+'\n',{mode:0o600});await fs.rename(tmp,target);}finally{await fs.rm(tmp,{force:true});}
        return {id,role};
      });
    },
    async prepare(piece,ids,includeGuide=false){
      if(job?.status==='processing'){const e=Error('正在生成另一份试听稿，请稍候。');e.status=409;throw e;}
      if(!PIECES.has(piece))throw Error('请选择诵念段落。');
      await readMembers(directory,piece,ids,CONSENT_VERSION);
      // Recheck after asynchronous validation so concurrent requests cannot both start.
      if(job?.status==='processing'){const e=Error('正在生成另一份试听稿，请稍候。');e.status=409;throw e;}
      const task={id:randomUUID(),piece,status:'processing',startedAt:new Date().toISOString()};job=task;
      prepareMix(directory,piece,[...ids],{includeGuide}).then(draft=>{Object.assign(task,{status:'ready',draftId:draft.id});},error=>{Object.assign(task,{status:'failed',message:safeError(error)});});
      return {...task};
    },
    async draft(id){return (await readDraft(directory,id)).audio;},
    publish:id=>publishDraft(directory,id),
    unpublish:piece=>unpublishMix(directory,piece),
  };
}
export function choirAdminMiddleware(directory){
  const admin=choirAdmin(directory);
  return async(req,res,next)=>{
    const url=new URL(req.url??'/','http://localhost'),base='/api/choir/admin';
    if(!url.pathname.startsWith(base+'/'))return next();
    const json=(status,value)=>sendJSON(res,status,value),denied=localChoirAccess(req,true);
    if(denied)return json(403,{message:denied});
    try{
      if(req.method==='GET'&&url.pathname===base+'/library')return json(200,await admin.library());
      const recording=url.pathname.match(/^\/api\/choir\/admin\/recordings\/([a-f0-9-]{36})\/audio$/)?.[1];
      if(req.method==='GET'&&recording)return sendWave(res,await admin.recording(recording),url.searchParams.has('download')?'recording-'+recording+'.wav':undefined);
      const draft=url.pathname.match(/^\/api\/choir\/admin\/drafts\/([a-f0-9-]{36})\/audio$/)?.[1];
      if(req.method==='GET'&&draft)return sendWave(res,await admin.draft(draft),url.searchParams.has('download')?'chorus-'+draft+'.wav':undefined);
      if(req.method==='POST'){
        if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{message:'操作格式无效，请刷新后重试。'});
        const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>8192)return json(413,{message:'选择内容过多。'});chunks.push(chunk);}
        const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if(url.pathname===base+'/drafts')return json(202,await admin.prepare(data.piece,data.ids,data.includeGuide===true));
        const publish=url.pathname.match(/^\/api\/choir\/admin\/drafts\/([a-f0-9-]{36})\/publish$/)?.[1];
        if(publish){if(data.auditioned!==true)return json(400,{message:'请先试听并确认发布。'});return json(200,await admin.publish(publish));}
        const role=url.pathname.match(/^\/api\/choir\/admin\/recordings\/([a-f0-9-]{36})\/role$/)?.[1];
        if(role)return json(200,await admin.setRole(role,data.role,data.confirmedOwn));
        if(url.pathname===base+'/unpublish'){await admin.unpublish(data.piece);return json(200,{ok:true});}
      }
      return json(404,{message:'未找到这项管理操作。'});
    }catch(error){return json(error.status??(error.code==='ENOENT'?404:400),{message:error.code==='ENOENT'?'文件已不存在，请刷新音源库。':safeError(error)});}
  };
}
