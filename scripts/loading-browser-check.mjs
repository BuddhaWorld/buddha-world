import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const output='work/optimization-20261212';mkdirSync(output,{recursive:true});
const chapter=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/01-daolitian/scripture.json','utf8'));
const home=chapter.sections.find(s=>s.sceneId==='home').startIndex;
const longest=chapter.segments.reduce((a,s,i)=>s.text.length>chapter.segments[a].text.length?i:a,0);
const report={checks:[],layouts:[],errors:[]};
const browser=await chromium.launch({channel:'chrome',headless:true});
const check=message=>{report.checks.push(message);console.log(message);};
const ready=page=>page.waitForFunction(()=>window.__buddhaReview?.getState().artReady,{timeout:30000});
const state=page=>page.evaluate(()=>window.__buddhaReview.getState());
const shot=async(page,name)=>{await ready(page);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:output+'/'+name+'.png'});};
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN'}),page=await context.newPage();
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',message=>{if(message.type()==='error'&&!message.text().includes('Failed to load resource'))report.errors.push(message.text());});
 await page.addInitScript(()=>performance.setResourceTimingBufferSize(5000));
 const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
 let blocked=true;
 await page.route('**/home-environment-v2.webp',async route=>{if(blocked){await new Promise(r=>setTimeout(r,800));await route.abort();}else await route.continue();});
 await page.goto(base+'?法会=地藏经&句=1&品=1&定帧=1',{waitUntil:'domcontentloaded'});await ready(page);
 report.desktop={readyMs:await page.evaluate(()=>performance.now()),resources:await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,bytes:r.encodedBodySize})))};
 report.desktop.bytes=report.desktop.resources.reduce((sum,r)=>sum+r.bytes,0);
 assert(report.desktop.bytes<40*1024*1024);
 assert(!report.desktop.resources.some(r=>/home-environment|sea-environment|buddha-4|ghosts-/.test(r.path)));
 assert.equal((await state(page)).artFailed,false);check('首屏小于四十兆，不请求未到访的故事背景与人物');
 await shot(page,'天宫优化后');await page.locator('#enter-ceremony').click();await shot(page,'入席白雾保留');await page.locator('#ceremony-exit').click();
 await page.evaluate(i=>window.__buddhaReview.go(i),home);await page.evaluate(()=>window.__buddhaReview.go(0));
 await page.waitForTimeout(1200);assert.equal((await state(page)).sceneId,'heaven');assert.equal((await state(page)).artFailed,false);
 check('旧场景迟到的失败不会覆盖当前场景状态');
 await page.evaluate(i=>window.__buddhaReview.go(i),home);await ready(page);assert.equal((await state(page)).artFailed,true);
 assert.equal(await page.locator('#scene-error').isVisible(),false);assert(await page.locator('#scene-retry').isVisible());
 await page.locator('#next').click();assert.equal((await state(page)).index,home+1);const before=(await state(page)).index;
 blocked=false;await page.locator('#scene-retry').click();await page.waitForFunction(()=>window.__buddhaReview.getState().artReady&&!window.__buddhaReview.getState().artFailed);
 assert.equal((await state(page)).index,before);await shot(page,'居舍局部恢复');check('背景失败仍能翻句，局部重试恢复且保留经文进度');
 await context.close();

 const failedContext=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN'}),failedPage=await failedContext.newPage();
 let failPortrait=true;
 await failedPage.route('**/shakyamuni.webp',r=>failPortrait?r.abort():r.continue());
 await failedPage.goto(base+'?法会=地藏经&句=1&品=1',{waitUntil:'domcontentloaded'});await ready(failedPage);
 assert.equal((await state(failedPage)).artFailed,true);assert(await failedPage.locator('#next').isEnabled());await failedPage.locator('#next').click();
 failPortrait=false;await failedPage.locator('#scene-retry').click();await failedPage.waitForFunction(()=>window.__buddhaReview.getState().artReady&&!window.__buddhaReview.getState().artFailed);
 assert.equal((await state(failedPage)).index,1);check('当前主像失败也不遮挡经文，重试不刷新或丢失位置');await failedContext.close();

 const mobileContext=await browser.newContext({viewport:{width:390,height:844},locale:'zh-CN',isMobile:true,hasTouch:true}),mobile=await mobileContext.newPage();
 mobile.on('pageerror',e=>report.errors.push(e.message));await mobile.addInitScript(()=>performance.setResourceTimingBufferSize(5000));
 await mobile.goto(base+'?法会=地藏经&句=1&品=1&定帧=1',{waitUntil:'domcontentloaded'});await ready(mobile);
 report.mobile=await mobile.evaluate(()=>({bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0),compact:performance.getEntriesByType('resource').filter(r=>r.name.includes('/runtime-textures/compact/')).length,normalMeaning:parseFloat(getComputedStyle(document.querySelector('#plain-meaning')).fontSize)}));
 assert(report.mobile.bytes<25*1024*1024);assert(report.mobile.compact>0);
 await mobile.locator('#settings').click();await mobile.locator('#large-setting').click();await mobile.locator('#close-panel').click();await mobile.evaluate(i=>window.__buddhaReview.go(i),longest);await ready(mobile);
 report.mobile.largeMeaning=await mobile.locator('#plain-meaning').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));
 assert(report.mobile.largeMeaning>report.mobile.normalMeaning*1.1);assert(report.mobile.largeMeaning>=16);
 await mobile.locator('#verse-expand').click();assert.equal(await mobile.locator('#full-verse').textContent(),await mobile.locator('#verse').textContent());
 await shot(mobile,'手机展开经句');await mobile.locator('#close-panel').click();await shot(mobile,'手机大字优化后');
 const targets=await mobile.locator('.tools .tool,.help,.voice-replay,.reading-controls button:not([hidden]),.movement summary').evaluateAll(elements=>elements.map(e=>{const r=e.getBoundingClientRect();return {name:e.getAttribute('aria-label')||e.textContent,width:r.width,height:r.height};}).filter(r=>r.width&&r.height));
 assert(targets.every(r=>r.width>=44&&r.height>=44),JSON.stringify(targets));report.mobile.targets=targets;check('手机使用精简纹理，主控件至少四十四像素，白话随大字放大，本句可完整展开');
 for(const [width,height] of [[320,640],[390,844],[825,798],[844,390]]){
  await mobile.setViewportSize({width,height});await mobile.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const boxes=await mobile.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};};return {header:rect('.masthead'),context:rect('.scene-context'),dialog:rect('.dialogue'),next:rect('#next'),movement:rect('.movement'),overflow:document.documentElement.scrollWidth>innerWidth};});
  report.layouts.push({width,height,...boxes});assert(!boxes.overflow);assert(boxes.header.bottom<=boxes.context.y+1);assert(boxes.next.bottom<=height+1);assert(boxes.dialog.y>boxes.header.bottom);
  await shot(mobile,'阅读布局'+width+'x'+height);
 }
 check('窄屏、手机、平板与横屏的标题和阅读操作均在可视范围内');
 const legacyFiles=JSON.parse(readFileSync('content/art-reference/hell-scenes.json','utf8')).scenes.map(scene=>scene.file);
 for(const file of legacyFiles){const response=await mobile.request.get(new URL(file,base).href);assert.equal(response.status(),200,file);assert.match(response.headers()['content-type'],/^image\//,file+'返回了网页而非图片');}
 const decoded=await mobile.evaluate(async files=>Promise.all(files.map(async file=>{const image=new Image();image.src=file;await image.decode();return {width:image.naturalWidth,height:image.naturalHeight};})),[legacyFiles[0],legacyFiles[26],legacyFiles.at(-1)].map(file=>new URL(file,base).href));
 assert(decoded.every(size=>size.width>=1024&&size.height>0));check('五十三个旧地狱图片地址仍返回图片，浏览器能解码，兼容已经打开的页面');await mobileContext.close();
 assert.deepEqual(report.errors,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);throw error;}
finally{writeFileSync(output+'/loading-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks,desktopBytes:report.desktop?.bytes,mobile:report.mobile,failure:report.failure},null,2));await browser.close();}
