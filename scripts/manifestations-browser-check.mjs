import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const base=process.env.TEST_URL??'http://127.0.0.1:4177/',folder='work/manifestations-review/final';mkdirSync(folder,{recursive:true});
const cases=JSON.parse(readFileSync('content/art-reference/chapter-three-karma.json','utf8')).cases;
const report={checks:[],errors:[],failed:[],images:[]},browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)report.failed.push(r.url());});
 await page.addInitScript(()=>{localStorage.setItem('buddha-world:settings:v1',JSON.stringify({reduced:true}));localStorage.setItem('buddha-world:atlas-reduced','true');});
 const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
 const settled=async()=>{await page.waitForFunction(()=>window.__buddhaReview?.getState().artReady,null,{timeout:45000});assert.equal((await state()).artFailed,false);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
 const shot=async name=>{await page.screenshot({path:folder+'/'+name+'.png'});report.images.push(name);};
 await page.goto(base+'?法会=地藏经&品=2&句=1&验收=1');await settled();assert.equal((await state()).emanations.count,48);await shot('地藏分身集会');
 await page.evaluate(()=>window.__buddhaReview.go(8));await settled();assert.equal((await state()).emanations.count,0);await shot('地藏共复一形');
 await page.evaluate(()=>window.__buddhaReview.go(0));await settled();assert.equal((await state()).emanations.count,48);
 await page.locator('#settings').click();await page.locator('#motion-setting').click();await page.locator('#close-panel').click();
 await page.evaluate(()=>window.__buddhaReview.go(8));assert.equal((await state()).emanations.phase,'unite');await page.waitForFunction(()=>window.__buddhaReview.getState().emanations.count===0,null,{timeout:15000});
 await page.evaluate(()=>window.__buddhaReview.go(7));assert.equal((await state()).emanations.count,48);await page.evaluate(()=>window.__buddhaReview.chapter(1));assert(!((await state()).emanations?.visible));
 report.checks.push('分身显现、七秒合一、回退重现、跨品清理及减少动态的静态结果');
 await page.locator('#settings').click();await page.locator('#motion-setting').click();await page.locator('#close-panel').click();
 await page.evaluate(()=>{window.__buddhaReview.chapter(3);window.__buddhaReview.go(11);});await settled();const verse=await page.locator('#verse').textContent();
 for(let i=0;i<cases.length;i++){
  if(i===1)await page.locator('[data-karma-case="1"]').click();else if(i>1)await page.evaluate(index=>window.__buddhaReview.go(index),i+10);
  await settled();assert.equal((await state()).karma.caseId,cases[i].id);if(i===1)assert.equal(await page.locator('#verse').textContent(),verse);
  const before=(await state()).index,voice=(await state()).voice.key;
  for(const mode of ['cause','hell']){
   await page.locator(`[data-karma-view="${mode}"]`).click();await settled();const s=await state();assert.equal(s.index,before);assert.equal(s.voice.key,voice);assert.equal(s.karmaArtwork.file,cases[i][mode]);assert(s.assets.some(a=>a.file===cases[i][mode]&&a.status==='ready'));await shot(cases[i].id+'-'+mode);
  }
 }
 report.checks.push('五类十幅图逐张加载，前两类同屏独立选择，切图不改变经文位置或配音');
 await page.evaluate(()=>window.__buddhaReview.go(15));await settled();assert.equal((await state()).karma,null);assert.equal((await state()).karmaArtwork,undefined);assert.equal(await page.locator('#karma-illustrations').isVisible(),false);
 await page.evaluate(()=>window.__buddhaReview.go(11));await settled();assert.equal((await state()).karma.caseId,'parents');
 await page.setViewportSize({width:390,height:844});await settled();await shot('手机五类配图');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const control=await page.locator('#karma-illustrations').boundingBox(),reading=await page.locator('.dialogue').boundingBox();assert(control.y+control.height<reading.y,'配图控件不能盖住经文');
 await page.locator('[data-karma-case="1"]').click();await page.locator('[data-karma-view="cause"]').click();await settled();assert.equal((await state()).karma.caseId,'sacred');
 await page.locator('#enter-ceremony').click();assert.equal(await page.locator('#karma-illustrations').isVisible(),false);await shot('入席保留白雾');
 await page.locator('#ceremony-continue').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.phase==='scripture');await page.locator('#ceremony-pause').click();await settled();assert.equal(await page.locator('#karma-illustrations').isVisible(),true);await shot('手机入席配图');
 const panelRect=await page.locator('#karma-illustrations').boundingBox(),topControls=await page.locator('.ceremony-top').boundingBox();assert(panelRect.y>=topControls.y+topControls.height,'入席控件与配图不能重叠');
 await page.locator('#ceremony-exit').click();
 report.checks.push('离开造业段落清理配图，回退恢复；手机及第一视角无溢出、控件不遮经文，入席保留白雾');
 await page.setViewportSize({width:1440,height:900});await page.goto(base+'?场景=trayastrimsa&游览=1&验收=1');await page.waitForSelector('#app[data-ready="true"]',{timeout:60000});await page.waitForFunction(()=>window.__atlasReview.state().skyLoaded);await page.waitForTimeout(1000);
 const atlas=()=>page.evaluate(()=>window.__atlasReview.state());assert.equal((await atlas()).presentation,'space');const palace=(await atlas()).referenceHeaven;assert.equal(palace.pavilions,43);assert(palace.drawnPavilions>1&&palace.drawnPavilions<palace.pavilions);await shot('参考天宫桌面');
 await page.locator('#atlas-immerse').click();await shot('参考天宫全景');
 await page.evaluate(()=>window.__atlasReview.view([-94,34,32],[80,55,-170]));await shot('参考天宫侧面');
 await page.locator('#atlas-home').click();await page.waitForTimeout(200);await page.locator('#atlas-walk').click();
 const start=(await atlas()).camera;await page.keyboard.down('ArrowUp');await page.waitForTimeout(1600);await page.keyboard.up('ArrowUp');const end=(await atlas()).camera;assert(end[2]<start[2]-10);assert(Math.abs(end[1]-2.1)<.02);await shot('中央广场漫游');
 await page.locator('#atlas-home').click();await page.waitForTimeout(250);
 const frames=await page.evaluate(async()=>{const values=[];let last=performance.now();for(let i=0;i<90;i++){const now=await new Promise(r=>requestAnimationFrame(r));values.push(now-last);last=now;}return values.slice(10).sort((a,b)=>a-b);});
 report.performance={medianMs:frames[Math.floor(frames.length*.5)],p95Ms:frames[Math.floor(frames.length*.95)],state:await atlas()};
 await page.setViewportSize({width:390,height:844});await page.goto(base+'?场景=trayastrimsa&游览=1&画面=空间&验收=1');await page.waitForSelector('#app[data-ready="true"]',{timeout:60000});await page.waitForFunction(()=>window.__atlasReview.state().skyLoaded);await page.waitForTimeout(600);await shot('参考天宫手机');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.locator('#atlas-show-art').click();assert.equal((await atlas()).presentation,'art');await page.locator('#atlas-show-space').click();assert.equal((await atlas()).presentation,'space');
 report.checks.push('参考天宫默认三维，正面、侧面、手机与画卷切换正常；广场可实际行走且接地');
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.failed,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);throw error;}
finally{writeFileSync(folder+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();}
