import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const registryFile='packages/shared-assets/registry.json',registry=read(registryFile);
const changed=['packages/dialogue-runtime/index.ts','packages/dialogue-runtime/scene-presentation.ts','packages/scene-runtime/emanations.ts','packages/scene-runtime/world.ts','packages/scene-runtime/hell-environments.ts','apps/web/src/main.ts','apps/web/src/karma-illustrations.ts','apps/web/src/karma-illustrations.css','packages/world-atlas/models.ts','packages/world-atlas/reference-heaven.ts','packages/world-atlas/detailed-worlds.ts','packages/world-atlas/viewer.ts','apps/web/src/atlas.ts','content/art-reference/chapter-three-karma.json'];
const hashes=Object.fromEntries(changed.map(f=>[f,hash(f)]));
for(const entry of registry){let updated=false;for(const f of Object.keys(entry.sha256??{}))if(hashes[f]&&hashes[f]!==entry.sha256[f]){entry.sha256[f]=hashes[f];updated=true;}if(updated)entry.version++;}
function upsert(entry){const i=registry.findIndex(a=>a.id===entry.id);if(i<0)registry.push(entry);else{entry.version=registry[i].version+(JSON.stringify(entry.sha256)===JSON.stringify(registry[i].sha256)?0:1);registry[i]=entry;}}
const folder='content/art-reference/manifestations-avici-heaven-20261213';
for(const image of read(folder+'/generated-files.json')){
 const file=image.target,hell=image.key.includes('-cause')||image.key.includes('-hell');
 upsert({id:'reference-20261213-'+image.key,version:1,file,files:[file],sha256:{[file]:hash(file)},creator:'OpenAI 内置图像生成',source:folder+'/prompts.json',license:'生成图按 OpenAI 服务条款用于当前本地项目。天宫花树与地面参考用户提供的图片；地狱图仅参考博物馆公开描述的构图与色彩，未复制馆藏画面。',artistic:hell?'第三品五类罪业的造业示意及同一无间地狱的不同视角。画面细节为艺术补全，不表述为各罪的专属刑罚。':'依用户天宫参考图生成的建筑地面纹样或透明花树，未声称恢复不可见的侧背面。',usedBy:hell?['ch03-hell-avici','chapter-three-karma']:['trayastrimsa'],placeholder:false});
}
const files=[...changed,folder+'/prompts.json',folder+'/generated-files.json',folder+'/heaven-reference.png','scripts/register-manifestations-assets.mjs'];
upsert({id:'manifestations-avici-reference-heaven-v1',version:1,file:folder+'/prompts.json',files,sha256:Object.fromEntries(files.map(f=>[f,hash(f)])),creator:'项目本地制作',source:'用户 2026-12-13 要求第二品分身、第三品五类罪业两幅配图、按蓝金白玉天宫参考图重建游览空间。',license:'项目代码与生成素材；原人物肖像沿用既有登记。',artistic:'四十八个透明分身用于表达无量，不是经文规定的数量。天宫建筑、广场、台阶、珠帘为三维；花树为二维透明景片，侧背面和尺度为艺术补全。主法会人物、白雾与配音未改。',usedBy:['ch02-heaven','ch03-hell-avici','trayastrimsa'],placeholder:false});
const manifest=read('content/art-reference/runtime-textures.json'),textureFiles=[...new Set(Object.entries(manifest).flatMap(([source,v])=>{if(hash('apps/web/public/'+source)!==v.sourceSha256)throw Error('原图哈希不匹配：'+source);return[v.high.file,v.compact.file].map(f=>'apps/web/public/'+f);})),'content/art-reference/runtime-textures.json','scripts/build-runtime-textures.py','packages/scene-runtime/texture-resources.ts'];
const previous=registry.find(a=>a.id==='runtime-texture-variants-v1');
upsert({...previous,id:'runtime-texture-variants-v1',version:1,files:textureFiles,sha256:Object.fromEntries(textureFiles.map(f=>[f,hash(f)]))});
writeFileSync(registryFile,JSON.stringify(registry,null,2)+'\n');console.log('已登记十五幅新素材及其交付纹理、经句映射与场景实现。');
