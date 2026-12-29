import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const out='work/buddha-voice/browser';fs.mkdirSync(out,{recursive:true});
const chapter1=JSON.parse(fs.readFileSync('content/sutras/dizang-jing/chapters/01-daolitian/scripture.json','utf8'));
const chapter2=JSON.parse(fs.readFileSync('content/sutras/dizang-jing/chapters/02/scripture.json','utf8'));
const sample=chapter2.segments.findIndex(s=>s.text.includes('吾助汝喜'));
const buddhas=chapter1.segments.flatMap((s,i)=>s.speakerId==='shakyamuni'?[i]:[]);
const url=base+`?法会=地藏经&品=2&句=${sample+1}&定帧=1`;
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN'});
const page=await context.newPage();const errors=[],requests=[],checks=[];let injectingFailure=false;
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&!injectingFailure)errors.push(m.text());});
page.on('response',r=>{if(r.url().includes('/voices/'))requests.push({status:r.status(),path:new URL(r.url()).pathname,injected:injectingFailure});});
const state=()=>page.evaluate(()=>window.__buddhaReview.getState().voice);
const ready=async()=>{await page.waitForSelector('#app[data-ready="true"]',{timeout:45000});await page.waitForFunction(()=>window.__buddhaReview.getState().voice.available);};
const playing=()=>page.waitForFunction(()=>{const v=window.__buddhaReview.getState().voice;return v.status==='playing'&&v.elapsedSeconds>.25;});
const screenshot=name=>page.screenshot({path:`${out}/${name}.png`});
const voiceManifest=JSON.parse(fs.readFileSync('apps/web/public/voices/manifest.json'));
const allChapters=fs.readdirSync('content/sutras/dizang-jing/chapters').filter(d=>fs.existsSync(`content/sutras/dizang-jing/chapters/${d}/scripture.json`)).map(d=>JSON.parse(fs.readFileSync(`content/sutras/dizang-jing/chapters/${d}/scripture.json`)));
const report={checks,errors,requests,pendingRoles:[]};
try{
 await page.goto(url);await ready();assert.equal((await state()).enabled,false);assert.equal((await state()).elapsedSeconds,0);checks.push('进入页面保持静音');
 await page.locator('#sound').click();await playing();assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');checks.push('用户点击后实际解码并播放经文音频');
 await page.waitForFunction(()=>window.__buddhaReview.getState().voice.elapsedSeconds>1.2);await page.locator('#voice-replay').click();assert((await state()).elapsedSeconds<1);await playing();checks.push('重听从本句开头播放');
 await screenshot('佛陀配音-桌面');
 const before=(await state()).elapsedSeconds;await page.locator('#settings').click();await page.locator('#large-setting').click();await page.locator('#close-panel').click();assert((await state()).elapsedSeconds>=before);checks.push('阅读设置更新不重启同一句配音');
 await page.evaluate(indices=>{window.__buddhaReview.chapter(1);for(const i of indices)window.__buddhaReview.go(i);},buddhas.slice(0,4));await playing();assert.equal((await state()).key,`${chapter1.id}/${chapter1.segments[buddhas[3]].id}`);checks.push('快速换句只保留最后一句');
 for(const role of Object.keys(voiceManifest.roles)){
  const saved=Object.values(voiceManifest.entries).find(e=>e.speakerId===role);
  if(!saved){report.pendingRoles.push(role);continue;}
  const c=allChapters.find(c=>c.id===saved.chapterId),index=c.segments.findIndex(s=>s.id===saved.segmentId);
  await page.evaluate(({number,index})=>{window.__buddhaReview.chapter(number);window.__buddhaReview.go(index);},{number:Number(c.id.split('-')[1]),index});await playing();
  assert.equal((await state()).key,`${saved.chapterId}/${saved.segmentId}`);assert(requests.some(r=>r.path===(saved.clean?.src??saved.src)&&[200,206].includes(r.status)));checks.push(`${role} 实际播放对应经句音频，旧人物配音停止`);
 }
 if(voiceManifest.complete)assert.deepEqual(report.pendingRoles,[],'完整配音必须覆盖每个已登记角色');
 const unavailable=chapter1.segments.findIndex(s=>!voiceManifest.entries[`${chapter1.id}/${s.id}`]);
 assert(unavailable>=0);await page.evaluate(index=>{window.__buddhaReview.chapter(1);window.__buddhaReview.go(index);},unavailable);assert.equal((await state()).status,'unavailable');assert.equal((await state()).elapsedSeconds,0);assert.equal(await page.locator('#voice-replay').isVisible(),false);checks.push('未完成或纯标点经句保持静音');
 await page.evaluate(i=>window.__buddhaReview.go(i),buddhas[0]);await playing();await page.locator('#sound').click();assert.equal((await state()).status,'off');assert.equal((await state()).elapsedSeconds,0);checks.push('声音关闭立即停止播放');
 await page.goto(url);await ready();assert.equal((await state()).enabled,false);checks.push('重新进入不会擅自自动播放');
 injectingFailure=true;await page.route('**/voices/shakyamuni/*.mp3',route=>route.fulfill({status:404,headers:{'cache-control':'no-store'},body:''}));await page.locator('#voice-replay').click();await page.waitForFunction(()=>window.__buddhaReview.getState().voice.status==='error');assert(await page.locator('#toast').innerText().then(t=>t.includes('重听')));checks.push('音频缺失时显示可重试提示');
 await page.unroute('**/voices/shakyamuni/*.mp3');await page.locator('#voice-replay').click();await playing();injectingFailure=false;checks.push('加载失败后重听可恢复');
 for(const [width,height] of [[390,844],[320,640]]){
  await page.setViewportSize({width,height});await page.goto(url);await ready();await page.locator('#voice-replay').click();await playing();
  const bounds=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,buttons:['#voice-replay','#previous','#next'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {selector,x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};}),width:innerWidth,height:innerHeight}));
  assert.equal(bounds.overflow,false);for(const b of bounds.buttons){assert(b.x>=0&&b.right<=bounds.width&&b.y>=0&&b.bottom<=bounds.height,`控件越界：${b.selector}`);}
  await screenshot(`佛陀配音-${width}窄屏`);checks.push(`${width}宽度可播放、可重听、控件不越界`);
 }
 const ui=await page.evaluate(()=>[document.body.innerText,...Array.from(document.querySelectorAll('[aria-label],[title]')).flatMap(e=>[e.getAttribute('aria-label')??'',e.getAttribute('title')??''])]);assert.equal(ui.some(s=>/[A-Za-z]/.test(s)),false);checks.push('可见及辅助阅读文字全部中文');
 assert.deepEqual(errors,[]);assert(requests.some(r=>[200,206].includes(r.status)&&r.path.endsWith('.mp3')));assert.equal(requests.some(r=>r.status>=400&&!r.injected),false);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);throw error;}
finally{fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await browser.close();}
