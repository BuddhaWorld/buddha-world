import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base='content/sutras/dizang-jing/chapters/01-daolitian/';
test('故事短片字幕逐字取自本经，来源与时间段完整',()=>{
 const raw=readFileSync(base+'scripture.json'),chapter=JSON.parse(raw.toString()),films=JSON.parse(readFileSync(base+'story-films.json','utf8'));
 assert.equal(films.scriptureHash,createHash('sha256').update(raw).digest('hex'));
 for(const story of films.stories){let end=0;for(const shot of story.shots){assert.equal(shot.start,end);assert(shot.end>shot.start);end=shot.end;const segments=shot.segmentIds.map((id:string)=>chapter.segments.find((s:{id:string})=>s.id===id));assert(segments.every(Boolean));assert.equal(segments.map((s:{text:string})=>s.text).join(''),shot.caption);assert.equal(chapter.segments[shot.verseIndex].id,shot.segmentIds[0]);}assert.equal(end,story.duration);assert(chapter.sections.some((s:{startIndex:number;past:boolean})=>s.startIndex===story.index&&s.past));}
});
