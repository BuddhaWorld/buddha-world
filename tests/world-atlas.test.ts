import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const data=JSON.parse(readFileSync('content/world-atlas/catalog.json','utf8'));
test('诸境目录的原典快照、段落与引用链完整',()=>{
 const ids=new Set(data.scenes.map((s:any)=>s.id));assert.equal(ids.size,data.scenes.length);
 const sources=new Map(data.sources.map((s:any)=>[s.id,s]));const refs=new Map(data.evidence.map((r:any)=>[r.id,r]));
 for(const source of data.sources){const raw=readFileSync(`content/world-atlas/source/${source.id}.xml`);assert.equal(createHash('sha256').update(raw).digest('hex'),source.sha256);assert(raw.toString().includes('<teiHeader>'));}
 for(const s of data.scenes){assert(s.references.length>0,s.id);assert(s.background?.note&&s.background?.assigned,s.id+'背景遗漏');assert(s.parent===null||ids.has(s.parent));for(const id of s.references){const r:any=refs.get(id);assert(r,s.id+'失去引用');assert(sources.has(r.sourceId));assert(r.excerpt.includes(r.anchor));const raw=readFileSync(`content/world-atlas/source/${r.sourceId}.xml`,'utf8');assert(raw.includes('xml:id="'+r.paragraphId+'"'));assert(!/[A-Za-z]/.test(r.excerpt),r.id+'摘录混入校勘外文');}}
});
test('世界层级、无色界与法会发生地不混同',()=>{
 const get=(id:string)=>data.scenes.find((s:any)=>s.id===id);
 assert(get('small-chiliocosm').description.includes('一千'));
 assert(get('medium-chiliocosm').description.includes('一百万'));
 assert(get('great-chiliocosm').description.includes('十亿'));
 assert.equal(data.scenes.filter((s:any)=>s.group==='无色界').length,4);
 assert(data.scenes.filter((s:any)=>s.group==='无色界').every((s:any)=>s.model==='formless'));
 assert.equal(get('suffering-sea').group,'譬喻之境');assert.notEqual(get('karma-ocean').group,'譬喻之境');
 assert(get('jetavana').assemblies.some((a:any)=>a.title==='阿弥陀经'));
 assert(get('sukhavati').assemblies.find((a:any)=>a.title==='阿弥陀经').context.includes('祇园'));
 for(const s of data.scenes)for(const a of s.assemblies){if(!a.route)continue;const url=new URL(a.route,'http://local/');assert.equal(url.searchParams.get('法会'),'地藏经');const chapter=Number(url.searchParams.get('品'));assert(chapter>=1&&chapter<=13);}
});
