import {mkdirSync} from 'node:fs';
mkdirSync('work',{recursive:true});
import {readFileSync,readdirSync,existsSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {stateAt,saveProgress,restoreIndex} from '../packages/dialogue-runtime/index.ts';
const read=p=>JSON.parse(readFileSync(p,'utf8')),root='content/sutras/dizang-jing/',full=read(root+'full-sutra.json'),cast=read(root+'cast.json'),assets=read('packages/shared-assets/registry.json');
assert.equal(createHash('sha256').update(readFileSync(full.source)).digest('hex'),full.sha256);
const allIds=new Set(),report={status:'通过',chapters:[],screens:0,scenes:0,sourceHash:full.sha256};
for(const dir of readdirSync(root+'chapters').sort()){
 if(!existsSync(root+'chapters/'+dir+'/scripture.json'))continue;
 const base=root+'chapters/'+dir+'/',chapter=read(base+'scripture.json'),events=read(base+'events.json'),scenes=read(base+'scenes.json'),explanations=read(base+'explanations.json');chapter.events=events;
 const number=Number(dir.match(/^\d+/)[0]),source=full.chapters.find(c=>c.number===number);assert(source);
 assert.equal(chapter.paragraphs.map(p=>p.text).join(''),source.paragraphs.map(p=>p.text).join(''),'底本不同：'+number);
 for(const p of chapter.paragraphs){const segments=chapter.segments.filter(s=>s.paragraphId===p.id);assert.equal(segments.map(s=>s.text).join(''),p.text,'原文未逐字覆盖：'+number);for(const s of segments)assert.equal(p.text.slice(s.start,s.end),s.text,'原句偏移不符：'+s.id);}
 for(const scene of scenes){assert(!allIds.has(scene.id),'跨品场景重复：'+scene.id);allIds.add(scene.id);for(const actor of scene.actors){assert(cast.entries.some(c=>c.id===actor.id),'未知角色：'+actor.id);assert(assets.some(a=>a.id===actor.assetId),'未知资产：'+actor.assetId);}if(scene.artwork){assert(existsSync('apps/web/public/'+scene.artwork),'场景绘像缺失：'+scene.artwork);assert(assets.some(a=>a.file==='apps/web/public/'+scene.artwork),'场景绘像未登记来源：'+scene.artwork);}}
 for(const [index,s] of chapter.segments.entries()){
  const scene=scenes.find(e=>e.id===s.sceneId),section=chapter.sections.find(e=>e.id===s.sectionId);assert(scene&&section);assert(scene.cameras[s.cameraId]);assert(index>=section.startIndex&&index<=section.endIndex);assert(events.some(e=>e.id===s.eventId));assert(explanations.entries[s.id]?.trim());assert(!/[a-z]/i.test(explanations.entries[s.id]),'白话含英文');assert.equal(restoreIndex(chapter,saveProgress(chapter,index)),index);assert.equal(stateAt(chapter,index).sceneId,s.sceneId);
  assert(s.speakerId==='narrator'||scene.actors.some(a=>a.id===s.speakerId)||(s.speakerId==='shakyamuni'&&section.past),'发言者没有对应角色：'+s.id);
 }
 assert.equal(Object.keys(explanations.entries).length,chapter.segments.length);
 if(explanations.scriptureHash)assert.equal(explanations.scriptureHash,createHash('sha256').update(readFileSync(base+'scripture.json')).digest('hex'),'白话引用哈希过期：'+number);
 report.chapters.push({number,screens:chapter.segments.length,scenes:scenes.length,explanations:Object.keys(explanations.entries).length});report.screens+=chapter.segments.length;report.scenes+=scenes.length;
}
assert.equal(report.chapters.length,13);writeFileSync('work/full-chapters-validation.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
