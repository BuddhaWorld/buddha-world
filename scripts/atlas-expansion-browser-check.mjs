import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir='work/atlas-v4';mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:1000},locale:'zh-CN'}),errors=[],warnings=[],failures=[],checks=[],scenes=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text());});page.on('response',r=>{if(r.status()>=400)failures.push(r.url());});
const state=()=>page.evaluate(()=>window.__atlasReview.state());
const ready=async()=>{await page.waitForSelector('#app[data-ready="true"]',{timeout:90000});await page.waitForLoadState('networkidle');await page.waitForTimeout(900);};
const chinese=async()=>assert.deepEqual(await page.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[aria-label],[alt],[title]')).flatMap(e=>['aria-label','alt','title'].map(k=>e.getAttribute(k)||''))].filter(s=>/[A-Za-z]/.test(s))),[]);
const sample=()=>page.evaluate(()=>new Promise(resolve=>{const values=[];let start=performance.now(),last=start;const frame=t=>{values.push(t-last);last=t;if(t-start<2200)requestAnimationFrame(frame);else{values.sort((a,b)=>a-b);resolve({frames:values.length,medianMs:values[Math.floor(values.length*.5)],p95Ms:values[Math.floor(values.length*.95)]});}};requestAnimationFrame(frame);}));
let desktop,phone;
try{
 for(const id of ['apara','purva','uttara','jetavana','trayastrimsa','sukhavati']){
  await page.goto('http://127.0.0.1:5173/?场景='+id+'&游览=1');await ready();await page.waitForSelector('#app[data-art-ready="true"]');assert.equal((await state()).presentation,'art');
  await page.locator('#atlas-art-note').click();const note=await page.locator('#atlas-dialog-body').innerText();assert(note.includes('经文所述'));assert(note.includes('美术补充'));assert(await page.locator('#atlas-dialog-body a').count()>0);await chinese();await page.locator('#atlas-dialog-close').click();
  await page.locator('#atlas-show-space').click();await page.waitForFunction(()=>window.__atlasReview.state().skyLoaded);await page.waitForTimeout(900);assert.equal((await state()).presentation,'space');assert((await state()).extent>=1200);assert((await state()).triangles>100000);await chinese();
  await page.locator('#atlas-immerse').click();await page.waitForTimeout(200);await page.screenshot({path:`${dir}/${id}-space.png`});scenes.push(await state());
 }
 checks.push('六幅新画卷与独立三维场景加载；经文与美术补充说明、原典链接及简体界面');
 desktop={state:await state(),timing:await sample()};
 await page.locator('#atlas-world').hover({position:{x:790,y:420}});await page.mouse.down();await page.mouse.move(990,480,{steps:12});await page.mouse.up();await page.waitForTimeout(700);assert.notDeepEqual((await state()).camera,desktop.state.camera);await page.screenshot({path:`dir/unused`.replace('dir/unused',`${dir}/sukhavati-orbit.png`)});
 await page.locator('#atlas-home').click();await page.waitForTimeout(1000);await page.locator('#atlas-walk').click();const before=(await state()).camera;for(let i=0;i<8;i++)await page.locator('[data-walk="forward"]').click();const after=(await state()).camera;assert(after[2]<before[2]-10);assert(after[1]>=1.6);await page.screenshot({path:`${dir}/sukhavati-walk.png`});await page.locator('#atlas-home').click();
 await page.locator('#atlas-show-art').click();await page.locator('#atlas-show-space').click();await page.reload();await ready();assert.equal((await state()).presentation,'space');
 checks.push('极乐世界环绕有空间视差；近地行走、画卷切换和刷新恢复');
 // Repeated disposal and switching must not leave the gold bloom or reflected scene in another world.
 for(const id of ['sukhavati','infinite-space','sukhavati','jetavana']){await page.evaluate(id=>window.__atlasReview.visit(id),id);await page.waitForTimeout(900);assert.equal((await state()).scene,id);if(id==='infinite-space'){assert(!(await state()).skyLoaded);assert.equal(await page.locator('#atlas-presentation').isVisible(),false);}}
 await page.locator('#nav-gallery').click();assert.equal(await page.locator('[data-art-scene]').count(),9);await page.locator('[data-art-scene="sukhavati"]').click();await page.waitForSelector('#app[data-art-ready="true"]');assert.equal((await state()).scene,'sukhavati');assert.equal((await state()).presentation,'art');checks.push('九幅画卷集可选入境；有图与无图场景往返，天空与后期状态隔离');
 await page.setViewportSize({width:390,height:844});await page.goto('http://127.0.0.1:5173/?场景=sukhavati&游览=1&画面=空间');await ready();await chinese();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`${dir}/sukhavati-mobile-page.png`});await page.locator('#atlas-immerse').click();await page.screenshot({path:`${dir}/sukhavati-mobile.png`});phone={state:await state(),timing:await sample()};await page.locator('#atlas-walk').click();const p=(await state()).camera;await page.locator('[data-walk="forward"]').click();assert((await state()).camera[2]<p[2]);checks.push('手机独立取景、无横向溢出、触屏漫游');
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
}finally{
 const report={date:'2026-12-07',checks,scenes,desktop,phone,errors,warnings,failures,environment:'本机谷歌浏览器无界面运行；桌面 1600×1000、手机模拟 390×844；帧间隔仅为本次采样。',scope:'新增六处代表视景，优先强化极乐世界；仍属逐处修缮，非全部世界完工。'};
 writeFileSync(`${dir}/browser-validation.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await browser.close();
}
