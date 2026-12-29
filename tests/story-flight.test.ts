import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {AerialView} from '../packages/scene-runtime/aerial-view.ts';
import {createGhost,createIronBeast} from '../packages/scene-runtime/story-creatures.ts';
import {disposeObject} from '../packages/scene-runtime/geometry.ts';

test('飞览环绕一周，降落时复原座席、朝向和构图偏移',()=>{
 const camera=new T.PerspectiveCamera(76,1.6,.08,1400),flight=new AerialView();
 camera.position.set(0,4.64,23);camera.lookAt(0,8,-18);camera.setViewOffset(1.6,1,0,.047,1.6,1);
 const before=camera.clone(),step=()=>flight.update(camera,1/60,false);
 flight.start(camera,'heaven');for(let i=0;i<90;i++)step();
 assert.ok(flight.settled&&camera.position.y>35);
 const initial=camera.position.clone();
 for(let j=0;j<4;j++){
  flight.orbit(Math.PI/2,0);
  for(let i=0;i<120;i++)step();
  assert.ok(Math.hypot(camera.position.x,camera.position.z+6)>87);
 }
 assert.ok(camera.position.distanceTo(initial)<.001);
 flight.orbit(Math.PI,.5);for(let i=0;i<80;i++)step();
 flight.land();for(let i=0;i<240;i++)step();
 assert.ok(!flight.active&&camera.position.equals(before.position));
 assert.ok(camera.quaternion.equals(before.quaternion));
 assert.deepEqual(camera.view,before.view);
 assert.deepEqual(camera.projectionMatrix,before.projectionMatrix);
});

test('室内限制在梁下，业海可近观，静态插画不启用飞览',()=>{
 const camera=new T.PerspectiveCamera(),flight=new AerialView();
 for(const [id,limit] of [['home',7.1],['temple',8.6]] as const){
  flight.start(camera,id);flight.orbit(Math.PI*2,20);flight.scale(4);flight.update(camera,.01,true);
  assert.ok(camera.position.y<limit&&camera.position.z>1);
  flight.land();flight.update(camera,.01,true);flight.update(camera,.01,true);assert.ok(!flight.active);
 }
 flight.start(camera,'hell');assert.equal(flight.active,false);
 flight.start(camera,'sea');flight.update(camera,.01,true);flight.toggleChannel();flight.update(camera,.01,true);
 assert.ok(flight.close&&camera.position.z< -20&&camera.position.y>3);
 flight.stop(camera);
});

test('夜叉肘部独立收放，铁兽前后足、下颌、翼尖和各尾节有不同的运动',()=>{
 const sheet=new T.Texture(),ghost=createGhost(false,1,sheet),runner=createIronBeast(false,sheet),flyer=createIronBeast(true,sheet);
 const parts=(o:T.Group,key:string)=>o.getObjectsByProperty('name',key);
 for(const o of [ghost,runner,flyer]){
  o.userData.tick(.4);o.updateMatrixWorld(true);
  o.traverse(node=>{if(node instanceof T.Mesh){
   node.geometry.computeBoundingSphere();assert.ok(Number.isFinite(node.geometry.boundingSphere!.radius));
  }});
 }
 assert.equal(parts(ghost,'elbow').length,6);
 assert.equal(parts(runner,'paw').length,4);
 assert.equal(parts(flyer,'wingtip').length,2);
 for(const [o,key] of [[ghost,'elbow'],[runner,'paw'],[runner,'tail'],[flyer,'wingtip'],[flyer,'jaw']] as const){
  o.userData.tick(.2);
  const nodes=parts(o,key),poses=nodes.map(p=>p.quaternion.clone());
  assert.ok(nodes.length>0);
  o.userData.reaching=.8;o.userData.tick(1.1);
  nodes.forEach((node,i)=>assert.ok(node.quaternion.angleTo(poses[i])>.0001));
  if(nodes.length>1)assert.ok(nodes[0].quaternion.angleTo(nodes[1].quaternion)>.0001);
 }
 for(const o of [ghost,runner,flyer])disposeObject(o);sheet.dispose();
});
