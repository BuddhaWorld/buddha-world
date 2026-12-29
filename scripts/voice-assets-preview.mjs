import {openSync,fstatSync,closeSync,createReadStream} from 'node:fs';
import path from 'node:path';

/** Local audio remains available while Vite replaces dist during a rebuild. */
export function voiceAssetMiddleware(publicDir){
 return (request,response,next)=>{
  if(!['GET','HEAD'].includes(request.method))return next();
  let pathname;try{pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);}catch{return next();}
  if(!/^\/voices\/(?:manifest\.json|[a-z0-9_-]+\/(?:[A-Za-z0-9_-]+\.mp3|manifest\.json|accompaniment\.json))$/.test(pathname))return next();
  const file=path.resolve(publicDir,pathname.slice(1));let fd,size;
  try{fd=openSync(file,'r');const stat=fstatSync(fd);if(!stat.isFile())throw Error('not a file');size=stat.size;}catch{if(fd!==undefined)closeSync(fd);return next();}
  let start=0,end=size-1,status=200;
  response.setHeader('Content-Type',pathname.endsWith('.mp3')?'audio/mpeg':'application/json; charset=utf-8');
  response.setHeader('Accept-Ranges','bytes');response.setHeader('Cache-Control','no-store');
  if(request.headers.range){
   const match=/^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
   if(match&&(match[1]||match[2])){
    if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(Number(match[2]),size-1);}
    else{const suffix=Number(match[2]);start=suffix>0?Math.max(0,size-suffix):size;}
    status=206;
   }else start=size;
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start){closeSync(fd);response.statusCode=416;response.setHeader('Content-Range',`bytes */${size}`);response.end();return;}
  }
  response.statusCode=status;response.setHeader('Content-Length',String(Math.max(0,end-start+1)));
  if(status===206)response.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
  if(request.method==='HEAD'||!size){closeSync(fd);response.end();return;}
  const stream=createReadStream(file,{fd,autoClose:true,start,end});
  stream.on('error',()=>{if(!response.headersSent){response.statusCode=503;response.end();}else response.destroy();});
  response.on('close',()=>stream.destroy());stream.pipe(response);
 };
}
