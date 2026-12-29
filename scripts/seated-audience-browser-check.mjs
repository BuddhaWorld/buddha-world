import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';

const base=process.env.TEST_URL??'http://127.0.0.1:4177/',out='work/white-gold-review';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[],failed=[],checks=[];
const fixtures=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
 const ready=async()=>{await page.waitForSelector('#app[data-ready=true]',{timeout:60000});await page.waitForFunction(()=>window.__buddhaReview.getState().artReady);};
 const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
 const capture=async name=>{await page.waitForTimeout(350);await page.screenshot({path:out+'/'+name+'.png'});};
 await page.goto(base+'?法会=地藏经&品=1&句=1&验收=1');await ready();await capture('白金天宫');
 await page.evaluate(()=>window.__buddhaReview.view(0,1.34,5.5,[-8,.85,5]));await capture('花卉近景');
 await page.locator('#enter-ceremony').click();await ready();const entered=await state();assert(entered.audience.companions>=1&&entered.audience.companions<=10);await capture('入席白雾');
 await page.locator('#ceremony-start').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.phase==='welcome');await page.locator('#ceremony-listen').click();await page.locator('#ceremony-pause').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.presence.connected);
 await page.waitForTimeout(4200);const initial=await state();assert.equal(initial.audience.companions,entered.audience.companions);assert.equal(initial.audience.visible,initial.audience.companions);assert.equal(initial.audience.supports,initial.audience.visible+1);assert(initial.nearParticipants.every(p=>p.support&&p.source==='cast/seated-listeners.png'));
 const namesOf=s=>s.audience.members.filter(p=>p.companion).map(p=>p.label);
 const names=namesOf(initial);
 assert.deepEqual(names,namesOf(entered));assert.equal(new Set(names).size,names.length);
 assert(names.every(label=>/^同听道友·\d{4}$/.test(label)));
 const tags=page.locator('.listener-label[data-companion="true"]');
 assert.deepEqual(await tags.allTextContents(),names);assert(await page.locator('.listener-label:not([hidden])').count()>0);
 await capture('佛前同听道友');
 await page.locator('#ceremony-people').click();await page.locator('#presence-observe').click();await capture('望向会众');
 await page.evaluate(()=>window.__buddhaReview.view(.08,1.23,4.3,[-3.2,1,4.5]));await capture('坐姿与承托');checks.push('每次入席一至十位坐姿陪伴，入席、聆听、暂停不重抽，每位有独立承托');
 for(let i=0;i<80;i++){
  const p={id:randomUUID(),session:randomUUID(),proof:randomBytes(32).toString('hex'),state:'listening'};fixtures.push(p);
  const r=await fetch(base+'api/choir/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});assert(r.ok);
 }
 await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.presence.count===81,null,{timeout:12000});const many=await state();assert.equal(many.audience.visible,63);assert.equal(many.audience.supports,64);assert(many.audience.members.some(p=>p.position[1]>1&&p.support==='莲台'));assert.equal(many.audience.companions,initial.audience.companions);assert.deepEqual(namesOf(many),names);
 await page.evaluate(()=>window.__buddhaReview.view(0,1.23,42,[0,10,-4]));await capture('六十三位与空中莲座');
 await page.locator('#ceremony-people').click();assert.equal(await page.locator('#ceremony-people').innerText(),'同听道友');assert((await page.locator('#presence-note').innerText()).includes('当前在线 81 人'));assert.equal(await page.locator('#presence-list li').count(),81);assert.doesNotMatch(await page.locator('.presence-dialog').innerText(),/陪伴|听法人/);await capture('同听道友名单');await page.locator('#presence-close').click();checks.push('八十一位实际在线仍完整统计，可见会众含陪伴恰为六十三位，空中会众有莲台');
 const chapter=JSON.parse(readFileSync('content/sutras/dizang-jing/chapters/01-daolitian/scripture.json'));
 for(const [name,id]of[['长者往昔会众','elder-vow'],['塔寺会众','remembering'],['居舍会众','meditation'],['业海会众','ocean']]){
  const index=chapter.sections.find(s=>s.id===id).startIndex;await page.evaluate(i=>window.__buddhaReview.go(i),index);await ready();const s=await state();assert.equal(s.audience.companions,initial.audience.companions);assert(s.audience.visible<=20);assert.deepEqual(namesOf(s),names);assert(s.audience.members.every(p=>Math.abs(p.position[0])>=3.6&&p.support));await capture(name);
 }
 checks.push('四类小故事保留本次陪伴，侧方坐姿有承托，不占中央讲述通道');
 for(const [chapter,verse]of[[3,12],[5,8]]){await page.evaluate(n=>window.__buddhaReview.chapter(n),chapter);await page.evaluate(i=>window.__buddhaReview.go(i),verse-1);await ready();const s=await state();assert(s.artwork&&s.audience.visible<=20&&s.audience.members.every(p=>p.support));await capture(`第${chapter}品地狱会众`);}
 checks.push('第三、第五品地狱讲述图保留，侧方听众有承托');
 await page.setViewportSize({width:390,height:844});await page.locator('#ceremony-people').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await capture('手机同听名单');await page.locator('#presence-close').click();checks.push('手机同听道友名单和入口无横向溢出');
 await page.locator('#ceremony-exit').click();await page.setViewportSize({width:1440,height:900});
 let previous=names;
 for(let i=0;i<4;i++){
  await page.locator('#enter-ceremony').click();const s=await state();assert(s.audience.companions>=1&&s.audience.companions<=10);
  assert(namesOf(s).every(label=>!previous.includes(label)));previous=namesOf(s);
  await page.locator('#ceremony-exit').click();assert.equal(await tags.count(),0);
 }
 checks.push('头顶显示同听道友及编号，暂停、心跳、转场均保留，离席重入重新抽取');
 await page.reload();await ready();assert.equal((await state()).ceremony.phase,'entry');assert((await state()).audience.companions>=1&&(await state()).audience.companions<=10);await capture('刷新后重新入席');checks.push('反复离席入席和刷新均重新安排，刷新仍停在入席界面');
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 writeFileSync(out+'/audience-report.json',JSON.stringify({status:'通过',checks,errors,failed,online:81,visible:63,browser:browser.version()},null,2));console.log(checks.join('\n'));
}catch(e){writeFileSync(out+'/audience-report.json',JSON.stringify({status:'失败',checks,errors,failed,error:String(e)},null,2));throw e;}
finally{await Promise.all(fixtures.map(p=>fetch(base+'api/choir/presence/leave',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)})));await browser.close();}
