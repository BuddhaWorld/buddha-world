import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {voiceRoles} from '../scripts/voice-roles.mjs';

const data=JSON.parse(fs.readFileSync('content/production/acknowledgements.json','utf8'));
test('鸣谢逐一覆盖实际人物声线，不把服务预设署为影视演员',()=>{
 assert.deepEqual(data.voiceRoles.map((r:any)=>r.id).sort(),Object.keys(voiceRoles).sort());
 for(const row of data.voiceRoles){
  const role=voiceRoles[row.id];
  if(!role.custom){assert.equal(row.source,'minimax-preset');assert.equal(row.preset,role.voiceId);}
  else{assert.equal(row.preset,null);assert(data.voiceSources.find((s:any)=>s.id===row.source)?.roles.includes(row.id));}
 }
 assert.equal(data.voiceSources.find((s:any)=>s.id==='guanyin-reference').voiceArtist,'张筠英');
 assert.equal(data.voiceSources.find((s:any)=>s.id==='guanyin-reference').performer,'左大玢');
 assert.equal(data.voiceSources.find((s:any)=>s.id==='buddha-reference').voiceArtist,'王玉立');
 assert.equal(data.voiceSources.find((s:any)=>s.id==='tang-reference').voiceArtist,'张云明');
});
test('工具鸣谢有制作证据，历史试验与当前工具分开且不公开私有标识',()=>{
 for(const tool of data.tools){assert(['current','assist','archive'].includes(tool.status));assert(tool.usage.length>10);assert(tool.url.startsWith('https://'));assert(tool.evidence.every((p:string)=>fs.existsSync(p)));}
 assert.deepEqual(data.tools.filter((t:any)=>t.status==='archive').map((t:any)=>t.id).sort(),['hunyuan21','hunyuan31','rodin']);
 const text=JSON.stringify(data);assert(!/sk-api-|voiceId|fileId|previewUrl|\.local-data|\/Users\//.test(text));assert(!text.includes('蔡大玢'));
 for(const item of [...data.voiceSources,...data.materials])for(const link of item.links)assert(new URL(link.url).protocol==='https:');
});
