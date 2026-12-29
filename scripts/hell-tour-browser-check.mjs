import {Converter} from 'opencc-js';
const cn=Converter({from:'tw',to:'cn'});
import {chromium} from '@playwright/test';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const chapter=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/05/scripture.json','utf8'));
const explanations=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/05/explanations.json','utf8'));
const scenes=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/05/scenes.json','utf8'));
const base=process.env.TEST_URL??'http://127.0.0.1:4177/',out='work/screenshots/hell-tour';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'}),errors=[],failed=[],report={checks:[],screens:[],errors,failed};
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push({url:r.url(),status:r.status()});});
const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
const settled=async()=>{await page.waitForFunction(()=>window.__buddhaReview.getState().artReady);assert.equal((await state()).artFailed,false);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
const capture=async name=>{await page.locator('#portal-transition').evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished.catch(()=>{}))));await page.screenshot({path:`${out}/${name}.png`});};
try{
 await page.goto(base+'?品=5&句=1');await page.waitForSelector('#app[data-ready=true]',{timeout:60000});await settled();const heaven=(await state()).backgroundId;
 const artworks=new Set(),selected=new Map([['hell-01','极无间'],['hell-04','飞刀'],['hell-06','夹山'],['hell-14','洋铜'],['hell-22','诤论'],['hell-37','火鹰'],['hell-46','铁围山'],['hell-49','寒冰'],['hell-52','铁蛇']]);
 for(const [i,segment] of chapter.segments.entries()){
  if(i)await page.locator('#next').click();await settled();const current=await state();
  assert.equal(current.index,i);assert.equal(current.sceneId,segment.sceneId);assert.equal(await page.locator('#verse').textContent(),cn(segment.text));assert.equal(await page.locator('#plain-meaning').textContent(),explanations.entries[segment.id]);
  if(current.artwork){artworks.add(current.artwork);await page.locator('#speech-bubble').waitFor({state:'visible'});assert.equal(await page.locator('#bubble-name').textContent(),'地藏菩萨');assert.equal(current.figures.length,1);assert.equal(current.figures[0].id,'ksitigarbha');const name=selected.get(segment.sceneId.replace('ch05-',''));if(name){await capture(name);selected.delete(segment.sceneId.replace('ch05-',''));}}
  else assert.equal(current.backgroundId,heaven,'回到法会时重建了天宫');
  const visible=await page.locator('body').innerText();assert(!/[A-Za-z]/.test(visible),'界面含英文');
  report.screens.push({number:i+1,sceneId:current.sceneId,artwork:current.artwork,buildMs:current.sceneBuildMs,textures:current.textures,geometries:current.geometries});
 }
 assert.equal(artworks.size,53);assert.equal((await state()).sceneId,'ch05-heaven');assert(await page.locator('#next-chapter').isVisible());report.checks.push('八十九屏逐句推进，原文与白话准确对应','五十三幅图全部加载，地藏菩萨消息框与场景一致','讲述结束自动返回法会，并复用同一天宫背景');
 await page.evaluate(()=>window.__buddhaReview.go(75));await settled();await page.reload();await page.waitForSelector('#app[data-ready=true]');await settled();assert.equal((await state()).chapter,1);assert.equal((await state()).index,0);assert.equal((await state()).sceneId,'heaven');assert.equal((await state()).ceremony.phase,'entry');assert(await page.locator('#ceremony-start').isVisible());await page.goto(base+'?品=5&句=76');await page.waitForSelector('#app[data-ready=true]');await settled();assert.equal((await state()).index,75);await page.locator('#previous').click();await settled();assert.equal((await state()).index,74);report.checks.push('地狱场景刷新回到入席，普通指定经句链接及回退准确');
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.__buddhaReview.go(81));await settled();await capture('手机铁蛇讲解');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('#speech-bubble').waitFor({state:'visible'});await page.locator('#next').click();await settled();assert.equal((await state()).index,82);report.checks.push('手机场景、消息框和下一句可用，无横向溢出');
 const switchTimes=[];let afterReloadHeaven;await page.setViewportSize({width:1440,height:900});for(const n of [1,2,3,6,7,8,9,10,11,12,13,5]){await page.evaluate(n=>{window.__buddhaReview.chapter(n);window.__buddhaReview.go(0);},n);await settled();const s=await state();if(afterReloadHeaven)assert.equal(s.backgroundId,afterReloadHeaven);else afterReloadHeaven=s.backgroundId;switchTimes.push({chapter:n,buildMs:s.sceneBuildMs});}report.chapterSwitch=switchTimes;report.checks.push('十二次切品复用同一天宫，避免重复建立巨构');
 const maxTextures=Math.max(...report.screens.map(s=>s.textures));assert(maxTextures<45,'地狱贴图未按缓存上限释放');report.maxTextures=maxTextures;assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);throw error;}finally{writeFileSync('work/hell-tour-browser-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks,screenCount:report.screens.length,maxTextures:report.maxTextures,errors,failed,failure:report.failure}));await browser.close();}
