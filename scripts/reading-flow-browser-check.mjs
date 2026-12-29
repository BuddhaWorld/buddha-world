import {chromium} from '@playwright/test';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Converter} from 'opencc-js';
import assert from 'node:assert/strict';
const cn=Converter({from:'tw',to:'cn'}),base=process.env.TEST_URL??'http://127.0.0.1:4177/';
const chapter=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/01-daolitian/scripture.json','utf8')),films=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/01-daolitian/story-films.json','utf8'));
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'}),errors=[],report={checks:[],layouts:[],errors};mkdirSync('work/screenshots/reading-flow',{recursive:true});page.on('pageerror',e=>errors.push(e.message));
const state=()=>page.evaluate(()=>window.__buddhaReview.getState());const ready=()=>page.waitForSelector('#app[data-ready=true]',{timeout:60000});
try{
 await page.addInitScript(()=>localStorage.setItem('buddha-world:settings:v1',JSON.stringify({script:'traditional',quality:'high',reduced:false})));
 await page.goto(base+'?品=1&句=15');await ready();assert.equal(await page.locator('#verse').textContent(),cn(chapter.segments[14].text));assert.equal(await page.locator('#verse').getAttribute('lang'),'zh-Hans');
 assert((await state()).figures.every(f=>f.rays===(f.id==='shakyamuni')));report.checks.push('旧繁体偏好迁移为简体，经文逐字转换，只有释迦牟尼佛放射光束');
 for(const [width,height] of [[1440,900],[825,798],[390,844],[320,640],[844,390]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const boxes=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom};};return {header:rect('.masthead'),reading:rect('.dialogue'),next:rect('#next'),tools:rect('.tools'),context:rect('.scene-context'),overflow:document.documentElement.scrollWidth>innerWidth};});assert(boxes.header.y>=0&&boxes.header.y<50);assert(boxes.header.bottom<boxes.reading.y);assert(boxes.header.bottom<=boxes.context.y);assert(boxes.tools.bottom<=boxes.context.y);assert(boxes.tools.right<=width+1);assert(boxes.next.bottom<=height+1);assert(!boxes.overflow);report.layouts.push({width,height,...boxes});if(width===825||width===390||width===320)await page.screenshot({path:`work/screenshots/reading-flow/简体法会${width}.png`});
 }
 report.checks.push('桌面、截图同尺寸、手机和横屏布局，标题固定顶部且操作区不溢出');await page.setViewportSize({width:1440,height:900});
 for(const story of films.stories){
  await page.evaluate(i=>window.__buddhaReview.go(i),story.index-1);await page.locator('#next').click();assert.equal((await state()).index,story.index);assert.equal((await state()).film.open,false);assert.equal(await page.locator('#story-video').count(),0);assert.equal(await page.locator('#verse').textContent(),cn(chapter.segments[story.index].text));await page.locator('#next').click();assert.equal((await state()).index,story.index+1);
 }
 report.checks.push('相应经句直接进入长者与婆罗门女三维场景，保持逐字原文并直接继续');
 const end=chapter.segments.findIndex((s,i)=>i>46&&!chapter.sections.find(section=>section.id===s.sectionId).past);await page.evaluate(i=>window.__buddhaReview.go(i),end-1);await page.locator('#next').click();assert.equal((await state()).sceneId,'heaven');report.checks.push('故事读毕按经文自动返回法会');
 await page.locator('#cast').click();await page.locator('[data-cast=ksitigarbha]').click();const detail=await page.locator('#cast-detail').innerText();assert.equal(cn(detail),detail);await page.locator('#close-panel').click();await page.locator('#settings').click();assert.equal(await page.locator('#script-setting').count(),0);await page.locator('#close-panel').click();assert.deepEqual(errors,[]);report.status='通过';
}catch(e){report.status='失败';report.failure=String(e);throw e;}finally{writeFileSync('work/reading-flow-browser-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();}
