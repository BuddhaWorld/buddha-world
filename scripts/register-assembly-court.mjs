import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const registryFile='packages/shared-assets/registry.json';
const registry=JSON.parse(readFileSync(registryFile,'utf8'));
const id='dizang-assembly-lotus-court-20261214';
const runtime=['assembly-court','botanical-lotuses','celestial-palace','court-layout','court-instances','court-mirror','display-quality','environments','first-person','geometry','heaven-atmosphere','heaven-landscape','palace-distance','palace-ornament','participation-garden','reflection-schedule','sea-world','seated-audience','story-v2','texture-resources','view-culling','world'];
const files=[
 ...runtime.map(name=>'packages/scene-runtime/'+name+'.ts'),
 'packages/world-atlas/viewer.ts','packages/world-atlas/reference-heaven.ts','packages/world-atlas/heaven-surfaces.ts',
 'packages/dialogue-runtime/presence.ts','apps/web/src/presence.ts','apps/web/src/ceremony.css','apps/web/src/ceremony.ts','apps/web/src/main.ts','apps/web/src/character-labels.ts',
 'apps/web/public/atlas-materials/heaven-marquetry.png','apps/web/public/atlas-materials/heaven-trim.png',
 'tests/assembly-court.test.ts','tests/scene-performance.test.ts','scripts/assembly-performance-check.mjs','scripts/manifestations-browser-check.mjs',
 'tests/display-quality.test.ts','tests/presence.test.ts','scripts/presence-store.mjs','scripts/performance-check.mjs','scripts/register-assembly-court.mjs','scripts/ceremony-browser-check.mjs','scripts/arrival-crowd-browser-check.mjs','scripts/credits-browser-check.mjs',
 'scripts/presence-browser-check.mjs','scripts/seated-audience-browser-check.mjs'
];
const sha256=Object.fromEntries(files.map(file=>[file,createHash('sha256').update(readFileSync(file)).digest('hex')]));
for(const entry of registry){
 if(entry.id===id)continue;
 let updated=false;
 for(const file of files){
  if(entry.sha256?.[file]&&entry.sha256[file]!==sha256[file]){
   entry.sha256[file]=sha256[file];updated=true;
  }
 }
 if(updated)entry.version++;
}
const index=registry.findIndex(asset=>asset.id===id);
const version=index<0?1:registry[index].version+Number(JSON.stringify(registry[index].sha256)!==JSON.stringify(sha256));
const entry={id,version,file:files[0],files,sha256,creator:'本地项目三维制作',
 source:'用户提供的忉利天宫参考图与现有地藏法会模型。莲纹石材与装饰带复用 trayastrimsa-blue-gold-20261214，生成记录见 content/art-reference/daoli-20261214/prompts.json。',
 license:'沿用本地项目代码与已登记的纹理许可，用户参考图只作美术参考。',
 artistic:'保留殿阁与原有四处园苑，听经台、镶嵌地面、双池、花树、荷叶和莲花使用三维网格。人物继续使用已确认立绘，入席近雾复用原云层素材，座席临时编号由程序随机分配。远殿按距离绘制，花木和莲池按远近切换三维细节，水面与石地共享平面反射。比例、座席、侧面和背面为场景设计。',
 usedBy:['dizang-jing','heaven'],placeholder:false};
if(index<0)registry.push(entry);else registry[index]=entry;
writeFileSync(registryFile,JSON.stringify(registry,null,2)+'\n');
console.log('已登记地藏法会三维莲池与听经台。');
