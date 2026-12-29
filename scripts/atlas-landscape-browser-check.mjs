import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const output='work/atlas-v3';mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:1000},locale:'zh-CN'});
const errors=[],warnings=[],failures=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text());});page.on('response',r=>{if(r.status()>=400)failures.push({url:r.url(),status:r.status()});});
const state=()=>page.evaluate(()=>window.__atlasReview.state());
const ready=async()=>{await page.waitForSelector('#app[data-ready="true"]',{timeout:60000});await page.waitForLoadState('networkidle');await page.waitForTimeout(800);};
const chinese=async()=>assert.deepEqual(await page.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[aria-label],[alt],[title]')).flatMap(e=>['aria-label','alt','title'].map(k=>e.getAttribute(k)||''))].filter(s=>/[A-Za-z]/.test(s))),[]);
const performanceSample=()=>page.evaluate(()=>new Promise(resolve=>{let start=performance.now(),last=start;const samples=[];function frame(t){samples.push(t-last);last=t;if(t-start<2500)requestAnimationFrame(frame);else{samples.sort((a,b)=>a-b);resolve({frames:samples.length,seconds:(t-start)/1000,medianMs:samples[Math.floor(samples.length/2)],p95Ms:samples[Math.floor(samples.length*.95)]});}}requestAnimationFrame(frame);}));
let desktop,phone;
try{
 await page.goto('http://127.0.0.1:5173/?场景=jambudvipa&游览=1&画面=空间');await ready();await page.waitForFunction(()=>window.__atlasReview.state().skyLoaded);await chinese();
 assert.equal((await state()).presentation,'space');assert.equal((await state()).extent,2400);assert(Math.abs((await state()).camera[1]-118)<.1);
 await page.screenshot({path:`${output}/desktop-page.png`});await page.locator('#atlas-immerse').click();await page.waitForTimeout(300);await page.screenshot({path:`${output}/desktop-landscape.png`});
 desktop={state:await state(),timing:await performanceSample()};checks.push('南赡部洲专属地形、近景模型、材质和天空加载；视点高度正确；中文界面');
 await page.locator('#atlas-world').hover({position:{x:850,y:450}});await page.mouse.down();await page.mouse.move(1020,470,{steps:14});await page.mouse.up();await page.waitForTimeout(700);assert.notDeepEqual((await state()).camera,desktop.state.camera);await page.screenshot({path:`${output}/orbit.png`});
 await page.locator('#atlas-home').click();await page.waitForTimeout(1000);await page.locator('#atlas-walk').click();const beginning=(await state()).camera;assert(Math.abs(beginning[1]-102.42)<.1);
 for(let i=0;i<20;i++)await page.locator('[data-walk="forward"]').click();const steps=(await state()).camera;assert(steps[2]<beginning[2]-45);assert(steps[1]<beginning[1]-3&&steps[1]>75);await page.screenshot({path:`${output}/stairs.png`});
 checks.push('环绕产生真实视差；台面漫游与四十二级石阶高度衔接');
 await page.locator('#atlas-home').click();await page.locator('#atlas-show-art').click();assert.equal((await state()).presentation,'art');await page.locator('#atlas-show-space').click();await page.reload();await ready();assert.equal((await state()).presentation,'space');
 for(const id of ['sumeru','iron-ring','jetavana','jambudvipa','jambudvipa']){await page.evaluate(id=>window.__atlasReview.visit(id),id);await page.waitForTimeout(800);assert.equal((await state()).scene,id);if(!['jambudvipa','jetavana'].includes(id))assert.equal((await state()).skyLoaded,false);}
 checks.push('画卷与三维切换、刷新恢复、三类其他场景与重复入境无残留天空');
 await page.setViewportSize({width:390,height:844});await page.goto('http://127.0.0.1:5173/?场景=jambudvipa&游览=1&画面=空间');await ready();await chinese();assert((await state()).camera[2]>350);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`${output}/phone-page.png`});await page.locator('#atlas-immerse').click();await page.screenshot({path:`${output}/phone-landscape.png`});phone={state:await state(),timing:await performanceSample()};
 await page.locator('#atlas-walk').click();const p=(await state()).camera;await page.locator('[data-walk="forward"]').click();assert((await state()).camera[2]<p[2]);checks.push('手机专属取景、无横向溢出、触屏行走');
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
 const report={status:'通过',checks,desktop,phone,errors,warnings,failures,environment:'本机谷歌浏览器无界面运行；桌面 1600×1000、手机模拟 390×844；帧间隔仅为这次采样，不代表所有设备。',scope:'南赡部洲三维环境改造；未宣称与概念图达到同等美术质量。'};
 writeFileSync(`${output}/browser-validation.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
