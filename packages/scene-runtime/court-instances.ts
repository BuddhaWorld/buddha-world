import * as T from 'three';

export const turn=Math.PI*2;
export type Point=[number,number,number];

/** Repeated solid parts share one geometry, material and draw call per family. */
export class CourtInstances {
 private matrices:T.Matrix4[]=[];
 private colors:T.Color[]=[];
 private dummy=new T.Object3D();
 add(at:Point,size:Point,rotation:Point=[0,0,0],color:T.ColorRepresentation=0xffffff){
  this.dummy.position.fromArray(at);this.dummy.scale.fromArray(size);
  this.dummy.rotation.set(...rotation,'YXZ');this.dummy.updateMatrix();
  this.matrices.push(this.dummy.matrix.clone());this.colors.push(new T.Color(color));
 }
 branch(a:T.Vector3,b:T.Vector3,radius:number,color:T.ColorRepresentation){
  const axis=b.clone().sub(a),mid=a.clone().lerp(b,.5);
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize());
  this.matrices.push(new T.Matrix4().compose(mid,rotation,new T.Vector3(radius,axis.length()+radius*.4,radius)));
  this.colors.push(new T.Color(color));
 }
 // Separate the two sides and the rows of planting. A single instance
 // batch spanning the entire court defeats both frustum and distance checks.
 buildBeds(parent:T.Group,name:string,near:T.BufferGeometry,far:T.BufferGeometry,material:T.Material,distance:number){
  const beds=new Map<number,number[]>();
  this.matrices.forEach(({elements:m},i)=>{
   const key=Math.floor((m[14]+5)/14)*2+Number(m[12]>0);
   const indices=beds.get(key)??[];indices.push(i);beds.set(key,indices);
  });
  const point=new T.Vector3(),local=new T.Matrix4();
  for(const indices of beds.values()){
   const bounds=new T.Box3(),lod=new T.LOD();
   for(const index of indices)bounds.expandByPoint(point.setFromMatrixPosition(this.matrices[index]));
   bounds.getCenter(lod.position);
   const high=new T.InstancedMesh(near,material,indices.length);
   const low=new T.InstancedMesh(far,material,indices.length);
   indices.forEach((index,i)=>{
    local.copy(this.matrices[index]);
    local.setPosition(point.setFromMatrixPosition(local).sub(lod.position));
    high.setMatrixAt(i,local);high.setColorAt(i,this.colors[index]);
   });
   low.instanceMatrix=high.instanceMatrix;low.instanceColor=high.instanceColor;
   high.name=name;low.name=name+'-far';
   for(const mesh of [high,low]){
    mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();
   }
   lod.addLevel(high,0);lod.addLevel(low,distance,.12);parent.add(lod);
  }
 }
 build(parent:T.Group,name:string,geometry:T.BufferGeometry,material:T.Material,shadow=true){
  const group=new T.InstancedMesh(geometry,material,this.matrices.length);
  this.matrices.forEach((matrix,i)=>{group.setMatrixAt(i,matrix);group.setColorAt(i,this.colors[i]);});
  group.name=name;group.receiveShadow=true;group.castShadow=shadow;
  group.computeBoundingSphere();parent.add(group);return group;
 }
}
