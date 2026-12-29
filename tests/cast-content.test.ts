import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
const base='content/sutras/dizang-jing/',cast=read(base+'cast.json'),full=read(base+'full-sutra.json'),chapter=read(base+'chapters/01-daolitian/scripture.json');
test('全经人物来源可回溯，往昔身份与未来佛号不混同',()=>{
 assert.equal(full.chapters.length,13);assert.equal(full.sha256,createHash('sha256').update(readFileSync(full.source)).digest('hex'));assert.equal(cast.sourceHash,full.sha256);
 assert.equal(new Set(cast.entries.map((e:any)=>e.id)).size,cast.entries.length);
 assert.equal(cast.entries.filter((e:any)=>e.category==='菩萨').length,11);assert.equal(cast.entries.filter((e:any)=>e.category==='鬼王').length,44);assert.equal(cast.entries.filter((e:any)=>e.category==='诸佛').length,25);
 assert.equal(new Set(cast.entries.map((e:any)=>e.art.atlas+':'+e.art.cell)).size,cast.entries.length,'有不同人物复用了同一张形象');
 for(const e of cast.entries){assert(e.chapters.length>0,e.name+'缺少出处');assert(e.appearance&&e.note);for(const p of e.passages){const original=full.chapters.find((c:any)=>c.number===p.chapter).paragraphs.find((x:any)=>x.id===p.paragraph);assert(original&&original.text.includes(p.excerpt),e.name+'引文与底本不一致');}for(const id of e.references)assert(cast.sources.some((s:any)=>s.id===id));assert(existsSync('apps/web/public/'+e.art.file),e.name+'形象缺失');}
 assert.match(cast.entries.find((e:any)=>e.id==='wudu').identity,/财首/);assert.match(cast.entries.find((e:any)=>e.id==='zhuming').identity,/无相如来/);
 const plain=read(base+'chapters/01-daolitian/explanations.json');assert.equal(plain.scriptureHash,createHash('sha256').update(readFileSync(base+'chapters/01-daolitian/scripture.json')).digest('hex'));
 assert.equal(Object.keys(plain.entries).length,chapter.segments.length);for(const s of chapter.segments){assert(plain.entries[s.id]?.trim().length>0);assert(!/[A-Za-z]/.test(plain.entries[s.id]));assert.notEqual(plain.entries[s.id],s.text);}
});
