import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {heavenLandscape,heavenCourtRail} from '../packages/scene-runtime/heaven-landscape.ts';
import {finishHeaven} from '../packages/scene-runtime/heaven-finishes.ts';
import {Craft,batchStatic,disposeObject} from '../packages/scene-runtime/geometry.ts';

test('四方莲池的水面在圆台上方，合批后仍可见并有石基承托',()=>{
  const root=new T.Group(),craft=new Craft();
  craft.cylinder(root,craft.mat('#cce9e4'),[0,-.4,-1],38,38.7,.8,64);
  heavenLandscape(craft,root);heavenCourtRail(craft,root);batchStatic(root);finishHeaven(root);
  try{
    root.updateMatrixWorld(true);
    for(const [x,z] of [[-31,-14],[33,-16],[-30,30],[32,32]]){
      const down=new T.Raycaster(new T.Vector3(x,1,z+2),new T.Vector3(0,-1,0));
      const top=down.intersectObject(root,true)[0];assert(top,'池心应有实际几何');
      const material=(top.object as T.Mesh).material as T.Material;
      assert.equal(material.userData.heavenSurface,'water','池心不应被圆台或池底盖住');
      assert(top.point.y>.30&&top.point.y<.32);
      const up=new T.Raycaster(new T.Vector3(x,-2,z),new T.Vector3(0,1,0));
      assert(up.intersectObject(root,true).some(hit=>hit.point.y<-.85&&hit.point.y>-.95),'园苑石基应延伸到琉璃地');
      const center=new T.Vector2(x,z+2),crossing=center.clone().setLength(37);
      const railCheck=new T.Raycaster(new T.Vector3(crossing.x,2,crossing.y),new T.Vector3(0,-1,0));
      assert(!railCheck.intersectObject(root,true).some(hit=>((hit.object as T.Mesh).material as T.Material).userData.heavenCourtRail),'圆场栏杆不能穿过莲池');
    }
    const water:T.Mesh[]=[];root.traverse(n=>{if(n instanceof T.Mesh&&!Array.isArray(n.material)&&n.material.userData.heavenSurface==='water')water.push(n);});
    assert(water.length>0);assert(water.every(m=>m.receiveShadow&&!m.castShadow),'水纹不应投下实体硬影');
  }finally{disposeObject(root);}
});
