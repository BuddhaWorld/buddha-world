import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
const output='work/participatory-assembly';await fs.mkdir(output,{recursive:true});const dir=await fs.mkdtemp(path.join(tmpdir(),'presence-browser-'));
const base='http://127.0.0.1:4178/',server=spawn('npm',['run','preview','--','--port','4178','--strictPort','--bypass-lock'],{env:{...process.env,CHOIR_STORE_DIR:dir},stdio:'ignore'});let browser;const report={checks:[],errors:[],status:'进行中'};
const check=s=>{report.checks.push(s);console.log(s);};
try{
 for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({channel:'chrome',headless:true});const a=await browser.newContext({viewport:{width:1440,height:900}}),b=await browser.newContext({viewport:{width:390,height:844}});
 const open=async context=>{const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(base+'?法会=地藏经&参会=1&句=1&品=1');await page.waitForSelector('#app[data-ready="true"]',{timeout:40000});await page.locator('#ceremony-start').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.phase==='welcome');await page.locator('#ceremony-listen').click();await page.locator('#ceremony-pause').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.presence.connected,null,{timeout:10000});return page;};
 const state=page=>page.evaluate(()=>window.__buddhaReview.getState().ceremony.presence);
 const first=await open(a),second=await open(b);await first.waitForFunction(()=>window.__buddhaReview.getState().ceremony.presence.count===2,null,{timeout:12000});
 const s1=await state(first),s2=await state(second);assert.notEqual(s1.self.id,s2.self.id);assert.deepEqual(s1.members.map(p=>[p.id,p.seat]),s2.members.map(p=>[p.id,p.seat]));check('两个独立参会者看到相同的在线编号、人数与唯一座席');
 assert.equal(await first.locator('#ceremony-people').innerText(),'同听道友');assert.match(s2.self.label,/^同听道友·\d{6,}$/);
 await first.locator('#ceremony-people').click();assert.equal(await first.locator('#presence-title').innerText(),'同听道友');assert.doesNotMatch(await first.locator('.presence-dialog').innerText(),/陪伴|听法人/);assert((await first.locator('#presence-list').innerText()).includes(s2.self.label));await first.screenshot({path:output+'/同听名单桌面.png'});await first.locator('#presence-list button').click();const other=first.locator('.listener-label[data-listener="'+s2.self.id+'"]');await other.waitFor({state:'visible'});assert.equal(await other.innerText(),s2.self.label);await first.screenshot({path:output+'/同听座席实景.png'});check('名单可望向另一位同听道友，场景显示同一编号的座席标记');
 await second.locator('#ceremony-people').click();await second.screenshot({path:output+'/同听名单手机.png'});assert.equal(await second.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await second.locator('#presence-close').click();check('手机同听名单与入口可用');
 const third=await open(a);await third.waitForFunction(()=>window.__buddhaReview.getState().ceremony.presence.count===2);assert.equal((await state(third)).self.id,s1.self.id);assert.equal((await state(third)).self.label,s1.self.label);await third.close();await first.waitForTimeout(1500);assert.equal((await state(first)).count,2);check('同浏览器多窗口合并为一位，关闭其中一个窗口保留本人座席');
 await second.locator('#ceremony-exit').click();await first.waitForFunction(()=>window.__buddhaReview.getState().ceremony.presence.count===1,null,{timeout:12000});assert.equal(await other.count(),0);assert(await first.locator('.listener-label[data-companion="true"]').count()>0);check('离开法会广播离席，其他人及时移除编号与座席');
 const phaseBeforeDrop=(await first.evaluate(()=>window.__buddhaReview.getState())).ceremony.phase;
 await first.route('**/api/choir/presence',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'同听暂时断开。'})}));await first.waitForFunction(()=>document.querySelector('#ceremony-people').title.includes('听经可以继续'),null,{timeout:12000});assert.equal(await first.locator('#ceremony-people').innerText(),'同听道友');await first.locator('#ceremony-people').click();assert.match(await first.locator('#presence-note').innerText(),/同听暂时断开/);assert.equal((await first.evaluate(()=>window.__buddhaReview.getState())).ceremony.phase,phaseBeforeDrop);check('同听服务断开有明确提示，个人听经流程仍保留');
 assert.deepEqual(report.errors,[]);report.status='通过';
}catch(error){report.status='失败';report.failure=String(error);console.error(error);process.exitCode=1;}
finally{await fs.writeFile(output+'/presence-browser-report.json',JSON.stringify(report,null,2)+'\n');await browser?.close();server.kill('SIGTERM');await fs.rm(dir,{recursive:true,force:true});}
