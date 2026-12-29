import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const folder='work/headphone-space';fs.mkdirSync(folder,{recursive:true});
const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN'});
const page=await context.newPage(),errors=[],failures=[],report={checks:[],errors,failures};
page.setDefaultTimeout(45000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failures.push(r.url());});
const check=label=>{report.checks.push(label);console.log(label);};
const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
try{
 // Exercise the very same route implementation with real browser HRTF rendering.
 await page.goto(base+'voices/ceremony/manifest.json');
 report.signal=await page.evaluate(async()=>{
  const {HeadphoneSpace}=await import('/src/headphone-space.ts');
  const render=async(forward,enabled)=>{
   const ctx=new OfflineAudioContext(2,48000,24000),space=new HeadphoneSpace();
   space.bind(()=>({sceneId:'probe',position:[0,0,0],forward,up:[0,1,0],speakers:{voice:[-30,0,-20]}}));space.setEnabled(enabled);
   const source=ctx.createBufferSource(),buffer=ctx.createBuffer(1,48000,24000),data=buffer.getChannelData(0);let seed=17;
   for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/4294967296*2-1)*.15;}
   source.buffer=buffer;const route=space.createRoute(ctx,source,ctx.destination,{kind:'speaker',id:'voice'});source.start();
   const output=await ctx.startRendering(),left=output.getChannelData(0),right=output.getChannelData(1);let l=0,r=0,d=0,peak=0;
   for(let i=4800;i<left.length;i++){l+=left[i]**2;r+=right[i]**2;d+=(left[i]-right[i])**2;peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));}
   route.dispose();return {leftRms:Math.sqrt(l/43200),rightRms:Math.sqrt(r/43200),difference:Math.sqrt(d/43200),peak};
  };
  return {left:await render([0,0,-1],true),turned:await render([0,0,1],true),bypass:await render([0,0,-1],false)};
 });
 assert(report.signal.left.leftRms>report.signal.left.rightRms*1.2);
 assert(report.signal.turned.rightRms>report.signal.turned.leftRms*1.2);
 assert(report.signal.left.difference>.01);assert(report.signal.bypass.difference<1e-7);
 assert(Object.values(report.signal).every(s=>Number.isFinite(s.peak)&&s.peak<1));
 check('真实双耳渲染：左侧声源左耳更强，转身后右耳更强，关闭恢复相同双声道且无削波');
 // Reset the probe preference before entering the real app.
 await page.evaluate(()=>localStorage.removeItem('buddha-world:spatial:v1'));
 await page.goto(base+'?法会=地藏经&品=1&句=16&验收=1');await page.waitForSelector('#app[data-ready="true"]');
 assert.equal((await state()).headphone.enabled,true);assert.equal((await state()).headphone.routes.length,0);
 await page.locator('#sound').click();await page.waitForFunction(()=>window.__buddhaReview.getState().voice.status==='playing');
 let s=await state();const actor=s.headphone.routes.find(r=>r.kind==='speaker');assert.equal(actor.id,'shakyamuni');assert.equal(actor.panning,'HRTF');assert(actor.active);assert(actor.positions[0].every(Number.isFinite));
 const before=s.headphone.listener.forward;await page.evaluate(()=>window.__buddhaReview.view(.9,1.2,62));
 await page.waitForFunction(before=>{const now=window.__buddhaReview.getState().headphone.listener.forward;return now.some((v,i)=>Math.abs(v-before[i])>.1);},before);
 s=await state();assert(s.headphone.listener.position.every((v,i)=>Math.abs(v-s.camera[i]*.1)<.1));report.speaker=s.headphone;
 check('默认开启但不自动播放；佛陀配音使用人物位置，环顾和移动同步更新听者');
 await page.locator('#settings').click();assert.equal(await page.locator('#headphone-setting').getAttribute('aria-checked'),'true');
 await page.locator('#headphone-setting').click();await page.waitForTimeout(400);s=await state();assert.equal(s.headphone.enabled,false);assert.equal(s.voice.enabled,true);assert(s.headphone.routes.every(r=>r.dryGain>.98&&r.spatialGain<.02));
 await page.screenshot({path:folder+'/空间音效设置-桌面.png'});await page.locator('#close-panel').click();
 await page.reload();await page.waitForSelector('#app[data-ready="true"]');assert.equal((await state()).headphone.enabled,false);assert.equal((await state()).ceremony.phase,'entry');
 await page.locator('#ceremony-settings').click();await page.locator('#headphone-setting').click();await page.locator('#close-panel').click();
 check('开关平滑回到普通立体声，刷新记住设置并仍回入席');
 await page.evaluate(()=>{window.__spatialWelcome=[];window.__spatialTimer=setInterval(()=>{const s=window.__buddhaReview.getState();window.__spatialWelcome.push({step:s.ceremony.step,arrival:s.ceremony.arrival,headphone:s.headphone});},100);});
 await page.locator('#ceremony-start').click();await page.waitForFunction(()=>window.__spatialWelcome.some(s=>s.headphone.routes.some(r=>r.kind==='crowd'&&r.active)));
 await page.waitForFunction(()=>window.__spatialWelcome.some(s=>s.step==='welcome-c'&&s.headphone.routes.some(r=>r.id==='welcome-c'&&r.active)));
 await page.evaluate(()=>clearInterval(window.__spatialTimer));const welcomes=await page.evaluate(()=>window.__spatialWelcome);report.welcomes=welcomes.filter((_,i)=>i%5===0);
 const points=['welcome-a','welcome-b','welcome-c'].map(id=>welcomes.find(s=>s.headphone.routes.some(r=>r.id===id&&r.active))?.headphone.routes.find(r=>r.id===id)?.positions[0]);
 assert(points.every(Boolean));assert.equal(new Set(points.map(p=>JSON.stringify(p))).size,3);
 const gathering=welcomes.find(s=>s.headphone.routes.some(r=>r.kind==='crowd'));assert.equal(gathering.headphone.routes.find(r=>r.kind==='crowd').positions.length,4);
 assert(welcomes.some(s=>s.arrival.progress===1&&s.arrival.stage==='silent'&&!s.headphone.routes.some(r=>r.kind==='crowd')));
 assert(welcomes.some(s=>s.headphone.routes.filter(r=>r.kind==='ambient'&&r.active).length===2));
 await page.locator('#ceremony-pause').click();await page.waitForTimeout(600);assert((await state()).headphone.routes.every(r=>!r.active));
 check('三段迎请来自三个方位，人群四方围绕，背景分层环绕；坐稳及暂停释放人群与背景声源');
 await page.locator('#ceremony-exit').click();await page.evaluate(()=>window.__buddhaReview.go(89));await page.locator('#voice-replay').click();
 await page.waitForFunction(()=>{const s=window.__buddhaReview.getState();return s.voice.status==='playing'&&s.headphone.sceneId==='sea';});
 s=await state();assert.equal(s.speakerId,'wudu');assert.equal(s.headphone.routes.find(r=>r.kind==='speaker').id,s.speakerId);assert(s.headphone.routes.find(r=>r.kind==='speaker').positions[0].every(Number.isFinite));
 await page.screenshot({path:folder+'/故事人物空间配音.png'});check('切入业海故事后重新定位当前人物，没有沿用法会声源');
 await page.locator('#sound').click();
 const mobile=await browser.newContext({viewport:{width:390,height:844},locale:'zh-CN'}),mp=await mobile.newPage();mp.setDefaultTimeout(45000);mp.on('pageerror',e=>errors.push(e.message));
 await mp.goto(base+'?法会=地藏经&品=1&句=16');await mp.waitForSelector('#app[data-ready="true"]');await mp.locator('#settings').click();
 assert.equal(await mp.locator('#headphone-setting').getAttribute('aria-checked'),'true');assert.equal(await mp.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await mp.screenshot({path:folder+'/空间音效设置-手机.png'});await mp.locator('#close-panel').click();await mp.locator('#sound').click();
 await mp.waitForFunction(()=>window.__buddhaReview.getState().voice.status==='playing');assert.equal((await mp.evaluate(()=>window.__buddhaReview.getState())).headphone.routes.find(r=>r.kind==='speaker').panning,'HRTF');
 check('窄屏设置可操作、无横向溢出，点击可启动空间配音');await mobile.close();
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);console.error(error);process.exitCode=1;}
finally{fs.writeFileSync(folder+'/browser-report.json',JSON.stringify(report,null,2)+'\n');await browser.close();}
