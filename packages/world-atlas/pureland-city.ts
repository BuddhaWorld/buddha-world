import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded,TAU} from './scenery';
import {woodland} from './jambudvipa';

// Repeated architectural geometry extends the city without loading hundreds of
// independent detailed palaces. Near-field decoration stays in detailed-worlds.
export function buildPurelandCity(root:T.Group){
 const gold=new T.MeshStandardMaterial({color:'#deb34f',metalness:.65,roughness:.27,emissive:'#a47725',emissiveIntensity:.09}),ivory=new T.MeshStandardMaterial({color:'#f4dfad',metalness:.35,roughness:.42}),shade=new T.MeshStandardMaterial({color:'#7f6034',roughness:.55}),blue=new T.MeshStandardMaterial({color:'#5c9fb9',metalness:.5,roughness:.23});
 const prototype=new T.Group(),pieces=new Map<T.Material,T.BufferGeometry[]>();
 function add(g:T.BufferGeometry,m:T.Material,p:number[]=[0,0,0]){const o=new T.Mesh(g,m);o.position.fromArray(p);prototype.add(o);return o;}
 for(let level=0;level<3;level++){
  const w=28-level*5,d=22-level*4,y=level*7;
  add(new T.BoxGeometry(w,1,d),gold,[0,y+.5,0]);add(new T.BoxGeometry(w-3,6,d-3),ivory,[0,y+3.6,0]);
  for(const z of [-d/2,d/2])for(let i=0;i<7;i++){const x=(i-3)*w/7;add(new T.CylinderGeometry(.24,.36,6.5,8),gold,[x,y+3.8,z]);add(new T.BoxGeometry(1.6,3.7,.12),shade,[x,y+3.7,z*.87]);}
  const g=new T.PlaneGeometry(w+5,d+5,8,8);g.rotateX(-Math.PI/2);const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const edge=Math.max(Math.abs(p.getX(i)/((w+5)/2)),Math.abs(p.getZ(i)/((d+5)/2)));p.setY(i,y+7.2+(1-edge)*3.5+Math.pow(edge,8)*.7);}g.computeVertexNormals();gold.side=T.DoubleSide;add(g,gold);
  for(const sign of [-1,1])add(new T.BoxGeometry(w+5,.3,.35),blue,[0,y+7.8,sign*(d+5)/2]);
 }add(new T.ConeGeometry(.7,4,8),gold,[0,27,0]);
 prototype.updateMatrixWorld(true);for(const o of prototype.children as T.Mesh[]){const g=o.geometry.toNonIndexed();g.applyMatrix4(o.matrixWorld);const a=pieces.get(o.material as T.Material)??[];a.push(g);pieces.set(o.material as T.Material,a);o.geometry.dispose();}
 const rnd=seeded(749),placements:{x:number;z:number;s:number;turn:number}[]=[],trees=[];
 for(let row=0;row<19;row++)for(let col=0;col<33;col++){
  const x=(col-16)*165+(row%2)*60,z=-650-row*220;
  if(Math.abs(x)<95)continue;
  const scale=2.0+rnd()*3.0+(row>11?.8:0)+((col+row*3)%11===0?2:0);placements.push({x:x+(rnd()-.5)*35,z:z+(rnd()-.5)*40,s:scale,turn:(col+row)%4*Math.PI/2});
  for(let j=0;j<5;j++)trees.push({x:x-68+j*29,y:0,z:z+78,s:5+rnd()*4});
 }
 const o=new T.Object3D();for(const [material,gs] of pieces){const g=mergeGeometries(gs);gs.forEach(g=>g.dispose());if(!g)continue;const batch=new T.InstancedMesh(g,material,placements.length);for(const [i,p] of placements.entries()){o.position.set(p.x,0,p.z);o.scale.setScalar(p.s);o.rotation.set(0,p.turn,0);o.updateMatrix();batch.setMatrixAt(i,o.matrix);}batch.receiveShadow=true;root.add(batch);}
 woodland(root,trees,true);
 // Continuous arcades tie the foreground neighborhoods to the distant city.
 const archGeo=new T.BoxGeometry(1,1,1),arcades=new T.InstancedMesh(archGeo,gold,420),dummy=new T.Object3D();let n=0;
 for(const sign of [-1,1])for(let row=0;row<7;row++)for(let col=0;col<10;col++){
  const x=sign*(160+col*37),z=-400-row*420;
  for(const [xx,y,w,h,d] of [[x,7,1.8,14,1.8],[x+18.5,14.5,38,1.3,5],[x,15.7,6,.6,7]]){dummy.position.set(xx,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,0,0);dummy.updateMatrix();arcades.setMatrixAt(n++,dummy.matrix);}
 }arcades.count=n;root.add(arcades);
 // Hanging pearl networks and flower standards, explicitly an artistic layout
 // of the scripture's nets in open space, not a new terrestrial layer.
 const pearl=new T.MeshStandardMaterial({color:'#fff2d0',metalness:.45,roughness:.2,emissive:'#efc675',emissiveIntensity:.24});
 const beads=new T.InstancedMesh(new T.SphereGeometry(.38,6,4),pearl,8000),lines:T.Vector3[]=[],pos=new T.Object3D();let count=0;
 for(let row=0;row<4;row++){
  const z=-180-row*370,y=95+row*28;
  for(let bay=0;bay<8;bay++)for(let tier=0;tier<3;tier++){
   // Leave the central viewing avenue clear so pearl strands do not cross the face.
   if(bay===3||bay===4)continue;
   const points=[];for(let k=0;k<=32;k++){const t=k/32,x=-900+bay*225+t*225,yy=y-Math.sin(t*Math.PI)*(22+tier*6);points.push(new T.Vector3(x,yy,z));pos.position.set(x,yy,z);pos.scale.setScalar(.8+row*.25);pos.updateMatrix();beads.setMatrixAt(count++,pos.matrix);}for(let k=1;k<points.length;k++)lines.push(points[k-1],points[k]);
  }
 }beads.count=count;root.add(beads,new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),new T.LineBasicMaterial({color:'#e8cb86',transparent:true,opacity:.65})));
 root.userData.cityReview={palaces:placements.length,trees:trees.length,arcadeParts:n,skyNetRows:4};
}
