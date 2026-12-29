import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const p=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'}),errors=[],failed=[],report={checks:[],errors,failed};
const output='work/refresh-entry-hand';mkdirSync(output,{recursive:true});
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('response',r=>{if(r.status()>=400)failed.push({url:r.url(),status:r.status()});});
const open=url=>p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
const ready=()=>p.waitForSelector('#app[data-ready=true]',{timeout:60000});
const state=()=>p.evaluate(()=>window.__buddhaReview.getState());
const shot=async name=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:output+'/'+name+'.png'});};
async function entry(label){
 await p.reload({waitUntil:'domcontentloaded'});await ready();const s=await state();
 assert.equal(s.chapter,1);assert.equal(s.index,0);assert.equal(s.sceneId,'heaven');
 assert.equal(s.ceremony.active,true);assert.equal(s.ceremony.phase,'entry');assert.equal(s.ceremony.running,false);assert.equal(s.firstPerson,true);assert.equal(s.voice.enabled,false);
 assert(await p.locator('#ceremony-start').isVisible());assert(await p.locator('.dialogue').isHidden());assert(await p.locator('#story-return').isHidden());assert.equal(s.portalOrigin,undefined);
 const url=new URL(p.url());assert.equal(url.searchParams.get('品'),'1');assert.equal(url.searchParams.get('句'),'1');assert.equal(url.searchParams.get('参会'),'1');
 report.checks.push(label);
}
try{
 for(const [chapter,verse]of[[1,133],[5,76],[13,20]]){
  await open(base+'?品='+chapter+'&句='+verse);await ready();assert.equal((await state()).chapter,chapter);assert.equal((await state()).index,verse-1);
  await entry('第'+chapter+'品普通链接准确到经句，刷新统一回到入席');
  if(chapter===1)await shot('刷新回入席桌面');
 }
 await entry('连续刷新仍停在入席，等待点击开始');
 await p.locator('#ceremony-exit').click();assert.equal((await state()).firstPerson,false);await entry('离开入席进入逐句阅读后，刷新仍回到入席');
 await open(base+'?品=1&句=19');await ready();await p.locator('#story-open').click();await p.locator('[data-story="46"]').click();await p.locator('#next').click();
 await entry('故事场景刷新回到入席并清除旧返回位置');
 await open(base+'?品=5&句=76&定帧=1');await ready();await entry('定帧参数也不能绕过刷新入席');
 await open(base+'?品=5&句=76');await ready();await open(base+'?法会=地藏经');await ready();assert.equal((await state()).chapter,5);assert.equal((await state()).index,75);report.checks.push('普通重新打开法会继续读取品句存档');
 await open(base+'?法会=地藏经&参会=1');await ready();await p.locator('#ceremony-start').click();await p.waitForFunction(()=>window.__buddhaReview.getState().ceremony.phase==='welcome',null,{timeout:20000});
 await entry('迎请已经开始时刷新，停止播放并返回入席');
 await p.setViewportSize({width:390,height:844});await entry('手机刷新也进入入席');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot('刷新回入席手机');
 const strings=await p.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[aria-label],[title],[placeholder]')).flatMap(e=>['aria-label','title','placeholder'].map(k=>e.getAttribute(k)??''))]);
 assert.equal(strings.some(s=>/[A-Za-z]/.test(s)),false);assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);report.status='通过';
}catch(e){report.status='失败';report.failure=String(e);throw e;}
finally{writeFileSync(output+'/reload-browser-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();}
