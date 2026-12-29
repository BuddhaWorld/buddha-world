import {chromium} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('work',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'}),errors=[];
try{page.on('pageerror',e=>errors.push(e.message));await page.goto((process.env.TEST_URL??'http://127.0.0.1:4177/')+'?品=1&句=1');await page.waitForSelector('#app[data-ready="true"]',{timeout:60000});
await page.locator('#settings').click();await page.locator('#quality-setting').selectOption('high');await page.locator('#close-panel').click();await page.waitForTimeout(500);
const state=()=>page.evaluate(()=>window.__buddhaReview.getState());assert.equal((await state()).damping,false);
const timings=page.evaluate(()=>new Promise(resolve=>{const a=[];let last=performance.now();function frame(t){a.push(t-last);last=t;if(a.length<220)requestAnimationFrame(frame);else resolve(a.slice(10));}requestAnimationFrame(frame);}));
await page.mouse.move(720,330);await page.mouse.down();for(let i=0;i<120;i++){await page.mouse.move(720+Math.sin(i*.045)*210,330+Math.cos(i*.045)*32);await page.waitForTimeout(8);}
const drag=await state();assert.equal(drag.interacting,true);assert.equal(drag.bloom,false);assert(drag.portalVideos.every(v=>v.paused!==false));
const held=drag.camera;await page.waitForTimeout(200);assert((await state()).camera.every((n,i)=>Math.abs(n-held[i])<1e-7),'鼠标停下后视角仍移动');
await page.mouse.up();const released=(await state()).camera;await page.waitForTimeout(350);assert((await state()).camera.every((n,i)=>Math.abs(n-released[i])<1e-7),'松开鼠标后仍有惯性');
const times=await timings,sorted=times.toSorted((a,b)=>a-b),r={browser:browser.version(),viewport:'1440×900',quality:'细致',motion:'连续拖动，停手与松手后检查零漂移',frames:times.length,medianMs:sorted[Math.floor(times.length*.5)],p95Ms:sorted[Math.floor(times.length*.95)],averageMs:times.reduce((a,b)=>a+b,0)/times.length,over33ms:times.filter(t=>t>33.5).length,drag,state:await state(),zeroDrift:true,errors};
await page.screenshot({path:'work/screenshots/优化后宫阙细节.png'});await page.evaluate(()=>new Promise(resolve=>{let remaining=65;function stress(){const start=performance.now();while(performance.now()-start<30){}if(--remaining)requestAnimationFrame(stress);else resolve();}requestAnimationFrame(stress);}));const fallback=await state();const buffer=await page.locator('#world').evaluate(canvas=>[canvas.width,canvas.height]);assert.deepEqual(buffer,[2560,1600]);assert(fallback.adaptiveScale<1,'持续慢帧没有触发自动减负');assert.equal(fallback.bloom,false);r.adaptiveFallback={simulatedLoad:true,buffer,scale:fallback.adaptiveScale,bloom:fallback.bloom};writeFileSync(process.argv[2]||'work/performance-current.json',JSON.stringify(r,null,2));console.log(JSON.stringify(r));assert.deepEqual(errors,[]);}finally{await browser.close();}
