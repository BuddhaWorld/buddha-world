import {Converter} from 'opencc-js';
const cn=Converter({from:'tw',to:'cn'});
import {inspectScreenshot} from './image-check.mjs';
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
const chapter=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/01-daolitian/scripture.json','utf8'));
const sutra=JSON.parse(readFileSync('content/sutras/dizang-jing/full-sutra.json','utf8'));
const base=process.env.TEST_URL??'http://127.0.0.1:4173/';
let server;try{const r=await fetch(base);if(!r.ok)throw new Error('尚未启动');}catch{server=spawn('npm',['run','preview','--','--port','4173'],{stdio:'ignore'});for(let i=0;i<80;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}}
mkdirSync('work/screenshots',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN',deviceScaleFactor:1});
const page=await context.newPage(),errors=[],failedRequests=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)failedRequests.push({status:r.status(),url:r.url()});});
const ready=()=>page.waitForSelector('#app[data-ready="true"]',{timeout:30000});
const next=()=>page.locator('#next').click();
const screen=()=>page.evaluate(()=>window.__buddhaReview.getState());
const noEnglish=async()=>{
 const strings=await page.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[aria-label],[title],[placeholder],img')).flatMap(e=>['aria-label','title','placeholder','alt'].map(k=>e.getAttribute(k)??''))]);
 assert.deepEqual(strings.filter(s=>/[A-Za-z]/.test(s)),[],'网页可见文字或辅助文字含有英文');
};
const settle=async()=>{await page.waitForFunction(()=>window.__buddhaReview.getState().artReady);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
const report={checks:[],errors,failedRequests,screens:chapter.segments.length,pixels:[]};
const capture=async(name,target=page)=>{await target.waitForFunction(()=>window.__buddhaReview.getState().artReady);await target.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const png=await target.screenshot({path:'work/screenshots/'+name+'.png'});const pixels=inspectScreenshot(png);report.pixels.push({name,...pixels});assert(pixels.mean>35&&pixels.darkFraction<.5&&pixels.range>20,'场景截图出现空黑画面：'+name);};
try{
 const started=Date.now();await page.goto(base+'?句=1&定帧=1');await ready();await settle();report.firstSceneMs=Date.now()-started;
 assert.equal(await page.locator('#scene-error').isVisible(),false);assert.equal(await page.locator('#previous').isEnabled(),false);await noEnglish();await capture('天宫桌面');
 await next();assert.equal((await screen()).index,1);await page.locator('#previous').click();assert.equal((await screen()).index,0);report.checks.push('前进、回退、首句边界');
 await page.locator('#contents').click();assert.equal(await page.locator('button[data-chapter]').count(),13);assert.equal(await page.locator('[data-section]').count(),0);await noEnglish();await capture('十三品目录');
 for(const item of sutra.chapters.slice(1)){
   await page.locator(`button[data-chapter="${item.number}"]`).click();
   assert.equal((await screen()).chapter,item.number);await page.locator('#contents').click();await page.locator('#read-current').click();
   assert.deepEqual(await page.locator('.chapter-reader p').allTextContents(),item.paragraphs.map(p=>cn(p.text)));await noEnglish();
   if(item.number===2)await capture('分身集会品阅读');
   if(item.number===13)assert.equal(await page.locator('#reader-next').isEnabled(),false);
   await page.locator('#reader-contents').click();
 }
 await page.locator('button[data-chapter="1"]').click();assert.equal((await screen()).index,0);
 report.checks.push('十三品平级目录、其余十二品原文逐段一致、返回保留场景进度');
 for(const section of chapter.sections){await page.evaluate(i=>window.__buddhaReview.go(i),section.startIndex);assert.equal((await screen()).sceneId,section.sceneId);assert.equal((await screen()).index,section.startIndex);await noEnglish();}
 report.checks.push('第一品十段叙事与五个场景切换');
 const checked=await page.evaluate(expected=>{
   const failed=[];for(let i=0;i<expected.length;i++){window.__buddhaReview.go(i);const actual=document.querySelector('#verse').textContent;if(actual!==expected[i])failed.push(i);if(/[A-Za-z]/.test(document.body.innerText))failed.push(i);}
   return failed;
 },chapter.segments.map(s=>cn(s.text)));assert.deepEqual(checked,[]);report.checks.push('全部经文屏幕与原文简体转换一致、没有英文');assert.equal(await page.locator('#next').isEnabled(),false);
 await page.goto(base+'?句=17');await ready();await next();const saved=(await screen()).index;await page.goto(base+'?法会=地藏经');await ready();assert.equal((await screen()).index,saved);await page.reload();await ready();assert.equal((await screen()).index,0);assert.equal((await screen()).chapter,1);assert.equal((await screen()).ceremony.phase,'entry');assert.equal((await screen()).ceremony.active,true);assert(await page.locator('#ceremony-start').isVisible());await capture('刷新入席界面');await page.locator('#ceremony-exit').click();report.checks.push('再次打开恢复进度，刷新统一回到入席界面');
 await page.locator('#world').press('PageDown');assert.equal((await screen()).index,1);await page.locator('#world').press('PageUp');assert.equal((await screen()).index,0);report.checks.push('键盘逐句操作');
 const before=(await screen()).camera;await page.locator('[data-move="right"]').click();await settle();assert.equal((await screen()).follow,false);assert.notDeepEqual((await screen()).camera,before);await noEnglish();await capture('彩光视角');await page.locator('#follow').click();assert.equal((await screen()).follow,true);report.checks.push('自由移动与回到讲述位置');
 await page.locator('#sound').click();assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');await page.locator('#sound').click();assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');report.checks.push('声音主动开启与关闭');
 await page.locator('#settings').click();await noEnglish();await page.locator('#quality-setting').selectOption({label:'轻盈'});await page.locator('#motion-setting').click();await page.locator('#large-setting').click();await noEnglish();await page.screenshot({path:'work/screenshots/中文设置.png'});await page.locator('#settings-source').click();await noEnglish();await page.locator('#close-panel').click();report.checks.push('设置、简体转换、大字、来源面板全中文');
 await page.locator('#help').click();await noEnglish();await page.locator('#close-panel').click();report.checks.push('操作帮助全中文');
 const mobile=await context.newPage();await mobile.setViewportSize({width:390,height:844});await mobile.goto(base+'?句=1&定帧=1');await mobile.waitForSelector('#app[data-ready="true"]');await capture('天宫窄屏',mobile);
 const overflow=await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false);
 await mobile.locator('#contents').click();assert.equal(await mobile.locator('button[data-chapter]').count(),13);await mobile.locator('button[data-chapter="2"]').click();assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await capture('品目阅读窄屏',mobile);await mobile.evaluate(()=>window.__buddhaReview.chapter(1));
 await mobile.evaluate(i=>window.__buddhaReview.go(i),chapter.sections.find(s=>s.id==='ocean').startIndex);await capture('业海窄屏',mobile);
 await mobile.locator('#settings').click();await mobile.locator('#large-setting').click();await mobile.locator('#close-panel').click();
 const longest=chapter.segments.reduce((a,s,i)=>s.text.length>chapter.segments[a].text.length?i:a,0);await mobile.evaluate(i=>window.__buddhaReview.go(i),longest);await mobile.screenshot({path:'work/screenshots/长经句窄屏.png'});
 const bounds=await mobile.evaluate(()=>{const dialog=document.querySelector('.dialogue').getBoundingClientRect(),move=document.querySelector('.movement').getBoundingClientRect(),next=document.querySelector('#next').getBoundingClientRect();return {dialogBottom:dialog.bottom,moveBottom:move.bottom,dialogTop:dialog.top,nextBottom:next.bottom,height:innerHeight};});assert(bounds.dialogBottom<=bounds.height);assert(bounds.nextBottom<=bounds.height);assert(bounds.moveBottom<bounds.dialogTop);report.checks.push('窄屏、长经句、按钮与移动控件不重叠');await mobile.close();
 for(const [name,id] of [['长者往昔','elder-vow'],['塔寺','remembering'],['居舍','meditation'],['业海','ocean']]){await page.evaluate(i=>window.__buddhaReview.go(i),chapter.sections.find(s=>s.id===id).startIndex);await settle();await capture(name);}
 await page.goto(base+'?句=2&定帧=1');await ready();const timings=await page.evaluate(()=>new Promise(resolve=>{const times=[];let last=performance.now();function frame(now){times.push(now-last);last=now;if(times.length<90)requestAnimationFrame(frame);else resolve(times.slice(5));}requestAnimationFrame(frame);}));const sorted=timings.slice().sort((a,b)=>a-b);report.performance={browser:await browser.version(),platform:process.platform,architecture:process.arch,viewport:'1440×900',frameSamples:timings.length,medianFrameMs:Math.round(sorted[Math.floor(sorted.length/2)]*10)/10,averageFrameMs:Math.round(timings.reduce((a,b)=>a+b,0)/timings.length*10)/10,renderer:await screen(),note:'隔离的本机浏览器短时测量，不能代表其他设备；使用已保存的画质设置。'};
 assert.deepEqual(errors,[]);assert.deepEqual(failedRequests,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);throw error;}finally{writeFileSync('work/browser-report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await browser.close();server?.kill('SIGTERM');}
