import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(p,'utf8')),manifest=read('content/art-reference/hell-scenes.json'),prompts=read('docs/HELL_ASSET_PROMPTS.json');
const path='packages/shared-assets/registry.json',previous=read(path),registry=previous.filter(a=>!/^hell-\d+$/.test(a.id));
const chapterRoot='content/sutras/dizang-jing/chapters/';
const scenes=readdirSync(chapterRoot).flatMap(dir=>{const file=chapterRoot+dir+'/scenes.json';return existsSync(file)?read(file):[];});
assert.equal(prompts.images.length,53);const unique=new Set();
for(const scene of manifest.scenes){const file='apps/web/public/'+scene.file,sha256=createHash('sha256').update(readFileSync(file)).digest('hex'),record=prompts.images.find(r=>r.id===scene.id);assert(record?.prompt);assert.equal(record.sha256,sha256);assert(!unique.has(sha256),'场景图重复');unique.add(sha256);registry.push({id:scene.id,version:previous.find(a=>a.id===scene.id)?.version??1,file,files:[file],sha256:{[file]:sha256},usedBy:scenes.filter(s=>s.artwork===scene.file).map(s=>s.id),source:scene.source+'；本项目内置图像生成工具依名号或意象独立绘制。',license:'项目生成素材；经文引用沿用保存底本的来源与许可。',creator:'本项目图像生成与逐图审阅',artistic:scene.artistic,placeholder:false,promptRecord:'docs/HELL_ASSET_PROMPTS.json'});}
writeFileSync(path,JSON.stringify(registry,null,2)+'\n');console.log(`已登记 ${unique.size} 张独立地狱场景图`);
