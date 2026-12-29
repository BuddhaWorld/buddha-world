import {chromium} from '@playwright/test';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));
const report={checks:[],angles:[],errors};mkdirSync('work/screenshots/figures',{recursive:true});
try{
 await p.goto((process.env.TEST_URL??'http://127.0.0.1:4177/')+'?品=1&句=1&定帧=1&验收=1');await p.waitForSelector('#app[data-ready=true]');
 const initial=await p.evaluate(()=>window.__buddhaReview.getState());const bh=initial.figures.find(f=>f.id==='shakyamuni').height;assert.equal(initial.figures.length,8);
 for(const f of initial.figures){assert.equal(f.layers,1);assert.equal(f.depth,0);assert.equal(f.rays,f.id==='shakyamuni');if(!['shakyamuni','maya'].includes(f.id))assert(Math.abs(f.height/bh-.5)<.01);}
 for(let i=0;i<24;i++){
  await p.evaluate(a=>window.__buddhaReview.view(a,1.4,60),i*Math.PI/12);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const s=await p.evaluate(()=>window.__buddhaReview.getState());for(const f of s.figures){assert.equal(f.layers,1);assert.equal(f.depth,0);}report.angles.push({angle:i*15,figures:s.figures});
  if(i%3===0)await p.screenshot({path:`work/screenshots/figures/人物环绕${i*15}度.png`});
 }
 await p.evaluate(()=>window.__buddhaReview.go(84));await p.waitForFunction(()=>window.__buddhaReview.getState().artReady);for(let i=0;i<12;i++){await p.evaluate(a=>window.__buddhaReview.view(a,1.43,22),i*Math.PI/6);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const s=await p.evaluate(()=>window.__buddhaReview.getState());assert(s.figures.filter(f=>f.id!=='wudu').every(f=>f.layers===1&&f.depth===0));assert(s.figures.find(f=>f.id==='wudu').prerendered&&s.figures.find(f=>f.id==='wudu').grounded);if(i%3===0)await p.screenshot({path:`work/screenshots/figures/无毒环绕${i*30}度.png`});}
 report.checks.push('八位天宫主角保持单层彩绘；无毒鬼王统一为落地的写实立绘','六位主要菩萨仍为主佛一半高度','二十四个天宫角度没有启用挤压或叠层；十二个角度验证无毒立绘落地');assert.deepEqual(errors,[]);report.status='通过';
}catch(e){report.status='失败';report.failure=String(e);throw e;}finally{writeFileSync('work/figure-browser-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks,errors,failure:report.failure}));await b.close();}
