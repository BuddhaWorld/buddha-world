import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {testWave} from '../tests/helpers/choir-wave.mjs';
import {CONSENT_VERSION} from './choir-store.mjs';
const output='work/choir-admin';await fs.mkdir(output,{recursive:true});
const temporary=await fs.mkdtemp(path.join(tmpdir(),'choir-admin-browser-')),base='http://127.0.0.1:4181';
const server=spawn('npm',['run','preview','--','--port','4181','--strictPort'],{env:{...process.env,CHOIR_STORE_DIR:path.join(temporary,'library')},stdio:'ignore'});
const report={status:'进行中',checks:[],errors:[]};let browser;
const check=text=>{report.checks.push(text);console.log(text);};
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+'/choir-admin.html')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'zh-CN'}),page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));
 const shot=async name=>page.screenshot({path:output+'/'+name+'.png',fullPage:true});
 await page.goto(base+'/choir-admin.html');await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('已连接'));
 await shot('空音源库');assert(await page.locator('#generate').isDisabled());assert.equal(await page.locator('[data-record]').count(),0);check('空库清楚提示提交位置，未选择音源时不能生成');
 const upload=async(piece,frequency)=>{const r=await fetch(base+'/api/choir/contributions',{method:'POST',headers:{'Content-Type':'audio/wav','X-Choir-Piece':piece,'X-Choir-Consent':CONSENT_VERSION},body:testWave(10,frequency)});assert.equal(r.status,201);return r.json();};
 const a=await upload('opening',220),b=await upload('opening',330);await upload('dedication',440);
 await page.locator('#refresh').click();await page.waitForSelector(`[data-record="${a.id}"]`);assert.equal(await page.locator('[data-record]').count(),2);
 const row=page.locator(`[data-record="${a.id}"]`);await row.locator('audio').evaluate(a=>a.play());await page.waitForFunction(id=>document.querySelector(`[data-record="${id}"] audio`).currentTime>.2,a.id);await row.locator('audio').evaluate(a=>a.pause());
 const downloaded=page.waitForEvent('download');await row.getByText('下载原音',{exact:true}).click();const download=await downloaded;assert(download.suggestedFilename().endsWith('.wav'));check('真实上传写入隔离库，刷新后可试听和下载原音');
 await row.locator('[data-role]').click();assert(await page.locator('#confirm-action').isDisabled());await page.locator('#confirm-consent').check();await page.locator('#confirm-action').click();await page.waitForFunction(id=>document.querySelector(`[data-record="${id}"] .role`).textContent==='作者本人',a.id);
 await page.locator(`[data-select="${a.id}"]`).check();await page.locator('#include-guide').check();await page.locator('#generate').click();await page.waitForSelector('[data-publish]',{timeout:30000});assert.equal((await(await fetch(base+'/api/choir/status')).json()).mixes.length,0);check('作者标记需要确认；生成作者与合成伴诵试听稿时不会立即发布');
 await page.locator('[data-publish]').first().click();assert(await page.locator('#confirm-action').isDisabled());await page.locator('#confirm-consent').check();await page.locator('#confirm-action').click();await page.waitForFunction(()=>document.querySelector('#confirm-error').textContent.includes('先'));
 await page.locator('#confirm-body audio').evaluate(a=>a.play());await page.waitForFunction(()=>document.querySelector('#confirm-body audio').currentTime>2.2);await shot('发布前确认');await page.locator('#confirm-action').click();await page.waitForSelector('#unpublish');
 const mix=(await(await fetch(base+'/api/choir/status')).json()).mixes[0];assert.equal(mix.renderMode,'author-duet');assert.equal(mix.people,1);assert.equal(mix.authorIncluded,true);assert((await page.locator('#published').innerText()).includes('作者领诵'));
 await page.reload();await page.waitForSelector('#unpublish');assert((await page.locator(`[data-record="${a.id}"] .status`).innerText()).includes('已加入'));await shot('桌面音源管理');check('试听与勾选确认后发布，页面重开仍保留录音、试听稿与收录状态');
 await page.setViewportSize({width:390,height:844});await shot('手机音源管理');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.locator('#piece').selectOption('dedication');assert.equal(await page.locator('[data-record]').count(),1);await page.locator('#piece').selectOption('opening');check('手机布局无横向溢出，段落筛选正确');
 await context.addInitScript(()=>{window.__testAudios=[];const OriginalAudio=window.Audio;window.Audio=class extends OriginalAudio{constructor(...args){super(...args);window.__testAudios.push(this);this.addEventListener('play',()=>this.playbackRate=8);}};});
 const assembly=await context.newPage();assembly.on('pageerror',e=>report.errors.push(e.message));await assembly.setViewportSize({width:1440,height:900});await assembly.goto(base+'/?法会=地藏经&参会=1');await assembly.waitForSelector('#app[data-ready="true"]',{timeout:60000});await assembly.locator('#ceremony-start').click();
 await assembly.waitForFunction(()=>window.__testAudios.some(a=>a.src.includes('/api/choir/mixes/opening')&&!a.paused&&a.currentTime>0),null,{timeout:45000});
 const voices=await assembly.evaluate(()=>window.__testAudios.filter(a=>!a.paused&&!a.ended&&a.src.includes('opening')).map(a=>a.src));assert.equal(voices.length,1,'整段作者合声不能再叠加旧双人领诵');await assembly.locator('#ceremony-pause').click();await assembly.screenshot({path:output+'/法会作者领诵.png'});await assembly.close();check('法会实际播放作者与伴诵整段，未重复叠加旧领诵');
 await page.bringToFront();await page.setViewportSize({width:1440,height:1000});await page.locator('#unpublish').click();await page.locator('#confirm-action').click();await page.waitForFunction(()=>!document.querySelector('#unpublish'));assert.equal((await(await fetch(base+'/api/choir/status')).json()).mixes.length,0);assert.equal(await page.locator('[data-draft]').count(),1);check('暂停使用会停止法会合声，同时保留原音与试听稿');
 const withdrawal=await fetch(base+'/api/choir/contributions/'+a.id,{method:'DELETE',headers:{Authorization:'Bearer '+a.token}});assert.equal(withdrawal.status,200);await page.locator('#refresh').click();await page.waitForFunction(id=>document.querySelector(`[data-record="${id}"] .status`).textContent==='已撤回',a.id);assert.equal(await page.locator('[data-publish]').count(),0);assert(await page.locator(`[data-select="${a.id}"]`).isDisabled());check('玩家撤回后不可试听原音、勾选或重新发布相关试听稿');
 await page.route('**/api/choir/admin/library',route=>route.abort());await page.locator('#refresh').click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('未能连接'));assert(await page.locator('#generate').isDisabled());await page.unroute('**/api/choir/admin/library');await page.locator('#refresh').click();await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('已连接'));check('断线提示明确，恢复连接后可继续整理');
 assert.deepEqual(report.errors,[]);report.status='通过';report.note='录音均为隔离临时库中的合成测试波形；未录制麦克风或改动实际音源库。';
}catch(error){report.status='失败';report.failure=String(error);process.exitCode=1;console.error(error);}
finally{await fs.writeFile(output+'/browser-report.json',JSON.stringify(report,null,2)+'\n');await browser?.close();server.kill('SIGTERM');await fs.rm(temporary,{recursive:true,force:true});}
