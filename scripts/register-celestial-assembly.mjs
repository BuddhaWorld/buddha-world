import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const specification=read(process.argv[2]??'docs/CELESTIAL_ASSEMBLY.json');
const manifest=read('content/art-reference/prerendered/celestial-assembly.json');
assert(manifest.complete&&manifest.cells.length===60,'六十张独立立绘尚未齐备');
assert.equal(new Set(manifest.cells.map(c=>hash('apps/web/public/'+c.file))).size,60,'立绘存在重复');
const audit=read('work/celestial-assembly/image-audit.json');
const document={generator:'内置 image_gen，六十个独立角色分别生成；保留透明背景',
  direction:'与已确认主角统一写实二维风格；华冠、织金、宝石、璎珞与明确族类形貌。全部会众替换为本套六十张立绘；圆场内部不放小立绘，六十个外围中景位置逐张各出现一次，八位座席旁小会众也移至圆场外。',
  references:specification.referencePaths??specification.references,
  artistic:manifest.artistic,sources:manifest.sources,supplementarySource:manifest.reference,
  entries:specification.entries.map(e=>({...e,file:'apps/web/public/cast/celestial/'+e.id+'.png',sha256:hash('apps/web/public/cast/celestial/'+e.id+'.png')})),
  imageAudit:audit.images,packing:'六张无损透明 WebP 图集，原图保留；裁去空透明边，等比例缩放并留隔离边距。未换色或复制原图充数。'};
writeFileSync('docs/CELESTIAL_ASSEMBLY.json',JSON.stringify(document,null,2)+'\n');
const files=[...manifest.cells.flatMap(c=>['apps/web/public/'+c.file,'apps/web/public/'+c.thumbnail]),...manifest.pages.map(p=>'apps/web/public/'+p.file),
  'content/art-reference/prerendered/celestial-assembly.json','docs/CELESTIAL_ASSEMBLY.json',
  'packages/scene-runtime/assembly-layout.ts','packages/scene-runtime/painted-figures.ts',
  'packages/scene-runtime/participation-garden.ts','scripts/build-celestial-assembly.py'];
const registry=read('packages/shared-assets/registry.json');
const entry={id:'celestial-assembly-60-v1',version:1,file:'docs/CELESTIAL_ASSEMBLY.json',files,
  creator:'OpenAI 内置图像生成；项目本地图集与实例化布局',license:'生成图依服务条款使用；参考图沿用当前本地项目授权。',
  source:'固定保存底本第一品的诸天、龙众、天龙八部、自然神众与鬼王名目；佛教传统形貌参考。',
  artistic:manifest.artistic,usedBy:['heaven','dizang-jing'],promptRecord:'docs/CELESTIAL_ASSEMBLY.json',placeholder:false,
  sha256:Object.fromEntries(files.map(f=>[f,hash(f)]))};
const index=registry.findIndex(a=>a.id===entry.id);if(index<0)registry.push(entry);else {entry.version=registry[index].version+(JSON.stringify(registry[index].sha256)===JSON.stringify(entry.sha256)?0:1);registry[index]=entry;}
// This description changed with the near attendees; plant geometry itself is unchanged.
const plants=registry.find(a=>a.id==='living-assembly-plants-v1');
if(plants?.sha256?.['packages/scene-runtime/participation-garden.ts']){
  const value=hash('packages/scene-runtime/participation-garden.ts');
  if(plants.sha256['packages/scene-runtime/participation-garden.ts']!==value){plants.version++;plants.sha256['packages/scene-runtime/participation-garden.ts']=value;}
}
writeFileSync('packages/shared-assets/registry.json',JSON.stringify(registry,null,2)+'\n');
console.log('已登记六十张独立华服立绘、六张图集与中景排布。');
