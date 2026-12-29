import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const folder='work/sacred-soundscape';fs.mkdirSync(folder,{recursive:true});
const manifest=JSON.parse(fs.readFileSync('apps/web/public/soundscapes/manifest.json','utf8'));
const voices=JSON.parse(fs.readFileSync('apps/web/public/voices/manifest.json','utf8'));
const corrected=Object.values(voices.entries).find(e=>e.segmentId==='dz01-pT13p0778a1313-c0022');
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:900},locale:'zh-CN'});
await context.addInitScript(()=>{
 window.__soundProbes=[];
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(destination,...args){
  const result=connect.call(this,destination,...args);
  if(destination instanceof AudioDestinationNode){const analyser=this.context.createAnalyser();analyser.fftSize=2048;connect.call(this,analyser);window.__soundProbes.push(analyser);}
  return result;
 };
});
const page=await context.newPage(),errors=[],failures=[],loadedAudio=new Set(),report={checks:[],samples:[],errors,failures};
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failures.push(r.url());if([200,206].includes(r.status()))loadedAudio.add(new URL(r.url()).pathname);});
const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
const check=label=>{report.checks.push(label);console.log(label);};
const energy=()=>page.evaluate(()=>Math.max(0,...window.__soundProbes.map(a=>{const samples=new Float32Array(a.fftSize);a.getFloatTimeDomainData(samples);return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);})))
try{
 await page.goto((process.env.TEST_URL??'http://127.0.0.1:5173/')+'?法会=地藏经&品=1&句=16');
 await page.waitForSelector('#app[data-ready="true"]');await page.waitForFunction(()=>window.__buddhaReview.getState().voice.available);
 assert.equal((await state()).ambience.context,'uninitialized');assert.equal((await state()).ambience.enabled,false);check('进入页面不自动播放背景');
 await page.locator('#settings').click();assert.equal(await page.locator('#ambience-choice option').count(),16);
 for(const clip of manifest.tracks){
  await page.locator('#ambience-choice').selectOption(clip.id);await page.locator('#ambience-preview').click();
  await page.waitForFunction(id=>window.__buddhaReview.getState().ambience.active.includes(id),clip.id);await page.waitForTimeout(2900);
  const rms=await energy();assert(rms>1e-6,clip.name+' 未检测到音频输出');
  report.samples.push({id:clip.id,name:clip.name,outputRms:rms});
  assert((await state()).ambience.cached<=4);
 }
 check('十六段真实解码播放，逐一测得非零输出；解码缓存最多四段');
 await page.screenshot({path:folder+'/音声设置-桌面.png'});
 await page.locator('#ambience-stop').click();await page.waitForFunction(()=>!window.__buddhaReview.getState().ambience.enabled);assert.equal((await state()).ambience.scheduled,0);
 await page.locator('#ambience-preview').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ambience.preview!==null);await page.locator('#close-panel').click();await page.waitForFunction(()=>!window.__buddhaReview.getState().ambience.enabled);check('停止试听或关闭面板恢复原来的关闭状态');
 await page.locator('#sound').click();
 await page.waitForFunction(()=>{const s=window.__buddhaReview.getState();return s.voice.status==='playing'&&s.ambience.active.length===2&&s.ambience.ducked;});
 assert(loadedAudio.has(corrected.clean?.src??corrected.src),'修正音频需实际载入，包括首次预加载');assert((await state()).ambience.targetGain<.15);assert.match(corrected.speechText,/汝知数否/);assert.match(await page.locator('#verse').innerText(),/汝知数不/);
 check('第十六句实际播放新音频，显示原文不，合成输入否；背景自动压低');
 await page.locator('#settings').click();await page.locator('#ambience-volume').evaluate(e=>{e.value='0';e.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal((await state()).ambience.targetGain,0);assert.equal((await state()).voice.enabled,true);
 await page.locator('#ambience-volume').evaluate(e=>{e.value='55';e.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#close-panel').click();check('可单独将背景静音，人物配音继续');
 await page.locator('#sound').click();await page.locator('#enter-ceremony').click();await page.locator('#ceremony-start').click();
 await page.waitForFunction(()=>{const a=window.__buddhaReview.getState().ambience;return a.active.length===2&&a.foreground.includes('ceremony');});assert((await state()).ambience.targetGain<.15);
 await page.locator('#ceremony-pause').click();assert.equal((await state()).ambience.enabled,false);assert.equal((await state()).ambience.scheduled,0);check('自动法会迎请同样压低背景，暂停后停止调度');
 await page.locator('#ceremony-exit').click();await page.setViewportSize({width:390,height:844});await page.locator('#settings').click();await page.locator('#ambience-choice').scrollIntoViewIfNeeded();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.equal(await page.locator('#panel').evaluate(e=>e.scrollWidth>e.clientWidth),false);
 await page.screenshot({path:folder+'/音声设置-手机.png'});check('手机音声列表、试听及音量控制无横向溢出');
 const strings=await page.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('[aria-label]')).map(e=>e.getAttribute('aria-label'))]);assert.deepEqual(strings.filter(s=>/[A-Za-z]/.test(s)),[]);
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);console.error(error);process.exitCode=1;}
finally{fs.writeFileSync(folder+'/browser-report.json',JSON.stringify(report,null,2)+'\n');await browser.close();}
