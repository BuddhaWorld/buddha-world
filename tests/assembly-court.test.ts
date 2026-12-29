import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {assemblyCourt} from '../packages/scene-runtime/assembly-court.ts';
import {courtHeight,courtWalkable,ponds,waterHeight,stepBounds} from '../packages/scene-runtime/court-layout.ts';
import {listenerPosition,listeningDais,MAX_VISIBLE_LISTENERS} from '../packages/dialogue-runtime/presence.ts';
import {disposeObject} from '../packages/scene-runtime/geometry.ts';

function withCourt(check:(root:T.Group)=>void){
 const stone=new T.Texture(),border=new T.Texture(),root=assemblyCourt(stone,border,false);
 try{root.updateMatrixWorld(true);check(root);}finally{disposeObject(root);stone.dispose();border.dispose();}
}

test('法会地砖有侧壁，莲纹金托、玉石花瓣与踏步各有网格，台面高度与行走一致',()=>withCourt(root=>{
 const ground=root.getObjectByName('inlaid-marble-and-twin-ponds') as T.Mesh;
 assert(ground.geometry.userData.slabs>800);
 ground.geometry.computeBoundingBox();
 assert(ground.geometry.boundingBox!.min.z<-.1);
 const cut=root.getObjectByName('mandala-cut-stones') as T.InstancedMesh;
 assert(cut.count>=100&&cut.geometry instanceof T.ExtrudeGeometry);
 const setting=root.getObjectByName('mandala-cloisonne') as T.InstancedMesh;
 assert.equal(cut.count,setting.count);
 const steps=root.getObjectByName('eighteen-marble-steps') as T.InstancedMesh;
 assert.equal(steps.count,listeningDais.steps);
 for(let i=0;i<steps.count;i++){
  const z=listeningDais.z-stepBounds(i).depth/2+listeningDais.tread*.5;
  const down=new T.Raycaster(new T.Vector3(0,5,z),new T.Vector3(0,-1,0));
  assert(Math.abs(down.intersectObject(steps)[0].point.y-courtHeight(0,z))<.0001);
 }
 const down=new T.Raycaster(new T.Vector3(.72,1,6),new T.Vector3(0,-1,0));
 assert(Math.abs(down.intersectObject(ground)[0].point.y)<.0001);
}));

test('入席前两池在视野中，池心正上方先接触水面，莲花、花树和莲叶均使用空间网格',()=>withCourt(root=>{
 const floor=root.getObjectByName('inlaid-marble-and-twin-ponds') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
 const base=root.getObjectByName('lotus-pond-basins') as T.InstancedMesh;
 assert.equal(base.count,2);
 for(const p of ponds){
  const down=new T.Raycaster(new T.Vector3(p.x,2,p.z),new T.Vector3(0,-1,0));
  const hit=down.intersectObjects([floor,base])[0];
  assert.equal(hit.object,floor);assert(Math.abs(hit.point.y-waterHeight)<.0001);
  assert(!courtWalkable(p.x,p.z));
  const [x,y,z]=listenerPosition(0),eye=new T.Vector3(x,y+1.04,z);
  const toward=new T.Vector3(p.x,waterHeight,p.z).sub(eye).normalize();
  const sight=new T.Raycaster(eye,toward);
  assert.equal(sight.intersectObjects([floor,root.getObjectByName('eighteen-marble-steps')!])[0].object,floor);
 }
 root.userData.tick(11);assert.equal(floor.material.uniforms.seconds.value,11);
 assert.equal(root.getObjectByName('botanical-lotus-beds')!.userData.plants,108);
 const grove=root.getObjectByName('participation-garden')!;
 grove.traverse(n=>{
  assert(!(n instanceof T.Sprite));
  if(n instanceof T.Mesh)assert(!(n.geometry instanceof T.PlaneGeometry));
 });
 for(const part of ['lotus-curved-petals','lotus-stems','lotus-veined-pads','flowering-tree-limbs','flowering-tree-leaves','flowering-tree-blossoms']){
  const meshes=grove.getObjectsByProperty('name',part) as T.InstancedMesh[];
  assert(meshes.reduce((sum,m)=>sum+m.count,0)>30,part);
  for(const mesh of meshes){
   assert(mesh.isInstancedMesh,part);
   mesh.geometry.computeBoundingBox();
   const size=mesh.geometry.boundingBox!.getSize(new T.Vector3());
   assert(Math.min(size.x,size.y,size.z)>.03,part);
  }
 }
}));

test('走道与全部地面席位避开池沿，蒲团下方是对应高度的地面',()=>{
 for(let z=5;z<=33;z+=.1)assert(courtWalkable(0,z));
 for(let i=0;i<=MAX_VISIBLE_LISTENERS;i++){
  const [x,y,z]=listenerPosition(i);
  if(i>34)continue;
  assert.equal(y,courtHeight(x,z));
  for(const p of ponds)assert(((x-p.x)/(p.rx+.975))**2+((z-p.z)/(p.rz+.975))**2>1,'座席 '+i+' 侵入池岸');
 }
});

test('两座莲池和花树远近切换时植株数量、位置和颜色不变，走近恢复完整花瓣',()=>withCourt(root=>{
 const expected=new Map([['lotus-veined-pads',162],['lotus-curved-petals',2712],['flowering-tree-blossoms',7632],['flowering-tree-leaves',10448]]);
 const camera=new T.PerspectiveCamera();
 for(const [name,total] of expected){
  const beds=root.getObjectsByProperty('name',name) as T.InstancedMesh[];
  assert(beds.length>=2);assert.equal(beds.reduce((n,b)=>n+b.count,0),total);
  for(const bed of beds){
   const lod=bed.parent as T.LOD,far=lod.children[1] as T.InstancedMesh;
   assert.equal(bed.instanceMatrix,far.instanceMatrix);assert.equal(bed.instanceColor,far.instanceColor);
   assert.equal(bed.count,far.count);
   assert(far.geometry.index!.count<bed.geometry.index!.count);
   camera.position.copy(lod.position).addScalar(40);camera.updateMatrixWorld();
   lod.update(camera);assert(!bed.visible&&far.visible);
   camera.position.copy(lod.position);camera.updateMatrixWorld();
   lod.update(camera);assert(bed.visible&&!far.visible);
  }
 }
}));
