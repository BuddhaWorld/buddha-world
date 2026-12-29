import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stateAt,resolveIndex,restoreIndex,saveProgress} from '../packages/dialogue-runtime/index.ts';
const chapter=JSON.parse(readFileSync(new URL('../content/sutras/dizang-jing/chapters/01-daolitian/scripture.json',import.meta.url),'utf8'));
chapter.events=JSON.parse(readFileSync(new URL('../content/sutras/dizang-jing/chapters/01-daolitian/events.json',import.meta.url),'utf8'));
test('任意经句直接进入、前进后退和目录跳转得到一致状态',()=>{
 for(let i=0;i<chapter.segments.length;i++){
   const direct=stateAt(chapter,i);let traversed=stateAt(chapter,0);for(let j=0;j<i;j++)traversed=stateAt(chapter,traversed.index+1);assert.deepEqual(traversed,direct);
   if(i<chapter.segments.length-1)assert.deepEqual(stateAt(chapter,stateAt(chapter,i+1).index-1),direct);
   assert.equal(restoreIndex(chapter,saveProgress(chapter,i)),i);
 }
 for(const section of chapter.sections)assert.equal(stateAt(chapter,section.startIndex).section.id,section.id);
});
test('损坏或跨经书存档安全恢复，末句不越界',()=>{
 for(const value of [NaN,Infinity,undefined,'错误',-12])assert.equal(resolveIndex(value,139),0);
 assert.equal(resolveIndex(100000,139),138);assert.equal(resolveIndex(2.9,139),2);
 for(const raw of ['损坏',null,'{}','{"chapterId":"other","segmentId":"x"}'])assert.equal(restoreIndex(chapter,raw),0);
 assert.equal(stateAt(chapter,99999).index,chapter.segments.length-1);
});
test('稳定经句标识允许插入新句后继续原进度',()=>{
 const save=saveProgress(chapter,42),modified={...chapter,segments:[{...chapter.segments[0],id:'new'},...chapter.segments]};assert.equal(restoreIndex(modified,save),43);
});
