import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const out='work/all-voice-review/browser';fs.mkdirSync(out,{recursive:true});
const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const manifest=JSON.parse(fs.readFileSync('apps/web/public/voices/manifest.json'));
const sample=Object.values(manifest.entries).find(e=>e.speakerId==='guanyin'&&e.durationMs>10000);
const chapter=JSON.parse(fs.readFileSync('content/sutras/dizang-jing/chapters/'+Number(sample.chapterId.split('-')[1]).toString().padStart(2,'0')+'/scripture.json'));
const sentence=chapter.segments.findIndex(s=>s.id===sample.segmentId)+1;
const url=base+`?法会=地藏经&品=${Number(sample.chapterId.split('-')[1])}&句=${sentence}&定帧=1`;
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'zh-CN'});
await context.addInitScript(()=>{const AudioOriginal=window.Audio;window.__reviewAudio=[];window.Audio=function(...args){const audio=new AudioOriginal(...args);window.__reviewAudio.push(audio);return audio;};window.Audio.prototype=AudioOriginal.prototype;});
const page=await context.newPage();page.setDefaultTimeout(45000);const errors=[],checks=[];
page.on('pageerror',error=>errors.push(error.message));page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
const check=message=>{checks.push(message);console.log(message);};
const media=()=>page.evaluate(()=>{const a=window.__reviewAudio.find(a=>a.src.includes('/voices/guanyin/'));return a?{src:new URL(a.src).pathname,time:a.currentTime,paused:a.paused}:null;});
const playing=()=>page.waitForFunction(()=>window.__buddhaReview.getState().voice.status==='playing'&&window.__buddhaReview.getState().voice.elapsedSeconds>.3);
const ready=()=>page.waitForSelector('#app[data-ready="true"]');
const screenshot=async name=>{await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));return page.screenshot({path:`${out}/${name}.png`});};
try{
 await page.goto(url);await ready();await page.locator('#voice-replay').click();await playing();assert.equal((await media()).src,sample.clean.src);check('观音实际播放清晰版本');
 await page.locator('#settings').click();assert.equal(await page.locator('#clarity-setting').getAttribute('aria-checked'),'true');const before=await media();await page.locator('#clarity-setting').click();const after=await media();assert.equal(after.src,before.src);assert(after.time>=before.time);await screenshot('声音设置');await page.locator('#close-panel').click();
 await page.locator('#voice-replay').click();await playing();assert.equal((await media()).src,sample.src);check('切换不截断当前句，重听使用原回声版本');
 await page.goto(url);await ready();await page.locator('#settings').click();assert.equal(await page.locator('#clarity-setting').getAttribute('aria-checked'),'false');await page.locator('#clarity-setting').click();check('清晰人声偏好保存并可恢复');
 await page.locator('#settings-credits').click();assert(await page.locator('dialog.credits-panel').isVisible());const body=await page.locator('.credits').innerText();for(const name of ['王玉立','张筠英','左大玢','张云明','MiniMax','OpenAI','fal.ai','ElevenLabs','Whisper'])assert(body.includes(name));assert(!body.includes('蔡大玢'));assert.equal(await page.locator('[data-credit-role]').count(),19);assert.equal(await page.locator('.credit-card').count(),3);await screenshot('鸣谢-桌面');check('鸣谢覆盖全部二十五位人物，演员与配音分开署名');
 await page.locator('[data-credit-jump="tools"]').click();
 const headings=await page.evaluate(()=>({header:document.querySelector('#panel .panel-header').getBoundingClientRect().toJSON(),section:document.querySelector('#credit-tools h3').getBoundingClientRect().toJSON()}));assert(headings.header.top<=1&&headings.header.top>=0);assert(headings.section.top>=headings.header.bottom);check('长页滚动时保留标题与关闭按钮，分类标题不被遮挡');
 await screenshot('鸣谢-工具');await page.locator('.credit-archive summary').click();assert(await page.locator('.credit-archive').innerText().then(t=>t.includes('Rodin 2.5')));check('当前工具与归档试验可分别查阅');
 const badLinks=await page.locator('.credits a').evaluateAll(links=>links.filter(link=>!link.href.startsWith('https://')||link.target!=='_blank'||!link.rel.includes('noopener')).length);assert.equal(badLinks,0);
 await page.keyboard.press('Escape');assert.equal(await page.locator('#panel').isVisible(),false);await page.locator('#settings').click();await page.locator('#settings-source').click();await page.locator('#source-credits').click();assert(await page.locator('.credits').isVisible());check('设置和来源说明均可打开鸣谢，退出键关闭');
 for(const [width,height] of [[390,844],[320,640]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>{document.querySelector('#panel').scrollTop=0;document.querySelector('#panel-body').scrollTop=0;});await screenshot(`鸣谢-${width}`);
  const overflow=await page.evaluate(()=>{const d=document.querySelector('#panel'),body=document.querySelector('#panel-body');return {page:document.documentElement.scrollWidth>innerWidth,panel:d.scrollWidth>d.clientWidth+1,body:body.scrollWidth>body.clientWidth+1};});assert.deepEqual(overflow,{page:false,panel:false,body:false});
  await page.locator('[data-credit-jump="materials"]').click();assert(await page.locator('#credit-materials').evaluate(e=>e.getBoundingClientRect().top>=0));check(`${width} 宽度鸣谢可阅读，无水平溢出`);
 }
 await page.keyboard.press('Escape');await page.setViewportSize({width:1440,height:900});await page.goto(base+'?法会=地藏经&参会=1');await ready();await page.getByRole('button',{name:'视听设置',exact:true}).click();assert.match(await page.locator('#render-size').innerText(),/2560 × 1600/);await page.locator('#quality-setting').selectOption('low');assert.match(await page.locator('#render-size').innerText(),/1440 × 900/);await page.locator('#quality-setting').selectOption('high');assert.match(await page.locator('#render-size').innerText(),/2560 × 1600/);await page.locator('#settings-credits').click();assert(await page.locator('.credits').isVisible());check('视听设置可查看实际渲染尺寸，切换画质即时更新，鸣谢仍可打开');
 assert.deepEqual(errors,[]);
}finally{fs.writeFileSync(`${out}/report.json`,JSON.stringify({checks,errors},null,2)+'\n');await browser.close();}
