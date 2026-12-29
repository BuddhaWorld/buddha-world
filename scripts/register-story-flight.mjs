import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const registryFile='packages/shared-assets/registry.json';
const registry=JSON.parse(readFileSync(registryFile,'utf8'));
const id='dizang-story-flight-20261215';
const runtime=['aerial-view','cloud-ocean','court-mirror','first-person','painted-figures','sea-costume','sea-world','story-creatures','story-details','story-v2','world'];
const files=[
 'apps/web/public/stories/sea-spirits-design-v1.png','content/art-reference/sea-20261215/prompts.json',
 ...runtime.map(name=>'packages/scene-runtime/'+name+'.ts'),
 'apps/web/src/main.ts','apps/web/src/panorama.ts','apps/web/src/panorama.css',
 'scripts/panorama-browser-check.mjs','tests/story-flight.test.ts','scripts/register-story-flight.mjs'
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
const entry={id,version,file:files[0],files,sha256,creator:'本地项目三维制作与内置图像生成工具',
 source:'本地《地藏菩萨本愿经》第一品业海段，生成提示见 content/art-reference/sea-20261215/prompts.json。飞览与故事布景复用已登记的云海、园林、石材、居舍和塔寺纹理。',
 license:'项目原创三维代码及本次生成的设计图，既有纹理沿用各自登记的许可。',
 artistic:'业海夜叉、铁身走兽与飞兽采用独立关节和分批实例绘制。面部、衣纹、鳞甲、翼膜取自原创设定图。造型、配色、数量与动作、故事建筑陈设、飞览高度与云海均属艺术演绎。',
 usedBy:['dizang-jing','heaven','courtyard','temple','home','sea'],placeholder:false};
if(index<0)registry.push(entry);else registry[index]=entry;
writeFileSync(registryFile,JSON.stringify(registry,null,2)+'\n');
console.log('已登记故事飞览、业海造型与环境。');
