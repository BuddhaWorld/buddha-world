import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createServer,request as httpRequest} from 'node:http';
import {choirStore,choirMiddleware,CONSENT_VERSION,inspectWave} from '../scripts/choir-store.mjs';
import {choirAdmin,choirAdminMiddleware} from '../scripts/choir-admin.mjs';
import {prepareMix,publishDraft} from '../scripts/choir-curate.mjs';
import {localChoirAccess} from '../scripts/choir-library.mjs';
import {testWave} from './helpers/choir-wave.mjs';
const setup=async t=>{const dir=await fs.mkdtemp(path.join(tmpdir(),'choir-admin-test-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return {dir,store:choirStore(dir),admin:choirAdmin(dir)};};
const opts={piece:'opening',consentVersion:CONSENT_VERSION};

test('管理页识别既有录音、试听与本人标记，不泄漏上传凭证',async t=>{
 const {dir,store,admin}=await setup(t),receipt=await store.submit(testWave(),opts),library=await admin.library();
 assert.equal(library.records[0].id,receipt.id);assert.equal(library.records[0].status,'pending');assert.equal(library.records[0].consented,true);
 assert.equal(inspectWave(await admin.recording(receipt.id)).durationMs,1000);
 const raw=JSON.parse(await fs.readFile(path.join(dir,receipt.id+'.json'),'utf8'));
 assert(!JSON.stringify(library).includes(receipt.token));assert(!JSON.stringify(library).includes(raw.tokenHash));
 await assert.rejects(admin.setRole(receipt.id,'author',false),/确认/);
 await admin.setRole(receipt.id,'author',true);assert.equal((await admin.library()).records[0].role,'author');
 assert.equal((await store.status(receipt.id,receipt.token)).status,'pending','作者标记不能代替发布');
 await store.withdraw(receipt.id,receipt.token);await assert.rejects(admin.recording(receipt.id),/撤回/);
 assert.equal((await admin.library()).records[0].status,'withdrawn');
 await assert.rejects(admin.setRole(receipt.id,'author',true),/撤回/);
});
test('试听稿与正在使用的合声分离，替换和暂停使用保留原音',async t=>{
 const {dir,store,admin}=await setup(t),a=await store.submit(testWave(),opts),b=await store.submit(testWave(1,330),opts);
 const first=await prepareMix(dir,'opening',[a.id],{durationMs:1000});assert.deepEqual(await store.mixes(),[]);
 assert.equal((await admin.library()).drafts[0].published,false);
 await admin.publish(first.id);const firstHash=inspectWave(await store.mix('opening')).sha256;
 const next=await prepareMix(dir,'opening',[a.id,b.id],{durationMs:1000});assert.equal(inspectWave(await store.mix('opening')).sha256,firstHash,'生成试听稿不影响当前法会');
 await admin.setRole(b.id,'author',true);await admin.publish(next.id);
 assert.equal((await store.mixes())[0].people,2);assert.equal((await store.mixes())[0].authorIncluded,true);
 assert.equal((await store.status(b.id,b.token)).status,'included');
 const list=await admin.library();assert.equal(list.drafts.filter(d=>d.published).length,1);assert(list.drafts.find(d=>d.id===next.id).authorIncluded);
 await admin.unpublish('opening');assert.deepEqual(await store.mixes(),[]);assert.equal((await admin.library()).drafts.length,2);
 assert.equal((await store.status(a.id,a.token)).status,'pending');assert.equal((await admin.recording(a.id)).length,testWave().length);
});
test('撤回停止原音、试听稿与已发布合声；失败发布不覆盖有效版本',async t=>{
 const {dir,store,admin}=await setup(t),a=await store.submit(testWave(),opts),b=await store.submit(testWave(),opts);
 const first=await prepareMix(dir,'opening',[a.id],{durationMs:1000}),second=await prepareMix(dir,'opening',[b.id],{durationMs:1000});await publishDraft(dir,first.id);
 await store.withdraw(b.id,b.token);await assert.rejects(admin.publish(second.id),/撤回/);await assert.rejects(admin.draft(second.id),/撤回/);
 assert.equal((await store.mixes())[0].people,1);assert.equal((await admin.library()).drafts.find(d=>d.id===second.id).available,false);
 await store.withdraw(a.id,a.token);assert.deepEqual(await store.mixes(),[]);await assert.rejects(store.mix('opening'),/未找到/);
 const c=await store.submit(testWave(),opts),tampered=await prepareMix(dir,'opening',[c.id],{durationMs:1000});
 await fs.writeFile(path.join(dir,'drafts',tampered.id+'.wav'),testWave(1,440));await assert.rejects(admin.publish(tampered.id),/已变化/);assert.deepEqual(await store.mixes(),[]);
});
test('并发发布保留不同段落，发布与撤回交错不会重新启用撤回音源',async t=>{
 const {dir,store,admin}=await setup(t),a=await store.submit(testWave(),opts),b=await store.submit(testWave(),{...opts,piece:'dedication'});
 const one=await prepareMix(dir,'opening',[a.id],{durationMs:1000}),two=await prepareMix(dir,'dedication',[b.id],{durationMs:1000});
 await Promise.all([admin.publish(one.id),admin.publish(two.id)]);assert.equal((await store.mixes()).length,2);
 await Promise.allSettled([admin.publish(one.id),store.withdraw(a.id,a.token)]);assert.deepEqual((await store.mixes()).map(m=>m.piece),['dedication']);
});
test('本机管理接口限制来源，生成任务可查询，发布要求明确确认',async t=>{
 const {dir,store}=await setup(t),admin=choirAdminMiddleware(dir),publicApi=choirMiddleware(dir);
 const server=createServer((req,res)=>admin(req,res,()=>publicApi(req,res,()=>{res.statusCode=404;res.end();})));
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise<void>(r=>server.close(()=>r())));
 const base='http://127.0.0.1:'+server.address().port,headers={'Content-Type':'application/json','X-Choir-Admin':'1'};
 assert(localChoirAccess({socket:{remoteAddress:'192.168.1.2'},headers:{host:'localhost'},method:'GET'},true));
 for(const extra of [{Origin:'https://example.com'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Site':'same-site'}])assert.equal((await fetch(base+'/api/choir/admin/library',{headers:extra})).status,403,JSON.stringify(extra));
 assert.equal((await fetch(base+'/api/choir/admin/drafts',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal(await new Promise<number>((resolve,reject)=>{const req=httpRequest(base+'/api/choir/admin/library',{headers:{host:'example.com'}},res=>{res.resume();resolve(res.statusCode!);});req.on('error',reject);req.end();}),403);
 const receipt=await store.submit(testWave(10),opts);
 const request={method:'POST',headers,body:JSON.stringify({piece:'opening',ids:[receipt.id]})};
 const concurrent=await Promise.all([fetch(base+'/api/choir/admin/drafts',request),fetch(base+'/api/choir/admin/drafts',request)]);assert.deepEqual(concurrent.map(r=>r.status).sort(),[202,409]);
 let library;for(let i=0;i<100;i++){library=await(await fetch(base+'/api/choir/admin/library')).json();if(library.job.status!=='processing')break;await new Promise(r=>setTimeout(r,50));}
 assert.equal(library.job.status,'ready');assert.deepEqual(await store.mixes(),[]);assert.equal(library.drafts.length,1);
 const id=library.drafts[0].id,publish=base+'/api/choir/admin/drafts/'+id+'/publish';
 assert.equal((await fetch(publish,{method:'POST',headers,body:'{}'})).status,400);
 const audio=await fetch(base+'/api/choir/admin/recordings/'+receipt.id+'/audio?download=1');assert.equal(audio.status,200);assert.match(audio.headers.get('content-disposition'),/attachment/);assert.equal(audio.headers.get('cross-origin-resource-policy'),'same-origin');assert.equal(audio.headers.get('cache-control'),'no-store');
 assert.equal((await fetch(publish,{method:'POST',headers,body:JSON.stringify({auditioned:true})})).status,200);
 assert.equal((await store.status(receipt.id,receipt.token)).status,'included');
 await store.withdraw(receipt.id,receipt.token);assert.equal((await fetch(base+'/api/choir/admin/drafts/'+id+'/audio')).status,400);
});

test('作者领诵稿包含一条合成伴诵，撤回后整段停止提供',async t=>{
 const {dir,store,admin}=await setup(t),a=await store.submit(testWave(10),opts);
 await assert.rejects(prepareMix(dir,'opening',[a.id],{includeGuide:true}),/作者/);
 await admin.setRole(a.id,'author',true);const draft=await prepareMix(dir,'opening',[a.id],{includeGuide:true});
 assert.equal(draft.renderMode,'author-duet');assert.equal(draft.people,1);assert.equal(draft.authorIncluded,true);
 await admin.publish(draft.id);const current=(await store.mixes())[0];assert.equal(current.renderMode,'author-duet');assert.equal(current.people,1);assert(inspectWave(await store.mix('opening')).durationMs>9000);
 await store.withdraw(a.id,a.token);assert.deepEqual(await store.mixes(),[]);await assert.rejects(admin.draft(draft.id),/撤回/);
});
