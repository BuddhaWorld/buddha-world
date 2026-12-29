import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const registryFile='packages/shared-assets/registry.json';
const registry=read(registryFile);
const prompts='content/art-reference/daoli-20261214/prompts.json';
const {reference,textures}=read(prompts);
const modules=['reference-heaven','heaven-surfaces','heaven-gallery','heaven-garden','heaven-ornament','heaven-layout','detailed-worlds','viewer','models'].map(name=>'packages/world-atlas/'+name+'.ts');
const files=[prompts,reference,...textures.map(t=>t.file),...modules,'tests/reference-heaven.test.ts','scripts/register-daoli-polish.mjs'];
const sha256=Object.fromEntries(files.map(f=>[f,hash(f)]));
const id='trayastrimsa-blue-gold-20261214';
for(const entry of registry){
 if(entry.id===id)continue;
 let changed=false;
 for(const file of modules)if(entry.sha256?.[file]&&entry.sha256[file]!==sha256[file]){
  entry.sha256[file]=sha256[file];changed=true;
 }
 if(changed)entry.version++;
}
const old=registry.findIndex(e=>e.id===id);
const version=old<0?1:registry[old].version+Number(JSON.stringify(registry[old].sha256)!==JSON.stringify(sha256));
const entry={id,version,file:prompts,files,sha256,creator:'项目本地三维制作与 OpenAI 内置图像生成',
 source:'用户提供的蓝金天宫图与本地游览场景。四张新贴图的生成提示见 '+prompts+'。',
 license:'用户提供的参考图仅作本项目美术参考。生成纹理按 OpenAI 服务条款用于本地项目，沿用材质许可见既有登记。',
 artistic:'保留四十三座殿阁和四层台地。云、树冠及花丛使用二维贴图，桥、池莲、台阶、珠帘和檐下装饰为三维。图中不可见的侧背面与尺度由美术补全。',
 usedBy:['trayastrimsa'],placeholder:false};
if(old<0)registry.push(entry);else registry[old]=entry;
writeFileSync(registryFile,JSON.stringify(registry,null,2)+'\n');
console.log('已登记忉利天游览场景与四项新增纹理。');
