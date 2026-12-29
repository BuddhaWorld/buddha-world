import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';

const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const output=process.argv[2]??'work/assembly-speed/current';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1600,height:900},locale:'zh-CN'});
const report={browser:browser.version(),errors:[],samples:[]};
page.on('pageerror',e=>report.errors.push(e.message));
page.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,300));});
// Do not add a benchmark guest to the user's live congregation.
await page.route('**/api/choir/presence**',r=>r.fulfill({json:{available:true,localOnly:true,capacity:null,people:[]}}));
async function sample(name,move,frames=120){
 const result=await page.evaluate(async ({move,frames})=>{
  const canvas=document.querySelector('#world'),review=window.__buddhaReview;
  const times=[],calls=[],triangles=[],glow=[];
  let prev;
  for(let i=0;i<=frames;i++){
   const now=await new Promise(resolve=>requestAnimationFrame(resolve));
   if(i>0)times.push(now-prev);
   prev=now;
   if(i>0){
    const s=review.getState();
    calls.push(s.calls);triangles.push(s.triangles);glow.push(s.bloom);
   }
   if(move)canvas.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,buttons:1,clientX:800+280*Math.sin(i*Math.PI*2/frames),clientY:450+42*Math.sin(i*Math.PI*4/frames)}));
  }
  const avg=a=>Math.round(a.reduce((x,y)=>x+y,0)/a.length*100)/100;
  const sorted=times.toSorted((a,b)=>a-b);
  const s=review.getState();
  return {buffer:[canvas.width,canvas.height],phase:s.ceremony.phase,scene:s.sceneId,companions:s.audience.companions,meanMs:avg(times),medianMs:sorted[frames/2],p95Ms:sorted[Math.floor(frames*.95)],slow:times.filter(t=>t>25).length,frames,calls:avg(calls),triangles:avg(triangles),peakTriangles:Math.max(...triangles),bloom:avg(glow),maxMs:Math.max(...times)};
 },{move,frames});
 report.samples.push({name,...result});console.log(name,result.meanMs,result.p95Ms,result.slow,result.calls,result.triangles,result.bloom);
 assert.deepEqual(result.buffer,[2560,1440]);
}
try{
 const started=Date.now();
 for(let attempt=0;attempt<2;attempt++){
  if(attempt)await page.goto('about:blank');
  await page.goto(base+'?法会=地藏经&参会=1&品=1&句=7');
  await page.waitForSelector('#app[data-ready="true"]',{timeout:60000});
  await page.waitForFunction(()=>window.__buddhaReview.getState().artReady);
  if(await page.locator('#ceremony-continue').isVisible())break;
 }
 report.readyMs=Date.now()-started;
 report.buildMs=await page.evaluate(()=>window.__buddhaReview.getState().sceneBuildMs);
 await page.locator('#ceremony-continue').click();
 await page.locator('#ceremony-pause').click();
 await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.seatingProgress===1);
 await page.waitForTimeout(1600);
 await sample('落座',false);
 await page.screenshot({path:output+'/落座.png'});
 // Keep a real pointer down during the scripted drag for pointer capture.
 await page.mouse.move(800,450);await page.mouse.down();
 await sample('转头',true);
 await page.mouse.up();
 await page.waitForTimeout(320);
 await sample('回正',false);
 await page.screenshot({path:output+'/回正.png'});
 if(process.env.CHECK_STORY){
  await page.evaluate(()=>window.__buddhaReview.go(91));
  await page.waitForFunction(()=>window.__buddhaReview.getState().artReady);await page.waitForTimeout(2400);
  await sample('业海',false);await page.screenshot({path:output+'/业海.png'});
 }
 const [seat,turn,settled]=report.samples;
 assert(turn.peakTriangles>seat.triangles*1.3,'回放未触发视角移动和倒影更新');
 assert(settled.peakTriangles<seat.triangles*1.1,'落座后仍在重复绘制倒影');
 assert.deepEqual(report.errors,[]);
 console.log('build',report.buildMs,'ready',report.readyMs);
}finally{
 writeFileSync(output+'/report.json',JSON.stringify(report,null,2)+'\n');
 await browser.close();
}
