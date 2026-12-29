import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const base='content/sutras/dizang-jing/chapters/';

test('第三品无间地狱的具体讲述均有画面，问答与礼退仍在法会',()=>{
 const chapter=read(base+'03/scripture.json'),scenes=read(base+'03/scenes.json');
 const sections=new Set(['ch03-section-deeds','ch03-section-description','ch03-section-five','ch03-section-closing']);
 const statements=chapter.segments.filter((s:any)=>s.speakerId==='ksitigarbha'&&sections.has(s.sectionId));
 assert(statements.length>10);
 for(const segment of statements){const scene=scenes.find((s:any)=>s.id===segment.sceneId);assert.equal(scene.environment,'hell',segment.id);assert.match(scene.artwork,/^hells\/hell-\d+\.png$/);assert(scene.actors.some((a:any)=>a.id==='ksitigarbha'));}
 assert.equal(chapter.segments[0].sceneId,'ch03-heaven');assert.equal(chapter.segments.at(-1).sceneId,'ch03-heaven');
 assert(chapter.sections.every((s:any)=>s.past===false),'不能把法会中的讲述改成往昔行程');
});

test('第三品与第五品的画面使用已登记素材，逐句来源与配音文字不受映射影响',()=>{
 const registry=read('packages/shared-assets/registry.json'),full=read('content/sutras/dizang-jing/full-sutra.json');
 for(const number of [3,5]){
  const folder=String(number).padStart(2,'0'),chapter=read(base+folder+'/scripture.json'),scenes=read(base+folder+'/scenes.json');
  assert.equal(chapter.segments.map((s:any)=>s.text).join(''),full.chapters.find((c:any)=>c.number===number).paragraphs.map((p:any)=>p.text).join(''));
  for(const scene of scenes.filter((s:any)=>s.artwork))assert(registry.some((a:any)=>a.file==='apps/web/public/'+scene.artwork&&a.usedBy.includes(scene.id)),scene.id);
 }
});
