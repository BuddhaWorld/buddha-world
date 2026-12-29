import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('work/atlas-v2',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:1000},locale:'zh-CN'});
const errors=[],failures=[],checks=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)failures.push(r.url());});
const ready=async()=>{await page.waitForSelector('#app[data-ready="true"]',{timeout:60000});await page.waitForTimeout(1000);};
const chinese=async()=>assert.deepEqual(await page.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[aria-label],[alt],[title]')).flatMap(e=>['aria-label','alt','title'].map(k=>e.getAttribute(k)||''))].filter(s=>/[A-Za-z]/.test(s))),[]);
const state=()=>page.evaluate(()=>window.__atlasReview.state());
try{
 await page.goto('http://127.0.0.1:5173/');await ready();await page.waitForSelector('#app[data-art-ready="true"]');assert.equal((await state()).presentation,'art');await chinese();
 await page.locator('[data-scene="jetavana"]').hover();assert((await page.locator('#atlas-tooltip').innerText()).includes('金刚经'));await page.screenshot({path:'work/atlas-v2/overview-art.png'});checks.push('默认地图为明确标识的意境画卷，目录悬浮与法会说明保留');
 for(const id of ['sumeru','jambudvipa','iron-ring']){
  await page.goto(`http://127.0.0.1:5173/?场景=${id}&游览=1`);await ready();await page.waitForSelector('#app[data-art-ready="true"]');assert.equal((await state()).presentation,'art');await chinese();
  const before=await page.locator('#atlas-paint-stage').getAttribute('style');await page.locator('#atlas-zoom-in').click();assert.notEqual(await page.locator('#atlas-paint-stage').getAttribute('style'),before);await page.locator('#atlas-home').click();
  await page.locator('#atlas-art-note').click();assert((await page.locator('#atlas-dialog-body').innerText()).includes('不代表其中细节均已建成三维模型'));await page.locator('#atlas-dialog-close').click();
  await page.screenshot({path:`work/atlas-v2/${id}-page.png`});await page.locator('#atlas-immerse').click();await page.screenshot({path:`work/atlas-v2/${id}-art.png`});
  await page.locator('#atlas-show-space').click();await page.waitForTimeout(2000);const s=await state();assert.equal(s.presentation,'space');assert(s.extent>=1000);assert(s.triangles>10000);if(id==='sumeru')assert(Math.hypot(...s.camera)>1000,'新世界被旧镜头距离限制截断');
  await page.screenshot({path:`work/atlas-v2/${id}-3d.png`});await page.reload();await ready();assert.equal((await state()).presentation,'space');
  if(id==='jambudvipa'){
   await page.locator('#atlas-walk').click();const before=(await state()).camera;await page.locator('#atlas-world').focus();await page.keyboard.down('ArrowUp');await page.waitForTimeout(600);await page.keyboard.up('ArrowUp');const after=await state();assert(after.walking);assert.notDeepEqual(after.camera,before);assert(after.camera[1]>=2);await page.screenshot({path:'work/atlas-v2/walking.png'});await page.locator('#atlas-home').click();
  }
 }
 checks.push('三张画卷加载、缩放、出处说明、沉浸显示、三维切换与刷新恢复');checks.push('大尺度地形、初始观景距离与近地行走');
 for(const id of ['veluvana','vaidurya','infinite-space']){await page.goto(`http://127.0.0.1:5173/?场景=${id}&游览=1`);await ready();await chinese();assert.equal(await page.locator('#atlas-presentation').isVisible(),false);await page.screenshot({path:`work/atlas-v2/${id}-page.png`});}
 checks.push('其他场景沿用三维空间，无画卷时不显示空入口；无色界保持抽象');
 await page.setViewportSize({width:390,height:844});
 for(const id of ['jambudvipa','iron-ring']){
  await page.goto(`http://127.0.0.1:5173/?场景=${id}&游览=1`);await ready();await page.waitForSelector('#app[data-art-ready="true"]');await chinese();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`work/atlas-v2/${id}-mobile.png`});await page.locator('#atlas-show-space').click();await page.waitForTimeout(800);assert.equal((await state()).presentation,'space');await page.locator('#atlas-mobile-list').click();await page.locator('#atlas-search').fill('祇园');await page.waitForTimeout(500);assert(await page.locator('[data-scene="jetavana"]').isVisible());
 }
 checks.push('手机画卷、三维切换、世界目录、搜索与无横向溢出');assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
}finally{writeFileSync('work/atlas-v2/art-browser-validation.json',JSON.stringify({date:'2026-12-07',checks,errors,failures},null,2));await browser.close();console.log(JSON.stringify({checks,errors,failures},null,2));}
