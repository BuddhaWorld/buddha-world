import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Converter} from 'opencc-js';
const cn=Converter({from:'tw',to:'cn'}),base=process.env.TEST_URL??'http://127.0.0.1:4177/';
const folder='work/third-hell-review';mkdirSync(folder,{recursive:true});
const chapter=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/03/scripture.json','utf8'));
const scenes=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/03/scenes.json','utf8'));
const report={checks:[],screens:[],errors:[],failed:[]},browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'});
 await page.addInitScript(()=>{localStorage.setItem('buddha-world:settings:v1',JSON.stringify({reduced:true}));const Original=window.Audio;window.Audio=class extends Original{constructor(...args){super(...args);this.addEventListener('play',()=>{this.playbackRate=8;});}};});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)report.failed.push(r.url());});
 const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
 const settled=async()=>{await page.waitForFunction(()=>window.__buddhaReview?.getState().artReady,null,{timeout:30000});assert.equal((await state()).artFailed,false);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const shot=async name=>{await settled();await page.screenshot({path:folder+'/'+name+'.png'});};
 await page.goto(base+'?法会=地藏经&品=3&句=1');await settled();
 const illustrated=new Set(),captured=new Set();
 for(const [index,segment] of chapter.segments.entries()){
  if(index)await page.locator('#next').click();await settled();
  const s=await state(),scene=scenes.find(scene=>scene.id===segment.sceneId);
  assert.equal(s.index,index);assert.equal(s.sceneId,segment.sceneId);assert.equal(await page.locator('#verse').textContent(),cn(segment.text));
  assert.equal(s.artwork,scene.artwork);
  if(scene.artwork){
   assert(s.assets.some(a=>a.file===(s.karmaArtwork?.file??scene.artwork)&&a.status==='ready'));illustrated.add(index);
   if(!captured.has(scene.artwork)){await shot(scene.name.replaceAll(' · ','-'));captured.add(scene.artwork);}
  }
  report.screens.push({screen:index+1,sceneId:s.sceneId,artwork:s.artwork});
 }
 assert.equal(illustrated.size,18);assert.equal(captured.size,6);assert.equal((await state()).sceneId,'ch03-heaven');
 report.checks.push('第三品三十三屏逐字对应，十八屏随文示意、六幅画面加载，礼退回到法会');
 await page.locator('#previous').click();await settled();assert.equal((await state()).artwork,'hells/hell-01.png');
 await page.setViewportSize({width:390,height:844});await page.locator('#settings').click();await page.locator('#large-setting').click();await page.locator('#close-panel').click();await page.evaluate(()=>window.__buddhaReview.go(24));await settled();
 await page.locator('#verse-expand').click();assert.equal(await page.locator('#full-verse').textContent(),cn(chapter.segments[24].text));await page.locator('#close-panel').click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot('第三品手机铁蛇讲述');
 report.checks.push('回退恢复画面，手机长句可完整展开且没有横向溢出');
 await page.setViewportSize({width:1440,height:900});await page.locator('#enter-ceremony').click();
 await page.locator('#ceremony-start').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.phase==='welcome');
 await page.locator('#ceremony-listen').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.phase==='scripture',null,{timeout:45000});
 await page.locator('#ceremony-pause').click();await page.evaluate(()=>{window.__buddhaReview.chapter(3);window.__buddhaReview.go(21);});await settled();
 assert.equal((await state()).firstPerson,true);await shot('第三品入席听经地狱');
 await page.locator('#ceremony-pause').click();await page.waitForFunction(()=>window.__buddhaReview.getState().index===22,null,{timeout:15000});await page.locator('#ceremony-pause').click();await settled();
 assert.equal((await state()).artwork,'hells/hell-09.png');await shot('第三品自动切换铁床');
 report.checks.push('入席第一视角显示地狱，真实配音结束后自动切换下一幅，暂停仍可读经');
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.failed,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);throw error;}
finally{writeFileSync(folder+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();}
