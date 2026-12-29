import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Converter} from 'opencc-js';
import {speechInput,speechCachePayload,pronunciationRules} from './speech-pronunciation.mjs';
import {voiceRoles,performanceText} from './voice-roles.mjs';
import {sacredNames} from './speech-names.mjs';
import {nameFlowPlan,voiceProcessFingerprint,claritySource} from './voice-name-flow.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=v=>createHash('sha256').update(v).digest('hex');
const digest=p=>hash(fs.readFileSync(p));
const file='apps/web/public/voices/manifest.json',manifest=read(file),convert=Converter({from:'tw',to:'cn'});
const base='content/sutras/dizang-jing/chapters';
const chapters=fs.readdirSync(base).filter(d=>fs.existsSync(`${base}/${d}/scripture.json`)).map(d=>read(`${base}/${d}/scripture.json`)).sort((a,b)=>a.id.localeCompare(b.id));
const all=chapters.flatMap(c=>c.segments.map((s,i)=>({key:`${c.id}/${s.id}`,chapterId:c.id,segmentId:s.id,speakerId:s.speakerId,sentence:i+1,text:convert(s.text),rawTextSha256:hash(s.text)})));
const expected=all.filter(e=>/[\p{L}\p{N}]/u.test(e.text)),keys=new Set(expected.map(e=>e.key));
const missing=[],corrections=[],errors=[],roles={};
const cast=read('content/sutras/dizang-jing/cast.json').entries;
for(const e of all.filter(e=>!/[\p{L}\p{N}]/u.test(e.text)))if(manifest.silentSegments?.[e.key]?.text!==e.text)errors.push('标点屏静音登记缺失：'+e.key);
for(const e of expected){
 roles[e.speakerId]??={name:cast.find(c=>c.id===e.speakerId)?.name??'旁白',expected:0,available:0,pendingCorrection:0,style:voiceRoles[e.speakerId]?.style};
 const r=roles[e.speakerId];r.expected++;
 const entry=manifest.entries[e.key];if(!entry){missing.push(e);continue;}
 if(entry.chapterId!==e.chapterId||entry.segmentId!==e.segmentId||entry.speakerId!==e.speakerId||entry.text!==e.text||entry.rawTextSha256!==e.rawTextSha256){errors.push('经句、角色或文本不一致：'+e.key);continue;}
 if(!/^\/voices\/[a-z0-9_-]+\/[\w-]+\.mp3$/.test(entry.src)||entry.src.split('/')[2]!==e.speakerId||!fs.existsSync('apps/web/public'+entry.src)||digest('apps/web/public'+entry.src)!==entry.sha256||!(entry.durationMs>150)){errors.push('配音文件校验失败：'+e.key);continue;}
 r.available++;
 const clean=entry.clean;
 if(manifest.clearVariantsComplete&&!clean)errors.push('清晰人声缺失：'+e.key);
 if(clean&&(!/^\/voices\/[a-z0-9_-]+\/[\w-]+\.mp3$/.test(clean.src)||clean.src.split('/')[2]!==e.speakerId||!fs.existsSync('apps/web/public'+clean.src)||digest('apps/web/public'+clean.src)!==clean.sha256||!(clean.durationMs>150)))errors.push('清晰人声校验失败：'+e.key);
 const normalized={...e,...speechInput(e.text)};normalized.speechText=performanceText(normalized);
 const expectedCache=hash(JSON.stringify(speechCachePayload(entry.voiceFingerprint,normalized)));
 const effect=voiceRoles[e.speakerId].sound==='hall'?'scripts/voice-reverb.py':'scripts/voice-clean.py';
 const expectedSuffix=hash(expectedCache+voiceProcessFingerprint(digest(effect),normalized)).slice(0,12)+'.mp3';
 const flow=nameFlowPlan(normalized);
 if(entry.cacheId!==expectedCache||!entry.src.endsWith(expectedSuffix)||flow&&entry.nameFlow?.fingerprint!==flow.fingerprint){r.pendingCorrection++;corrections.push({...e,desiredSpeechText:normalized.speechText,existingSpeechText:entry.speechText??entry.text,pronunciationChanges:normalized.pronunciationChanges});}
 if(entry.nameFlow?.removedMs){try{claritySource(entry);}catch(error){errors.push(error.message);}}
}
for(const key of Object.keys(manifest.entries))if(!keys.has(key))errors.push('配音目录含有过期经句：'+key);
const report={updatedAt:new Date().toISOString(),sourceSegments:all.length,expected:expected.length,available:Object.values(roles).reduce((n,r)=>n+r.available,0),silentSegments:all.length-expected.length,missing:missing.length,pendingCorrection:corrections.length,complete:!missing.length&&!corrections.length&&!errors.length,roles,errors,missingEntries:missing,correctionEntries:corrections,pronunciationRules:pronunciationRules.length};
fs.mkdirSync('work/buddha-voice',{recursive:true});fs.writeFileSync('work/buddha-voice/coverage.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({available:report.available,expected:report.expected,missing:report.missing,pendingCorrection:report.pendingCorrection,silentSegments:report.silentSegments,complete:report.complete,errors},null,2));
if(errors.length)throw Error('配音校验失败，参见 coverage.json');
if(!process.argv.includes('--partial')&&!report.complete)throw Error('全量配音尚未完成；可用 --partial 核验并登记当前已接入音频。');
if(process.argv.includes('--check'))process.exit(0);
const files=[...new Set([file,...Object.values(manifest.entries).flatMap(e=>[e.src,...(e.clean?[e.clean.src]:[])].map(src=>'apps/web/public'+src)),'scripts/voice-reverb.py','scripts/voice-clean.py','scripts/voice-clarity.py','scripts/build-voice-clarity.mjs','scripts/speech-pronunciation.mjs','scripts/speech-names.mjs','scripts/voice-name-flow.py','scripts/voice-name-flow.mjs','scripts/voice-roles.mjs'])];
const registryFile='packages/shared-assets/registry.json',registry=read(registryFile);
const asset={id:'scripture-character-voices-v1',version:1,
 source:`逐句合成《地藏菩萨本愿经》人物对白。当前接入 ${report.available} 段，共需 ${report.expected} 段；${report.pendingCorrection} 段等待按新注音修正。佛陀参考央视电视剧官方发布的八六版《西游记》第四集如来单人对白；旁白与观音已从官方第六集建立参考音色，其余角色采用语音服务预设音色。`,
 license:'参考电视剧及其表演权利归原权利人，本项目未声明取得公开再发布授权。当前仅用于用户本地合成配音；预设音色按语音服务条款使用，经文底本遵循原有许可。',
 url:'https://www.youtube.com/watch?v=85pih3fyrqI',
 creator:'本项目调用 MiniMax 合成，默认使用无额外回声的清晰人声，可切换原轻回声版本；两个版本共用同一原始合成音频和已校对读音',
 artistic:'合成经文朗读；参考影视角色音色，不是历史声音复原。原始参考对白不作为网站资源分发。悲伤与抽泣为人物艺术表演。读音替换仅作用于合成输入，页面经文保持原样。',
 file,files,sha256:Object.fromEntries(files.map(p=>[p,digest(p)])),usedBy:Object.entries(roles).filter(([,r])=>r.available>0).map(([id])=>id),placeholder:false};
const previous=registry.findIndex(a=>a.id===asset.id);if(previous>=0){asset.version=registry[previous].version+(JSON.stringify(registry[previous].sha256)!==JSON.stringify(asset.sha256)?1:0);registry[previous]=asset;}else registry.push(asset);
fs.writeFileSync(registryFile,JSON.stringify(registry,null,2)+'\n');
const pronunciation={version:2,scope:'仅配音输入，不修改经文；佛菩萨完整名号按最长词组定位，保护发音并缩短内部过长空白',sourceUrl:'https://fodizi.net/fojing/23/7169.html',sourceImageCount:83,rules:pronunciationRules,sacredNames};
fs.writeFileSync('docs/SPEECH_PRONUNCIATION.json',JSON.stringify(pronunciation,null,2)+'\n');
