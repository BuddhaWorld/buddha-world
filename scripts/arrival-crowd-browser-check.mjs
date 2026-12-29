import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const folder='work/arrival-crowd';fs.mkdirSync(folder,{recursive:true});
const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN'});
await context.addInitScript(()=>{
 window.__arrivalNodes=[];const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(destination,...args){
  const value=connect.call(this,destination,...args);
  if(this instanceof AudioBufferSourceNode&&this.loop&&destination instanceof GainNode){
   const analyser=this.context.createAnalyser();analyser.fftSize=1024;connect.call(destination,analyser);
   const record={gain:destination.gain,analyser,stopped:false};window.__arrivalNodes.push(record);
   const stop=this.stop.bind(this);this.stop=(...args)=>{record.stopped=true;return stop(...args);};
  }
  return value;
 };
});
const page=await context.newPage(),errors=[],requests=[],report={checks:[],errors,requests};
page.on('pageerror',error=>errors.push(error.message));page.on('response',r=>{if(r.status()>=400)requests.push(r.url());});
const state=()=>page.evaluate(()=>window.__buddhaReview.getState().ceremony);
const check=text=>{report.checks.push(text);console.log(text);};
try{
 await page.goto(base+'?法会=地藏经&参会=1');await page.waitForSelector('#app[data-ready="true"]',{timeout:45000});
 const initial=await state();assert.equal(initial.arrivalMist,1);assert.equal(initial.arrival.stage,'silent');assert.equal(initial.arrival.playing,false);check('直接打开链接不自动出声');
 await page.evaluate(()=>{
  window.__arrivalSamples=[];window.__arrivalTimer=setInterval(()=>{
   const c=window.__buddhaReview?.getState().ceremony;if(!c)return;
   const node=window.__arrivalNodes.at(-1);let rms=0;
   if(node&&!node.stopped){const data=new Float32Array(1024);node.analyser.getFloatTimeDomainData(data);rms=Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length);}
   window.__arrivalSamples.push({time:performance.now(),step:c.step,seat:c.seatingProgress,mist:c.arrivalMist,...c.arrival,actualGain:node?.gain.value??0,outputRms:rms,stopped:node?.stopped??true});
  },50);
 });
 await page.locator('#ceremony-start').click();await page.waitForFunction(()=>window.__arrivalSamples.some(s=>s.stage==='gathering'&&s.playing&&s.outputRms>1e-6));
 await page.waitForFunction(()=>window.__arrivalSamples.some(s=>s.stage==='silent'&&s.progress===1&&s.seat===1),null,{timeout:30000});
 await page.evaluate(()=>clearInterval(window.__arrivalTimer));const samples=await page.evaluate(()=>window.__arrivalSamples);report.samples=samples;
 const fading=samples.filter(s=>s.stage==='seating'&&s.playing);assert(fading.length>=3);assert(fading.some(s=>s.step==='welcome-a'),'从第一段请坐时开始淡出');
 assert(fading.at(-1).targetGain<fading[0].targetGain*.2);assert(fading.at(-1).actualGain<fading[0].actualGain*.3);
 assert(fading.some(s=>s.mist>0&&s.mist<1));assert.equal((await state()).arrivalMist,0);check('入口白雾随落座渐散，听经时近雾清除');
 const settled=samples.find(s=>s.progress===1&&s.stage==='silent');assert(settled.stopped&&settled.targetGain===0&&!settled.playing);
 await page.screenshot({path:folder+'/落座后安静.png'});check('正常速度下真实人群音输出，第一段请坐起随座席进度渐弱，坐稳停止源节点');
 await page.locator('#ceremony-pause').click();await page.locator('#ceremony-pause').click();await page.waitForTimeout(500);assert.equal((await state()).arrival.playing,false);check('已落座后暂停再继续不会重播人群声');
 await page.locator('#ceremony-exit').click();await page.evaluate(()=>window.__buddhaReview.go(4));await page.locator('#enter-ceremony').click();
 await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.arrival.playing);check('通过入席按钮进入时主动开启人群声');
 await page.locator('#ceremony-entry-record').click();assert.equal((await state()).arrival.playing,false);assert.equal((await state()).arrival.targetGain,0);await page.locator('#choir-close').click();
 await page.locator('#ceremony-continue').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.phase==='scripture');assert.equal((await state()).arrival.stage,'silent');check('录音界面静音，直接从当前经句听起不残留人群声');
 await page.locator('#ceremony-exit').click();await page.locator('#enter-ceremony').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.arrival.playing);
 await page.locator('#ceremony-exit').click();assert.equal((await state()).arrival.stage,'silent');await page.waitForTimeout(500);assert.equal((await state()).arrival.playing,false);check('再次入席可重新播放，离席后清理全部人群音');
 const reduced=await browser.newContext({viewport:{width:390,height:844},locale:'zh-CN'});await reduced.addInitScript(()=>localStorage.setItem('buddha-world:settings:v1',JSON.stringify({reduced:true})));
 const mobile=await reduced.newPage();mobile.on('pageerror',error=>errors.push(error.message));await mobile.goto(base+'?法会=地藏经&参会=1');await mobile.waitForSelector('#app[data-ready="true"]',{timeout:45000});await mobile.locator('#ceremony-start').click();
 await mobile.waitForFunction(()=>{const c=window.__buddhaReview.getState().ceremony;return c.phase==='welcome'&&c.seatingProgress===1&&c.arrival.stage==='silent';},{},{timeout:30000});
 assert.equal(await mobile.locator('#ceremony-walk').innerText(),'自由行走');await mobile.screenshot({path:folder+'/手机减少动态落座.png'});assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await mobile.locator('#ceremony-pause').click();check('手机减少动态时落座立即静音，按钮状态一致、布局无溢出');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);console.error(error);process.exitCode=1;}
finally{fs.writeFileSync(folder+'/browser-report.json',JSON.stringify(report,null,2)+'\n');await browser.close();}
