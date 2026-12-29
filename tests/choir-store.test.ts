import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {choirStore,choirMiddleware,inspectWave,CONSENT_VERSION,MAX_BYTES} from '../scripts/choir-store.mjs';
import {curateMix} from '../scripts/choir-curate.mjs';
function wave(seconds=1,silent=false){const b=Buffer.alloc(44+32000*seconds);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);for(let i=0;i<16000*seconds;i++)b.writeInt16LE(silent?0:Math.round(Math.sin(i*.09)*4000),44+i*2);return b;}
const setup=async(t)=>{const dir=await fs.mkdtemp(path.join(tmpdir(),'choir-test-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return {dir,store:choirStore(dir)};};
const options=()=>({piece:'opening',consentVersion:CONSENT_VERSION,id:randomUUID(),token:randomBytes(32).toString('hex')});
test('录音校验拒绝静音、超长、破损与未授权文件',async t=>{
 const {store}=await setup(t);assert.equal(inspectWave(wave()).durationMs,1000);
 assert.throws(()=>inspectWave(wave(1,true)),/未检测到声音/);assert.throws(()=>inspectWave(wave(.25)),/半秒/);assert.throws(()=>inspectWave(wave(181)),/三分钟/);
 assert.throws(()=>inspectWave(wave().subarray(0,100)),/不完整/);
 await assert.rejects(store.submit(wave(),{...options(),consentVersion:'no'}),/同意/);
 await assert.rejects(store.submit(Buffer.alloc(MAX_BYTES+1),options()),/过大/);
});
test('凭证在上传前生成，丢失响应与并行重试不会重复保存',async t=>{
 const {dir,store}=await setup(t),o=options();const [a,b]=await Promise.all([store.submit(wave(),o),store.submit(wave(),o)]);
 assert.equal(a.id,b.id);assert.equal(a.token,o.token);assert.equal((await fs.readdir(dir)).filter(n=>n.endsWith('.wav')).length,1);
 assert.equal((await fs.stat(path.join(dir,a.id+'.wav'))).mode&0o777,0o600);
 await assert.rejects(store.status(a.id,'0'.repeat(64)),/凭证/);
 await assert.rejects(store.submit(wave(),{...o,token:'0'.repeat(64)}),/凭证/);
 await assert.rejects(store.submit(wave(2),o),/不一致/);
 await store.withdraw(a.id,a.token);assert.equal((await store.status(a.id,a.token)).status,'withdrawn');
 await assert.rejects(store.submit(wave(),o),/已撤回/);await assert.rejects(fs.access(path.join(dir,a.id+'.wav')));
});
test('真人与作者录音整理后可播放，撤回立即停止相关合声',async t=>{
 const {dir,store}=await setup(t),a=await store.submit(wave(),options()),b=await store.submit(wave(),{...options(),role:'author'});
 await curateMix(dir,'opening',[a.id,b.id],{durationMs:1000});
 assert.deepEqual((await store.mixes()).map(m=>[m.people,m.authorIncluded]),[[2,true]]);assert.equal((await store.status(a.id,a.token)).status,'included');assert(inspectWave(await store.mix('opening')).durationMs>=900);
 const pending=await store.submit(wave(),options());await store.withdraw(pending.id,pending.token);assert.equal((await store.mixes()).length,1,'撤回未收录录音不影响现有合声');
 await store.withdraw(a.id,a.token);assert.deepEqual(await store.mixes(),[]);await assert.rejects(store.mix('opening'),/未找到/);assert.equal((await store.status(b.id,b.token)).status,'pending');
 await assert.rejects(curateMix(dir,'opening',[a.id],{durationMs:1000}),/已撤回/);
});
test('本地接口拦截跨站提交，不公开原始文件或管理令牌',async t=>{
 const {dir}=await setup(t),middleware=choirMiddleware(dir),server=createServer((req,res)=>middleware(req,res,()=>{res.statusCode=404;res.end();}));
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise<void>(r=>server.close(()=>r())));
 const base='http://127.0.0.1:'+server.address().port,headers={'Content-Type':'audio/wav','X-Choir-Consent':CONSENT_VERSION,'X-Choir-Piece':'opening'},o=options();
 assert.equal((await fetch(base+'/api/choir/contributions',{method:'POST',headers:{...headers,Origin:'https://example.com'},body:wave()})).status,403);
 const response=await fetch(base+'/api/choir/contributions',{method:'POST',headers:{...headers,'X-Choir-Id':o.id,'X-Choir-Token':o.token},body:wave()});assert.equal(response.status,201);const receipt=await response.json();
 const publicState=await(await fetch(base+'/api/choir/status')).text();assert(!publicState.includes(receipt.token));assert(!publicState.includes(receipt.id));
 assert.equal((await fetch(base+'/api/choir/contributions/'+receipt.id)).status,400);
 assert.equal((await fetch(base+'/.local-data/choir/'+receipt.id+'.wav')).status,404);
 assert.equal((await fetch(base+'/api/choir/contributions/'+receipt.id,{method:'DELETE',headers:{Authorization:'Bearer '+receipt.token}})).status,200);
});
