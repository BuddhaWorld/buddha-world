import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const base='content/sutras/dizang-jing/chapters/01-daolitian/';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const chapter=read(base+'scripture.json'),scenes=read(base+'scenes.json'),events=read(base+'events.json'),assets=read('packages/shared-assets/registry.json');
const unique=items=>{assert.equal(new Set(items.map(i=>i.id)).size,items.length,'存在重复标识');};[scenes,events,assets,chapter.sections,chapter.segments].forEach(unique);
const speakers=new Set(['narrator','shakyamuni','manjushri','elder','lion-buddha','brahmin','flower-buddha','wudu']);
for(const s of scenes){unique(s.actors);for(const a of s.actors){assert(assets.some(x=>x.id===a.assetId));assert(a.position.length===3&&a.position.every(Number.isFinite));}for(const c of Object.values(s.cameras)){assert(c.position.length===3&&c.target.length===3);assert([...c.position,...c.target].every(Number.isFinite));}}
for(const s of chapter.segments){const scene=scenes.find(x=>x.id===s.sceneId);assert(scene);assert(scene.cameras[s.cameraId]);assert(speakers.has(s.speakerId));assert(events.some(x=>x.id===s.eventId&&x.sectionId===s.sectionId));assert(s.speakerId==='narrator'||scene.actors.some(x=>x.id===s.speakerId)||(s.speakerId==='shakyamuni'&&chapter.sections.find(x=>x.id===s.sectionId).past),'说话者缺少场景角色');}
for(const asset of assets){assert(existsSync(asset.file));for(const path of asset.files??[]){assert(existsSync(path),'资产文件缺失：'+path);if(asset.sha256?.[path])assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),asset.sha256[path],'资产已变化，请更新版本与审阅：'+path);}}
const report={status:'通过',scenes:scenes.length,events:events.length,assets:assets.length,placeholders:assets.filter(a=>a.placeholder).length,checkedSegments:chapter.segments.length};writeFileSync(base+'review/scene-validation.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
