import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createServer} from 'node:http';
import {voiceAssetMiddleware} from '../scripts/voice-assets-preview.mjs';

test('本地构建目录缺失时仍能读取完整音频、字节范围和最新目录',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'voice-preview-'));fs.mkdirSync(path.join(dir,'voices/narrator'),{recursive:true});
 const bytes=Buffer.from('0123456789');fs.writeFileSync(path.join(dir,'voices/narrator/line.mp3'),bytes);fs.writeFileSync(path.join(dir,'voices/manifest.json'),JSON.stringify({version:1}));
 const middleware=voiceAssetMiddleware(dir);const server=createServer((req,res)=>middleware(req,res,()=>{res.statusCode=404;res.end('missing');}));
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));fs.rmSync(dir,{recursive:true,force:true});});
 const base=`http://127.0.0.1:${(server.address() as {port:number}).port}`;
 const full=await fetch(base+'/voices/narrator/line.mp3');assert.equal(full.headers.get('content-type'),'audio/mpeg');assert.deepEqual(Buffer.from(await full.arrayBuffer()),bytes);
 for(const [range,expected,contentRange] of [['bytes=2-5','2345','bytes 2-5/10'],['bytes=7-','789','bytes 7-9/10'],['bytes=-2','89','bytes 8-9/10']]){const r=await fetch(base+'/voices/narrator/line.mp3',{headers:{Range:range}});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),contentRange);assert.equal(await r.text(),expected);}
 const head=await fetch(base+'/voices/narrator/line.mp3',{method:'HEAD'});assert.equal(head.headers.get('content-length'),'10');assert.equal(await head.text(),'');
 const invalid=await fetch(base+'/voices/narrator/line.mp3',{headers:{Range:'bytes=100-'}});assert.equal(invalid.status,416);assert.equal(invalid.headers.get('content-range'),'bytes */10');
 for(const p of ['/voices/narrator/missing.mp3','/voices/%2e%2e%2f.env.local','/.env.local'])assert.equal((await fetch(base+p)).status,404);
 fs.writeFileSync(path.join(dir,'voices/manifest-new.json'),JSON.stringify({version:2}));fs.renameSync(path.join(dir,'voices/manifest-new.json'),path.join(dir,'voices/manifest.json'));
 const index=await fetch(base+'/voices/manifest.json');assert.equal(index.headers.get('cache-control'),'no-store');assert.equal((await index.json()).version,2);
});
