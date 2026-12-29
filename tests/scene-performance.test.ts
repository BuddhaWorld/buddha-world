import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {manageOuterHalls,outerHalls} from '../packages/scene-runtime/palace-distance.ts';
import {ReflectionSchedule} from '../packages/scene-runtime/reflection-schedule.ts';
import {ViewCulling} from '../packages/scene-runtime/view-culling.ts';
import {batchStatic,disposeObject} from '../packages/scene-runtime/geometry.ts';

test('法会席位、台阶与池岸均不构建远殿，移近时恢复，离开后停止绘制',()=>{
 const camera=new T.PerspectiveCamera(),root=new T.Group();
 const prepare=manageOuterHalls(root,()=>new T.Group());
 assert.equal(outerHalls().length,12);
 for(const x of [-18,0,18])for(const z of [5,23,33]){
  camera.position.set(x,5,z);prepare(camera);
 }
 assert.equal(root.children.length,0);
 camera.position.set(-108,6,-25);prepare(camera);
 const first=root.children[0];assert(first.visible);
 camera.position.z=24;prepare(camera);assert(first.visible);
 camera.position.z=33;prepare(camera);assert(!first.visible);
 camera.position.z=24;prepare(camera);assert(!first.visible);
 camera.position.z=-25;prepare(camera);assert(first.visible);assert.equal(root.children.length,1);
});

test('平面反射在连续转动时复用，停稳、跳转、换镜头和加载新资源后立即更新',()=>{
 const schedule=new ReflectionSchedule(),camera=new T.PerspectiveCamera(62,16/9,.1,1500);
 const capture=(t:number,yaw=0)=>{camera.rotation.y=yaw;camera.updateMatrixWorld();return schedule.shouldCapture(camera,t);};
 assert(capture(0));assert(!capture(16));
 assert(!capture(32,.03));assert(!capture(48,.06));assert(capture(64,.06));
 assert(!capture(80,.06));assert(!capture(96,.09));assert(capture(160,.12));
 assert(capture(176,1.2));camera.position.z+=20;assert(capture(192,1.2));
 camera.aspect=1;camera.updateProjectionMatrix();assert(capture(208,1.2));
 assert(!capture(400,1.2));schedule.invalidate();assert(capture(416,1.2));
});

test('视野外跳过绘制，边缘保留运动范围，转头和窗口变化后重新确定可见物',()=>{
 const v=new ViewCulling(),camera=new T.PerspectiveCamera(90,1,.1,1000);
 assert(v.update(camera));assert(!v.update(camera));assert(v.includes(0,0,-50,1));
 assert(!v.includes(0,0,50,1));assert(v.includes(52,0,-50,6));assert(!v.includes(90,0,-50,6));
 camera.aspect=2;camera.updateProjectionMatrix();assert(v.update(camera));assert(v.includes(90,0,-50,6));
 camera.rotation.y=Math.PI;assert(v.update(camera));assert(v.includes(0,0,50,1));assert(!v.includes(0,0,-50,1));
});

test('静态合批保留顶点索引、独立面与世界位置',()=>{
 const root=new T.Group(),stone=new T.MeshStandardMaterial();
 for(const x of [-2,2]){
  const box=new T.Mesh(new T.BoxGeometry(),stone);box.position.x=x;root.add(box);
 }
 root.add(new T.Mesh(new T.OctahedronGeometry(1),stone));
 batchStatic(root);
 const merged=root.children as T.Mesh[];
 assert.equal(merged.length,2);
 const boxes=merged.find(m=>m.geometry.index)!.geometry;
 assert.equal(boxes.index!.count,72);assert.equal(boxes.attributes.position.count,48);
 boxes.computeBoundingBox();assert.equal(boxes.boundingBox!.min.x,-2.5);assert.equal(boxes.boundingBox!.max.x,2.5);
 assert.equal(merged.find(m=>!m.geometry.index)!.geometry.attributes.position.count,24);
 disposeObject(root);
});
