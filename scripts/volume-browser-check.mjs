import {chromium} from '@playwright/test';
import {PerspectiveCamera,Vector3} from 'three';
import {assemblyLayout} from '../packages/scene-runtime/assembly-layout.ts';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('response',r=>{if(r.status()>=400)requests.push(r.url());});
mkdirSync('work/screenshots',{recursive:true});const report={checks:[],views:[],errors,requests};
const state=()=>page.evaluate(()=>window.__buddhaReview.getState());
const shot=async name=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:'work/screenshots/'+name+'.png'});};
const view=async(a,p,d)=>page.evaluate(v=>window.__buddhaReview.view(...v),[a,p,d]);
const checkVolumes=s=>{assert(s.volumes.length);for(const v of s.volumes){assert(v.closed);assert.equal(v.nonManifoldEdges,0);assert(v.depth>1);assert(v.frontTriangles>0&&v.rearTriangles>0&&v.sideTriangles>0);assert.equal(v.rotation,0);}};
try{
 await page.goto('http://127.0.0.1:5173/?句=1&定帧=1&验收=1');await page.waitForSelector('#app[data-ready="true"]');
 const initial=await state();checkVolumes(initial);assert.equal(initial.volumes.length,8);
 const buddha=initial.volumes.find(v=>v.id==='shakyamuni');for(const id of ['manjushri','ksitigarbha','guanyin','samantabhadra','maitreya','akasagarbha'])assert(Math.abs(initial.volumes.find(v=>v.id===id).height/buddha.height-.5)<.01);
 await shot('巨构法会定稿');report.checks.push('六位主要菩萨为佛陀一半高度、八位天宫人物均具有闭合前后侧面');
 for(const [name,a,p,d] of [['立体人物背面',Math.PI,1.47,78],['立体人物侧面',Math.PI*.5,1.47,68],['人物斜向观察',Math.PI*.25,1.47,68]]){await view(a,p,d);await shot(name);checkVolumes(await state());}
 report.checks.push('绕到背面、侧面、斜侧面时人物保持固定朝向与实体厚度');
 const people=assemblyLayout(),camera=new PerspectiveCamera(43,1440/900,.2,1400);
 for(let quadrant=0;quadrant<4;quadrant++){
   await view(quadrant*Math.PI/2,1.15,160);await shot('最远视角'+['前','右','后','左'][quadrant]);const s=await state();assert.equal(s.maxDistance,160);
   camera.position.fromArray(s.camera);camera.lookAt(0,13,-17);camera.updateMatrixWorld();const cells=Array(12).fill(0);
   for(const p of people){const projected=new Vector3(p.x,p.y+p.height*.5,p.z).project(camera);if(projected.z>0&&projected.z<1&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1){const x=Math.min(3,Math.floor((projected.x+1)*2)),y=Math.min(2,Math.floor((1-projected.y)*1.5));cells[y*4+x]++;}}
   assert(cells.every(n=>n>=10),'拉远后视野存在大块空缺');report.views.push({quadrant,cells,state:s});
 }
 report.checks.push('最大拉远距离下四个方向的十二个画面区域均有分散群众');
 await page.evaluate(()=>window.__buddhaReview.go(84));const sea=await state();checkVolumes(sea);assert(sea.volumes.some(v=>v.id==='wudu'));assert(Math.abs(sea.volumes[0].height/buddha.height-.5)<.05);
 for(const [name,a] of [['无毒立体正面',0],['无毒立体背面',Math.PI],['无毒立体侧面',Math.PI/2]]){await view(a,1.47,22);await shot(name);checkVolumes(await state());}
 report.checks.push('无毒鬼王约佛陀一半高度，有独立前后侧面及闭合网格');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);report.status='通过';
}catch(e){report.status='失败';report.failure=String(e);throw e;}finally{writeFileSync('work/volume-browser-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,checks:report.checks,errors,requests,failure:report.failure,coverage:report.views.map(v=>v.cells)}));await browser.close();}
