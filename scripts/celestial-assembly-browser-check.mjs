import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assemblyLayout,assemblyCourt} from '../packages/scene-runtime/assembly-layout.ts';

const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const manifest=JSON.parse(readFileSync('content/art-reference/prerendered/celestial-assembly.json'));
assert(manifest.complete);assert.equal(manifest.cells.length,60);
assert.equal(new Set(manifest.cells.map(c=>createHash('sha256').update(readFileSync('apps/web/public/'+c.file)).digest('hex'))).size,60);
const placements=assemblyLayout(),middle=placements.filter(p=>p.layer==='middle');
assert(placements.every(p=>Math.hypot(p.x-assemblyCourt.x,p.z-assemblyCourt.z)>=assemblyCourt.radius+assemblyCourt.clearance),'小会众进入圆场');
assert.equal(middle.length,60);assert.equal(new Set(middle.map(p=>p.variant)).size,60);
assert(middle.every(p=>Math.abs(p.x)>=5.8));
for(let i=0;i<middle.length;i++)for(const other of middle.slice(i+1))assert(Math.hypot(middle[i].x-other.x,middle[i].z-other.z)>=6.2);

mkdirSync('work/celestial-assembly',{recursive:true});
const errors=[],failed=[],requested=[];
const report={checks:['六十张原图内容哈希互异','中景六十张逐一出现、保留通道和人物间隔','全部群像在圆场外并保留衣摆余量'],errors,failed,screens:[],performance:null};
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN'});
const page=await context.newPage();
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
page.on('response',r=>{if(r.status()>=400)failed.push({url:r.url(),status:r.status()});});
page.on('request',r=>requested.push(r.url()));
const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const ready=()=>page.waitForSelector('#app[data-ready="true"]',{timeout:60000});
const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
const capture=async name=>{await page.evaluate(async()=>{const images=Array.from(document.querySelectorAll('.cast-portrait')).map(e=>getComputedStyle(e).backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1]).filter(Boolean);await Promise.all(images.map(src=>{const image=new Image();image.src=src;return image.decode();}));});await settle();await page.screenshot({path:'work/celestial-assembly/'+name+'.png'});report.screens.push(name);};
try{
 await page.goto(base+'?句=1&定帧=1&验收=1',{waitUntil:'domcontentloaded'});await ready();await settle();
 const initial=await state();assert.equal(initial.assembly.distinctPortraits,60);assert.equal(initial.assembly.batches,6);assert.equal(initial.assembly.middle.length,60);
 assert.equal(new Set(initial.assembly.middle.map(p=>p.id)).size,60);assert.equal(new Set(initial.assembly.middle.map(p=>p.family)).size,10);
 assert(initial.assembly.middle.every(p=>Math.hypot(p.x-assemblyCourt.x,p.z-assemblyCourt.z)>=assemblyCourt.radius+assemblyCourt.clearance));report.court={...assemblyCourt,totalCrowd:initial.assembly.count,inside:0};
 assert(initial.crowdPortraits.every(p=>p.startsWith('cast/celestial/')));
 assert.equal(requested.some(u=>u.includes('prerendered/assembly-visitors.png')),false);
 assert.equal(new Set(requested.filter(u=>/cast\/celestial\/assembly-\d+\.webp/.test(u))).size,6);
 const visible=initial.assembly.middle.filter(p=>p.screen&&p.screen.x>=0&&p.screen.x<=1440&&p.screen.y>=100&&p.screen.y<660);
 assert(visible.length>=20,'默认镜头中景过少');report.defaultMiddleInViewport=visible.length;report.checks.push('六张图集实际载入、十类会众、旧素衣图集退出场景');
 await capture('华服法会正面');
 for(const [name,a,p,d] of [['华服法会左侧',-.36,1.24,88],['华服法会右侧',.38,1.24,88],['华服法会俯瞰',0,.88,108]]){
  await page.evaluate(([a,p,d])=>window.__buddhaReview.view(a,p,d),[a,p,d]);await capture(name);
 }
 await page.locator('#cast').click();await page.locator('[data-category="华服会众"]').click();
 assert.equal(await page.locator('[data-celestial]').count(),60);await page.locator('[data-celestial="celestial-33"]').click();
 assert((await page.locator('#cast-detail').innerText()).includes('迦楼罗'));await capture('六十华服图谱');
 await page.locator('#cast-search').fill('摩睺罗伽');assert.equal(await page.locator('[data-celestial]').count(),3);await capture('蛇身族类近览');
 const strings=await page.evaluate(()=>[document.body.innerText,...Array.from(document.querySelectorAll('[aria-label]')).map(e=>e.getAttribute('aria-label'))]);
 assert.equal(strings.some(s=>/[A-Za-z]/.test(s)),false);report.checks.push('华服图谱六十张、族类搜索、详情与全中文显示');
 await page.locator('#close-panel').click();
 await page.goto(base+'?法会=地藏经&参会=1&验收=1',{waitUntil:'domcontentloaded'});await ready();
 await capture('华服入席视角');
 const seated=await state();assert.equal(seated.firstPerson,true);assert(seated.nearParticipants.length>=1&&seated.nearParticipants.length<=10);assert(seated.nearParticipants.every(p=>p.source==='cast/seated-listeners.png'&&p.support));
 assert(seated.nearParticipants.every(p=>p.position[2]>-7&&p.position[2]<15));report.checks.push('入席随机坐姿会众在佛前，每人均有蒲团或莲台');
 await page.setViewportSize({width:390,height:844});await page.goto(base+'?句=1&定帧=1&验收=1',{waitUntil:'domcontentloaded'});await ready();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await capture('华服法会手机');
 report.checks.push('桌面四视角、近处会众与手机布局');
 await page.setViewportSize({width:1440,height:900});await page.goto(base+'?句=1&定帧=1',{waitUntil:'domcontentloaded'});await ready();
 const frames=await page.evaluate(()=>new Promise(resolve=>{const values=[];let previous=performance.now();const sample=now=>{values.push(now-previous);previous=now;if(values.length<125)requestAnimationFrame(sample);else resolve(values.slice(5).sort((a,b)=>a-b));};requestAnimationFrame(sample);}));
 const final=await state();report.performance={browser:await browser.version(),viewport:'1440×900',samples:frames.length,medianMs:frames[Math.floor(frames.length*.5)],p95Ms:frames[Math.floor(frames.length*.95)],calls:final.calls,adaptiveScale:final.adaptiveScale,note:'本机短时浏览器采样，不代表所有设备。'};
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);throw error;}
finally{writeFileSync('work/celestial-assembly/browser-report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await browser.close();}
