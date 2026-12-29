import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ritualSteps,nextReading,isSilentText} from '../packages/dialogue-runtime/ceremony.ts';
const liturgy=JSON.parse(readFileSync(new URL('../content/ceremony/liturgy.json',import.meta.url),'utf8'));
test('开场只诵开经偈三遍，回向仅在结尾一次',()=>{
 const steps=ritualSteps(liturgy.pieces);assert.equal(steps.length,3);
 assert.deepEqual([...new Set(steps.map(s=>s.id))],['opening']);
 for(const id of ['opening'])assert.deepEqual(steps.filter(s=>s.id===id).map(s=>s.round),[1,2,3]);
 assert.deepEqual(ritualSteps(liturgy.pieces,true).map(s=>[s.id,s.round]),[['dedication',1]]);
});
test('十三品自动换句与换品无遗漏，末品收束回向',()=>{
 let count=0;
 const full=JSON.parse(readFileSync(new URL('../content/sutras/dizang-jing/full-sutra.json',import.meta.url),'utf8'));
 // Use the actual segmented chapters, not estimated paragraph counts.
 for(let chapter=1;chapter<=13;chapter++){
  const folder=chapter===1?'01-daolitian':String(chapter).padStart(2,'0');
  const data=JSON.parse(readFileSync(new URL(`../content/sutras/dizang-jing/chapters/${folder}/scripture.json`,import.meta.url),'utf8'));
  for(let i=0;i<data.segments.length;i++){
   const next=nextReading(chapter,i,data.segments.length);count++;
   assert.deepEqual(next,i+1<data.segments.length?{chapter,index:i+1}:chapter<13?{chapter:chapter+1,index:0}:null);
  }
 }
 assert.equal(full.chapters.length,13);assert.equal(count,849);
 assert.equal(isSilentText('。”'),true);assert.equal(isSilentText('南无阿弥陀佛'),false);
});
