import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const folder='work/video-cast-review';mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1,locale:'zh-CN'});
const errors=[],failed=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
const report={status:'running',checks:[],models:[],errors,failed};
const ready=()=>page.waitForFunction(()=>document.body.dataset.ready==='true',null,{timeout:60000});
const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
try{
 await page.goto((process.env.TEST_URL??'http://127.0.0.1:5174/')+'character-study.html');await ready();
 const characterCount=await page.locator('[data-character]').count();assert.equal(characterCount,6);
 for(let i=0;i<characterCount;i++){
  if(i){await page.locator(`[data-character="${i}"]`).click();await ready();}
  const model=await page.evaluate(()=>window.__characterReview.get());assert(model.meshes>0);assert(model.triangles>10000);assert(model.bounds[2]>.3);assert(Math.abs(model.bounds[1]-2)<.1);assert(model.textures.length>=3);assert(model.textures.every(t=>t.width>=2048&&t.height>=2048));assert(model.detailedFaces>0);report.models.push(model);
  for(const [label,angle] of [['front',0],['quarter',.65],['side',Math.PI/2],['back',Math.PI]]){await page.evaluate(a=>window.__characterReview.angle(a),angle);await frame();await page.screenshot({path:`${folder}/${model.id}-${label}.png`});}
  await page.locator('#closeup').click();for(const [label,angle] of [['front',0],['neutral',.35],['other',-.65],['side',Math.PI/2],['left-side',-Math.PI/2]]){await page.evaluate(a=>window.__characterReview.angle(a),angle);await frame();await page.screenshot({path:`${folder}/${model.id}-face-${label}.png`});}await page.evaluate(()=>window.__characterReview.angle(.35));
  await page.locator('#warm').click();await frame();await page.screenshot({path:`${folder}/${model.id}-face-warm.png`});assert.equal((await page.evaluate(()=>window.__characterReview.get())).warm,true);
  await page.locator('#reset').click();await page.locator('#reference-toggle').click();await frame();await page.locator('#reference-face').evaluate(img=>img.decode());await page.screenshot({path:`${folder}/${model.id}-target-compare.png`});assert.match(await page.locator('#reference-face').getAttribute('src'),/-detail\.png$/);await page.locator('#reference-source').click();await page.locator('#reference-face').evaluate(img=>img.decode());assert.match(await page.locator('#reference-face').getAttribute('src'),/-source\.png$/);await page.screenshot({path:`${folder}/${model.id}-source-compare.png`});await page.locator('#reference-source').click();await page.locator('#reset').click();
  const href=await page.locator('#download').getAttribute('href');const response=await page.request.get(new URL(href,page.url()).href);assert.equal(response.status(),200);const bytes=await response.body();assert.equal(bytes.subarray(0,4).toString(),'glTF');
 }
 report.checks.push('六个人物网格与内嵌贴图载入、实体厚度、四个环绕角度、独立面部贴图、高清面容与原帧切换对照、含左右九十度侧面的五个面部近景和两种光线、真实模型文件下载');
 await page.locator('#clay').click();assert.equal((await page.evaluate(()=>window.__characterReview.get())).clay,true);await page.locator('#wireframe').click();assert.equal((await page.evaluate(()=>window.__characterReview.get())).wire,true);await frame();await page.screenshot({path:`${folder}/structure.png`});
 await page.locator('#rotate').click();assert.equal(await page.locator('#rotate').getAttribute('aria-pressed'),'true');await page.locator('#reset').click();const reset=await page.evaluate(()=>window.__characterReview.get());assert.equal(reset.clay,false);assert.equal(reset.wire,false);assert.equal(await page.locator('#rotate').getAttribute('aria-pressed'),'false');report.checks.push('素模、网格、自动环绕和复位');
 await page.locator('[data-character="0"]').click();await ready();await page.setViewportSize({width:390,height:844});await frame();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`${folder}/mobile.png`});await page.locator('#reference-toggle').click();await frame();await page.screenshot({path:`${folder}/mobile-face-compare.png`});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const strings=await page.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[aria-label]')).map(e=>e.getAttribute('aria-label'))]);assert.deepEqual(strings.filter(s=>/[A-Za-z]/.test(s??'')),[]);report.checks.push('手机布局、简体中文、无横向溢出');
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);report.status='passed';
}catch(e){report.status='failed';report.failure=String(e);throw e;}finally{writeFileSync(`${folder}/report.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));await browser.close();}
