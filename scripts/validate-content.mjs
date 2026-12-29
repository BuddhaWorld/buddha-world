import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const base='content/sutras/dizang-jing/chapters/01-daolitian/';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const result=spawnSync('python3',['scripts/import-scripture.py','--check'],{encoding:'utf8'});
assert.equal(result.status,0,result.stderr||result.stdout);
const chapter=read(base+'scripture.json');
assert.equal(chapter.source.sha256,hash(base+'source/T13n0412.xml'),'底本变更后尚未重新导入');
const ids=new Set();
for(const seg of chapter.segments){assert(!ids.has(seg.id),'重复经句标识');ids.add(seg.id);const p=chapter.paragraphs.find(p=>p.id===seg.paragraphId);assert(p,'段落不存在');assert.equal(p.text.slice(seg.start,seg.end),seg.text,'原文被改写');assert(!/[A-Za-z]/.test(seg.text),'经文含有英文');assert(chapter.sentences.some(s=>s.id===seg.sentenceId),'原句不存在');}
assert.equal(chapter.segments.map(s=>s.text).join(''),chapter.paragraphs.map(p=>p.text).join(''),'原文覆盖或顺序不一致');
assert.equal(chapter.paragraphs.map(p=>p.text).join('\n')+'\n',readFileSync(base+'source/chapter.txt','utf8'));
assert.equal(chapter.sections.length,10);assert(!chapter.segments.some(s=>s.text.includes('光目')),'第一品不可混入光目女故事');
const report={status:'通过',sourceSha256:chapter.source.sha256,scriptureSha256:hash(base+'scripture.json'),paragraphs:chapter.paragraphs.length,sentences:chapter.sentences.length,screens:chapter.segments.length,sourceCoverage:'完整逐字覆盖',englishMatches:0};
writeFileSync(base+'review/content-validation.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
