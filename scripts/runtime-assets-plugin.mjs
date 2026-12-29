import {cpSync,existsSync,readFileSync,statSync} from 'node:fs';
import path from 'node:path';
import {voiceAssetMiddleware} from './voice-assets-preview.mjs';

/** Existing local tabs may still request the source URLs from an older build. */
export function runtimeAssetCompatibilityPlugin(){
 return {name:'runtime-asset-compatibility',configurePreviewServer(server){
  if(server.config.mode==='studies')return;
  server.middlewares.use(voiceAssetMiddleware(server.config.publicDir));
  const manifestFile=path.resolve(server.config.root,'../../content/art-reference/runtime-textures.json');
  const destination=path.resolve(server.config.root,server.config.build.outDir);
  const base=server.config.base.startsWith('/')?server.config.base:'/';
  let modified=-1,entries={};
  server.middlewares.use((request,response,next)=>{
   if(request.method!=='GET'&&request.method!=='HEAD')return next();
   let pathname;try{pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);}catch{return next();}
   if(!pathname.startsWith(base))return next();
   const file=pathname.slice(base.length);
   if(!/^(cast|hells|stories)\//.test(file))return next();
   const stamp=statSync(manifestFile).mtimeMs;
   if(stamp!==modified){entries=JSON.parse(readFileSync(manifestFile,'utf8'));modified=stamp;}
   const target=entries[file]?.high.file;
   if(!target||target===file||existsSync(path.join(destination,file)))return next();
   // Temporary redirect: the original asset URL may be restored by a later build.
   response.statusCode=302;response.setHeader('Location',base+target);response.setHeader('Cache-Control','no-store');response.end();
  });
 }};
}

/** Keep editable originals locally; copy only their delivery variants to the app. */
export function runtimeAssetsPlugin(){
 let config;
 return {name:'runtime-public-assets',apply:'build',configResolved(value){config=value;},closeBundle(){
  const source=config.publicDir,destination=path.resolve(config.root,config.build.outDir);
  if(config.mode==='studies'){cpSync(source,destination,{recursive:true});return;}
  const entries=JSON.parse(readFileSync(path.resolve(config.root,'../../content/art-reference/runtime-textures.json'),'utf8'));
  const delivered=new Set(Object.values(entries).flatMap(entry=>[entry.high.file,entry.compact.file]));
  for(const file of delivered)if(!existsSync(path.join(source,file)))throw new Error('缺少交付纹理，请先运行 npm run textures:build：'+file);
  cpSync(source,destination,{recursive:true,filter(file){
   if(statSync(file).isDirectory())return true;
   const relative=path.relative(source,file).split(path.sep).join('/');
   if(relative.startsWith('runtime-textures/'))return delivered.has(relative);
   if(/^(cast|hells|stories)\//.test(relative)&&entries[relative])return delivered.has(relative);
   return true;
  }});
 }};
}
