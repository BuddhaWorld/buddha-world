import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';

const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const dir=process.argv[2]??'work/story-flight/browser';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[],shots=[];
try{
 for(const phone of [false,true]){
  const page=await browser.newPage({locale:'zh-CN',hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1600,height:900},deviceScaleFactor:phone?2:1.6});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300));});
  await page.route('**/api/choir/presence**',r=>r.fulfill({json:{available:true,localOnly:true,capacity:null,people:[]}}));
  const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
  const ready=async()=>{await page.waitForSelector('#app[data-ready=true]',{timeout:60000});await page.waitForSelector('#panorama',{timeout:15000});};
  const capture=async label=>{
   await page.waitForTimeout(330);
   const name=(phone?'手机':'桌面')+label,s=await state(),buffer=await page.locator('#world').evaluate(el=>[el.width,el.height]);
   assert(Math.max(...buffer)>=2560);
   shots.push({name,buffer,scene:s.sceneId,position:s.camera,triangles:s.triangles,calls:s.calls});
   await page.screenshot({path:dir+'/'+name+'.png'});console.log(name,s.sceneId,s.index,buffer,s.calls);
  };
  const takeoff=async()=>{
   await page.click('#panorama');await page.waitForFunction(()=>window.__buddhaReview.getState().flight.settled);
   assert(!await page.locator('.dialogue').isVisible());
   assert(await page.locator('#flight-return').isVisible());
  };
  const land=async(escape=false)=>{
   if(escape)await page.keyboard.press('Escape');else await page.click('#flight-return');
   await page.waitForFunction(()=>!window.__buddhaReview.getState().flight.active);
   await page.waitForSelector('#panorama');
  };
  await page.goto(base+'?法会=地藏经&参会=1&品=1&句=7');await ready();
  await takeoff();await land(true);assert.equal((await state()).ceremony.phase,'entry');
  assert((await state()).ceremony.arrivalMist>.9);
  await page.click('#ceremony-continue');await page.click('#ceremony-pause');
  await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.seatingProgress===1);
  const start=await state();await capture('原位');await takeoff();await capture('天宫飞览');
  const front=await state();assert(front.camera[1]>start.camera[1]+30);
  const location=await page.locator('#flight-return').boundingBox();
  assert(location.x+location.width<=page.viewportSize().width);
  if(phone){
   const session=await page.context().newCDPSession(page);
   const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
   await touch('touchStart',[{x:282,y:325}]);await touch('touchMove',[{x:148,y:327}]);await touch('touchEnd',[]);
   await page.waitForFunction(()=>Math.abs(window.__buddhaReview.getState().camera[0])>20);
   await touch('touchStart',[{x:130,y:344,id:1},{x:260,y:344,id:2}]);
   await touch('touchMove',[{x:70,y:344,id:1},{x:320,y:344,id:2}]);await touch('touchEnd',[]);
   await page.waitForFunction(()=>{const [x,,z]=window.__buddhaReview.getState().camera;return Math.hypot(x,z+6)<90;});
  }else{
   await page.mouse.move(1120,460);await page.mouse.down();await page.mouse.move(660,432,{steps:11});await page.mouse.up();
   await page.waitForFunction(()=>Math.abs(window.__buddhaReview.getState().camera[0])>20);
   await page.mouse.wheel(0,-300);await page.waitForFunction(()=>{const [x,,z]=window.__buddhaReview.getState().camera;return Math.hypot(x,z+6)<75;});
  }
  const height=(await state()).camera[1];await page.click('#flight-up');await page.waitForFunction(y=>window.__buddhaReview.getState().camera[1]>y+5,height);
  await page.click('#flight-down');await page.waitForTimeout(450);
  await land(!phone);
  const landed=await state();assert.deepEqual(landed.camera,start.camera);assert.equal(landed.index,start.index);
  assert.equal(landed.ceremony.running,false);assert(landed.ceremony.seated);
  for(const [cue,label] of [[35,'长者庭院'],[49,'母女居舍'],[54,'塔寺'],[76,'念佛居舍'],[91,'业海']]){
   await page.evaluate(c=>window.__buddhaReview.go(c),cue);
   await page.waitForFunction(()=>window.__buddhaReview.getState().artReady);
   await ready();await page.waitForTimeout(700);
   await capture(label);await takeoff();await capture(label+'飞览');
   if(cue===91){
    await page.click('#flight-near');await page.waitForFunction(endZ=>{const {flight,camera}=window.__buddhaReview.getState();return flight.close&&Math.abs(camera[2]-endZ)<.1;},phone?-21.88:-28);
    await capture('业海近观');await capture('业海近观二');
    const s=await state();assert.equal(s.sea.people,720);assert.equal(s.sea.interactions,48);
    await page.locator('#flight-play').click();await page.waitForFunction(()=>window.__buddhaReview.getState().ceremony.running);
    await page.locator('#flight-play').click();assert.equal((await state()).ceremony.running,false);
    await page.evaluate(()=>window.__buddhaReview.go(35));await page.waitForSelector('#panorama');
    assert.equal((await state()).flight.active,false);
   }else await land();
  }
  await page.click('#ceremony-exit');await ready();await takeoff();await land();
  await page.reload();await ready();assert.equal((await state()).ceremony.phase,'entry');assert.equal((await state()).index,0);
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 writeFileSync(dir+'/report.json',JSON.stringify({shots,errors},null,2));await browser.close();
}
