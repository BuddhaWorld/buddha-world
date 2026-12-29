import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const path='packages/shared-assets/registry.json',entries=JSON.parse(readFileSync(path)),hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const environment=entries.find(e=>e.id==='world-atlas-environments-v1');
environment.version=6;environment.files=[...new Set([...environment.files,'packages/world-atlas/detailed-worlds.ts','content/world-atlas/art-direction.json','docs/ATLAS_EXPANSION_PROMPTS.json','packages/world-atlas/pureland-city.ts','packages/world-atlas/inhabitants.ts','content/world-atlas/sukhavati-guide.json','docs/SUKHAVATI_EXPANSION_PROMPTS.json','packages/world-atlas/conversation-crowds.ts','content/world-atlas/sukhavati-conversations.json','content/world-atlas/sukhavati-history-index.json','docs/SUKHAVATI_CONVERSATION_PROMPTS.json'])];environment.sha256=Object.fromEntries(environment.files.map(f=>[f,hash(f)]));environment.artistic='当前专注极乐世界：晴空、金色宫殿与地面、宝池倒影、远景宫城、阿弥陀佛彩绘法相；十组会友、四十段预设对话与行走飞行游众。具名人物按后世传记标注，形貌、同席及对白为艺术编排。';
for(const scene of JSON.parse(readFileSync('content/world-atlas/art-direction.json')).scenes){
 const id=`world-atlas-concept-${scene.image.split('/').pop().replace('.png','')}`,file=`apps/web/public${scene.image}`;
 const entry={id,version:1,source:'内置图像生成，按已保存经文段落与本次美术方向生成；精确提示词、经文依据和美术补充分别存档。',license:'项目生成艺术素材。',file,files:[file],sha256:{[file]:hash(file)},usedBy:['world-atlas'],artistic:'二维意境画卷，不作为原典证据或全部三维建模已完成的证明。',placeholder:false,promptRecord:scene.id==='sukhavati'?'docs/SUKHAVATI_EXPANSION_PROMPTS.json':'docs/ATLAS_EXPANSION_PROMPTS.json',evidenceRecord:'content/world-atlas/art-direction.json'};
 const index=entries.findIndex(e=>e.id===id);if(index<0)entries.push(entry);else entries[index]=entry;
}
for(const name of ['amitabha-radiant-v1','sukhavati-visitors-v1','sukhavati-sages-v1']){
 const file=`apps/web/public/atlas-people/${name}.png`,id=`world-atlas-${name}`,entry={id,version:1,source:'内置图像生成；精确提示词保存于 docs/SUKHAVATI_EXPANSION_PROMPTS.json。',license:'项目生成艺术素材。',file,files:[file],sha256:{[file]:hash(file)},usedBy:['world-atlas'],placeholder:false,artistic:'单层透明彩绘；法相身量与游众外观、路线均为艺术表达。不是骨骼动画或完整三维人物。',promptRecord:'docs/SUKHAVATI_EXPANSION_PROMPTS.json'};
 const i=entries.findIndex(e=>e.id===id);if(i<0)entries.push(entry);else entries[i]=entry;
 if(name==='sukhavati-sages-v1'){entry.promptRecord='docs/SUKHAVATI_CONVERSATION_PROMPTS.json';entry.source='内置图像生成，历史形貌为艺术设计，非真实肖像。';}
}
const historyFile='content/world-atlas/history/X78n1549.xml',historyEntry={id:'sukhavati-history-x1549',version:1,source:'佛教电子佛典基金会保存的《净土圣贤录》XML，清·彭希涑述。来源：https://github.com/cbeta-git/xml-p5a/blob/master/X/X78/X78n1549.xml',license:'按原始文件头：非商业使用时保留完整来源头。',file:historyFile,files:[historyFile],sha256:{[historyFile]:hash(historyFile)},usedBy:['world-atlas'],placeholder:false,artistic:'后世传记及所引记梦，与佛说经文分别标注，不据此证明实际往生位次。'};const historyIndex=entries.findIndex(e=>e.id===historyEntry.id);if(historyIndex<0)entries.push(historyEntry);else entries[historyIndex]=historyEntry;
writeFileSync(path,JSON.stringify(entries,null,2)+'\n');console.log('已登记六处画卷、极乐新全景与两项人物素材，并同步世界环境哈希。');
