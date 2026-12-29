import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const manifest=read('content/art-reference/runtime-textures.json');
const registryFile='packages/shared-assets/registry.json',registry=read(registryFile);
const updated=new Set(['packages/scene-runtime/painted-figures.ts','packages/scene-runtime/world.ts','packages/scene-runtime/story-materials.ts','packages/scene-runtime/portals.ts','packages/scene-runtime/hell-environments.ts','apps/web/src/cast-library.ts','apps/web/src/story-player.ts','apps/web/src/ceremony.ts','docs/VIDEO_CHARACTER_MODELS.json','apps/web/character-study.html','apps/web/buddha-study.html']);
for(const entry of registry){let changed=false;for(const file of Object.keys(entry.sha256??{}))if(updated.has(file)){const value=hash(file);if(entry.sha256[file]!==value){entry.sha256[file]=value;changed=true;}}if(changed)entry.version++;}
const files=[...new Set(Object.entries(manifest).flatMap(([source,entry])=>{
 if(hash('apps/web/public/'+source)!==entry.sourceSha256)throw Error('交付副本对应的原图已变化：'+source);
 return [entry.high.file,entry.compact.file].map(file=>'apps/web/public/'+file);
})),'content/art-reference/runtime-textures.json','scripts/build-runtime-textures.py','packages/scene-runtime/texture-resources.ts'];
const entry={id:'runtime-texture-variants-v1',version:1,file:'content/art-reference/runtime-textures.json',files,
 source:'由现有登记素材在本地转码生成，来源、角色身份与原图哈希均沿用原素材记录。',
 license:'沿用每张原始素材在资产登记中的许可与当前本地使用范围。',creator:'项目本地纹理转码',
 artistic:'不重绘人物；已确认人物与云层的桌面副本保持原尺寸并无损编码。手机副本按尺寸缩小，其他环境与远景使用透明 WebP 交付。原图全部保留。云层、雾、曝光及虹彩参数不变。',
 usedBy:['dizang-jing','heaven'],placeholder:false,sha256:Object.fromEntries(files.map(file=>[file,hash(file)]))};
const index=registry.findIndex(asset=>asset.id===entry.id);if(index<0)registry.push(entry);else{entry.version=registry[index].version+(JSON.stringify(registry[index].sha256)===JSON.stringify(entry.sha256)?0:1);registry[index]=entry;}
writeFileSync(registryFile,JSON.stringify(registry,null,2)+'\n');console.log('已登记交付纹理并更新本轮修改模块的关联哈希。');
