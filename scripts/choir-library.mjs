import {promises as fs} from 'node:fs';
import path from 'node:path';

export const validId=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
const locks=new Map();
export async function withLibraryLock(directory,action){
  const key=path.resolve(directory),previous=locks.get(key)??Promise.resolve();
  let release;const current=new Promise(r=>release=r);locks.set(key,current);
  await previous;
  try{return await action();}finally{release();if(locks.get(key)===current)locks.delete(key);}
}
export async function readIndex(directory){
  try{return JSON.parse(await fs.readFile(path.join(directory,'mixes/index.json'),'utf8'));}
  catch(error){if(error.code==='ENOENT')return {version:1,entries:[]};throw new Error('合声目录暂时无法读取，请保留文件并检查。');}
}
export function mixFile(entry){
  // Older collections used a fixed name; new publications use immutable files.
  const name=entry.file??entry.piece+'.wav';
  if(!/^(body|speech|mind|purification|land|opening|dedication)(-[a-f0-9-]{36})?\.wav$/.test(name))throw Error('合声文件无效。');
  return name;
}
export async function readMembers(directory,piece,ids,consentVersion){
  if(!Array.isArray(ids)||!ids.length||ids.length>32||new Set(ids).size!==ids.length)throw Error('请选择一至三十二份不同的同段录音。');
  return Promise.all(ids.map(async id=>{
    if(!validId(id))throw Error('录音编号无效。');
    let m;try{m=JSON.parse(await fs.readFile(path.join(directory,id+'.json'),'utf8'));await fs.access(path.join(directory,id+'.wav'));}
    catch{throw Error('所选录音已撤回或文件缺失，请刷新后重新选择。');}
    if(m.id!==id||m.status==='withdrawn'||m.piece!==piece||m.consentVersion!==consentVersion)throw Error('所选录音已撤回、未授权或不属于本段。');
    return m;
  }));
}
export async function publishedMixes(directory,consentVersion){
  const index=await readIndex(directory),result=[];
  for(const item of index.entries??[]){
    try{
      const members=await readMembers(directory,item.piece,item.sources,consentVersion);
      await fs.access(path.join(directory,'mixes',mixFile(item)));
      result.push({...item,people:members.length,authorIncluded:members.some(m=>m.role==='author')});
    }catch{}
  }
  return result;
}
export function localChoirAccess(req,admin=false){
  const peer=req.socket.remoteAddress??'',host=req.headers.host,origin=req.headers.origin,site=req.headers['sec-fetch-site'];
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(peer))return '音源库仅供本机法会使用。';
  if(!host||!/^((127\.0\.0\.1|localhost)(:\d+)?|\[::1\](:\d+)?)$/.test(host))return '音源库地址不匹配。';
  if((origin&&origin!==`http://${host}`&&origin!==`https://${host}`)||site==='cross-site'||(admin&&site==='same-site'))return '请从本机法会页面操作。';
  if(admin&&req.method!=='GET'&&req.headers['x-choir-admin']!=='1')return '请从音源管理页面操作。';
}
export function sendJSON(res,code,value){
  res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(value));
}
export function sendWave(res,buffer,filename){
  res.setHeader('Content-Type','audio/wav');res.setHeader('Content-Length',buffer.length);res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  if(filename)res.setHeader('Content-Disposition',`attachment; filename="${filename}"`);
  res.end(buffer);
}
