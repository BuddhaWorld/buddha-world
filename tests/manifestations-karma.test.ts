import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {emanationPhase,karmaForSegment,karmaCases} from '../packages/dialogue-runtime/scene-presentation.ts';
import {stateAt} from '../packages/dialogue-runtime/index.ts';
const read=(f:string)=>JSON.parse(readFileSync(f,'utf8'));
test('地藏分身随第二品经句显现与合一，直接跳转和回退不依赖历史',()=>{
 const chapter=read('content/sutras/dizang-jing/chapters/02/scripture.json');
 for(const index of [0,7,3,8,14,8,0])assert.equal(stateAt(chapter,index).emanations,index<8?'gather':index===8?'unite':'none');
 assert.match(chapter.segments[8].text,/共復一形/);
 assert.equal(emanationPhase('ch03-heaven',0),'none');assert.equal(emanationPhase('heaven',8),'none');
});
test('第三品前两类同一经句的两组画面均可独立选取，五类十图无缺漏',()=>{
 const chapter=read('content/sutras/dizang-jing/chapters/03/scripture.json');
 assert.deepEqual(karmaForSegment(chapter.segments[11].id).map(c=>c.id),['parents','sacred']);
 assert.deepEqual([12,13,14].map(i=>karmaForSegment(chapter.segments[i].id)[0].id),['monastery','false-monks','theft']);
 for(const i of [0,10,15,20,32])assert.equal(karmaForSegment(chapter.segments[i].id).length,0);
 assert.equal(new Set(karmaCases.flatMap(c=>[c.cause,c.hell])).size,10);
 const registry=read('packages/shared-assets/registry.json');
 for(const c of karmaCases)for(const file of [c.cause,c.hell]){assert(existsSync('apps/web/public/'+file));assert(registry.some((a:any)=>a.file==='apps/web/public/'+file&&!a.placeholder));}
});
