import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export class Craft {
  materials = new Map<string,T.MeshStandardMaterial>();
  mat(color:string,metalness=0.15,roughness=0.56){
    const key=`${color}:${metalness}:${roughness}`;
    if(!this.materials.has(key))this.materials.set(key,new T.MeshStandardMaterial({color,metalness,roughness}));
    return this.materials.get(key)!;
  }
  mesh(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,at:T.Vector3|number[]=[0,0,0],scale?:number[]){
    const m=new T.Mesh(geometry,material);m.position.fromArray(at instanceof T.Vector3?at.toArray():at);if(scale)m.scale.fromArray(scale);parent.add(m);return m;
  }
  sphere(parent:T.Object3D,material:T.Material,at:number[],scale:number[],segments=16){return this.mesh(parent,new T.SphereGeometry(1,segments,10),material,at,scale);}
  cylinder(parent:T.Object3D,material:T.Material,at:number[],top:number,bottom:number,height:number,sides=24){return this.mesh(parent,new T.CylinderGeometry(top,bottom,height,sides),material,at);}
  ring(parent:T.Object3D,material:T.Material,at:number[],radius:number,tube=0.025){return this.mesh(parent,new T.TorusGeometry(radius,tube,6,64),material,at);}
  tube(parent:T.Object3D,material:T.Material,points:number[][],radius=0.03){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3().fromArray(p)));return this.mesh(parent,new T.TubeGeometry(curve,16,radius,5,false),material);}
  robe(parent:T.Object3D,material:T.Material,y:number,height:number,radius:number,waist:number,folds=16){
    const positions:number[]=[],normals:number[]=[],indices:number[]=[];const rows=24,columns=64;
    for(let j=0;j<=rows;j++){const t=j/rows;const r=radius*(1-t)+waist*t;
      for(let k=0;k<=columns;k++){const a=k/columns*Math.PI*2;const wave=1+(0.036+0.035*(1-t))*Math.sin(a*folds+0.4*t);positions.push(Math.cos(a)*r*wave,y+t*height,Math.sin(a)*r*wave*0.65);normals.push(Math.cos(a),0.2,Math.sin(a));}}
    for(let j=0;j<rows;j++)for(let k=0;k<columns;k++){const a=j*(columns+1)+k,b=a+columns+1;indices.push(a,b,a+1,b,b+1,a+1);}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();return this.mesh(parent,geo,material);
  }
  petal(parent:T.Object3D,material:T.Material,angle:number,radius:number,y:number,size=1){
    const positions:number[]=[],indices:number[]=[];const rows=8,cols=5;
    for(let i=0;i<=rows;i++){const u=i/rows;const width=Math.pow(Math.sin(Math.PI*u),0.7)*0.42*size;
      for(let j=0;j<=cols;j++){const v=(j/cols-0.5)*2;const radial=radius+u*size;const lift=0.26*size*Math.sin(Math.PI*u)+0.55*size*u*u;positions.push(Math.cos(angle)*radial-Math.sin(angle)*v*width,y+lift-0.1*size*v*v,Math.sin(angle)*radial+Math.cos(angle)*v*width);}}
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;indices.push(a,a+1,b,b,a+1,b+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return this.mesh(parent,g,material);
  }
}
export function disposeObject(root:T.Object3D){const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.Mesh||o instanceof T.Points){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}else if(o instanceof T.Sprite)materials.add(o.material);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.removeFromParent();}
export function seeded(seed=1){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}

// 把静态建筑按材质合并，保留流云、光束和人物的独立更新。
export function batchStatic(root:T.Group){
  root.updateMatrixWorld(true);
  type Bucket={material:T.Material;geometries:T.BufferGeometry[];meshes:T.Mesh[]};
  const buckets=new Map<string,Bucket>();
  root.traverse(o=>{
    if(!(o instanceof T.Mesh)||o.material instanceof T.ShaderMaterial||Array.isArray(o.material))return;
    // Keep shared vertices. Indexed and non-indexed parts need separate
    // buckets because mergeGeometries requires matching index formats.
    const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);
    for(const name of Object.keys(g.attributes))if(!['position','normal'].includes(name))g.deleteAttribute(name);
    if(!g.getAttribute('normal'))g.computeVertexNormals();
    const center=new T.Vector3().setFromMatrixPosition(o.matrixWorld);
    const sector=Math.hypot(center.x,center.z)>120?Math.floor((Math.atan2(center.z,center.x)+Math.PI)/(Math.PI/4))+1:0;
    const key=o.material.uuid+':'+sector+':'+!!g.index;
    const b:Bucket=buckets.get(key)??{material:o.material,geometries:[],meshes:[]};
    b.geometries.push(g);b.meshes.push(o);buckets.set(key,b);
  });
  for(const b of buckets.values()){
    const geometry=mergeGeometries(b.geometries);
    b.geometries.forEach(g=>g.dispose());
    if(!geometry)continue;
    b.meshes.forEach(m=>{m.removeFromParent();m.geometry.dispose();});
    geometry.computeBoundingSphere();root.add(new T.Mesh(geometry,b.material));
  }
  // 合并后移除空的建筑层级，避免每帧继续遍历与更新无内容节点。
  let removed=0;const prune=(node:T.Object3D)=>{for(const child of [...node.children]){prune(child);if(child instanceof T.Group&&child.children.length===0){child.removeFromParent();removed++;}}};prune(root);
  root.updateMatrixWorld(true);let count=0;root.traverse(o=>{o.matrixAutoUpdate=false;if(o!==root)o.matrixWorldAutoUpdate=false;count++;});root.userData.staticObjects=count;root.userData.prunedObjects=removed;
}
