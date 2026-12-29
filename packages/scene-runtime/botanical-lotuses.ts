import * as T from 'three';
import {CourtInstances,turn} from './court-instances.ts';
import {ponds,waterHeight} from './court-layout.ts';
import {seeded} from './geometry.ts';

type SurfacePoint=[number,number,number,T.Color];
export function curvedSurface(rows:number,columns:number,sample:(u:number,v:number)=>SurfacePoint){
 const coords:number[]=[],shades:number[]=[],faces:number[]=[];
 let last:number[]=[];
 for(let i=0;i<=rows;i++){
  const row:number[]=[];
  for(let j=0;j<=columns;j++){
   const [x,y,z,c]=sample(i/rows,j/columns);
   // Share a single vertex at a closed tip, avoiding zero-area faces.
   const first=row[0]*3;
   if(j>0&&Math.abs(x-coords[first])+Math.abs(y-coords[first+1])+Math.abs(z-coords[first+2])<1e-6)row.push(row[0]);
   else{
    row.push(coords.length/3);coords.push(x,y,z);shades.push(c.r,c.g,c.b);
   }
   if(i>0&&j>0){
    if(last[j-1]!==last[j])faces.push(last[j-1],row[j-1],last[j]);
    if(row[j-1]!==row[j])faces.push(last[j],row[j-1],row[j]);
   }
  }
  last=row;
 }
 const mesh=new T.BufferGeometry();
 mesh.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 mesh.setAttribute('color',new T.Float32BufferAttribute(shades,3));
 mesh.setIndex(faces);mesh.computeVertexNormals();
 return mesh;
}

// The tip closes on the centre line. The outer edge rolls up gently so even
// a low view across the water reads the cup and each of its overlapping layers.
export function lotusPetal(rows=8,columns=6){
 return curvedSurface(rows,columns,(u,t)=>{
  const v=t*2-1,span=Math.sin(u*Math.PI),w=Math.pow(span,.74);
  const y=.62*u*u+.077*span+.124*v*v*span-.065*Math.pow(u,7);
  const vein=.93+.07*Math.cos(v*9.4);
  const c=new T.Color('#ffedbe').lerp(new T.Color('#fffdfa'),Math.min(1,u*2)).lerp(new T.Color('#ff94b9'),u**4);
  c.multiplyScalar(vein*(.45+.86*u+.28*Math.abs(v)));
  return [v*.39*w,y,.026+u*(1-.085*u),c];
 });
}

function lotusPad(rows=5,columns=48){
 return curvedSurface(rows,columns,(r,v)=>{
  const a=v*(turn-.19)+.095,wave=Math.sin(a*7)+.4*Math.cos(a*13);
  const d=r*(.96+.028*wave),rib=Math.cos(12*a);
  const c=new T.Color('#c7db67').lerp(new T.Color('#337856'),r**.65);
  c.multiplyScalar(.95+.09*rib);
  return [Math.cos(a)*d,.013+r*r*(.082+.037*wave)+.012*r*rib,Math.sin(a)*d,c];
 });
}

export function botanicalLotuses(){
 const root=new T.Group();root.name='botanical-lotus-beds';
 const rng=seeded(62013),petals=new CourtInstances(),pads=new CourtInstances(),stalks=new CourtInstances(),hearts=new CourtInstances(),seeds=new CourtInstances();
 const leaf=(x:number,z:number,r:number)=>{
  const y=waterHeight+.008+rng()*.028;
  pads.add([x,y,z],[r,r,r],[rng()*.09-.045,rng()*turn,rng()*.10-.05],new T.Color().setHSL(.24+rng()*.15,.32,.72));
  stalks.branch(new T.Vector3(x-.06,.088,z),new T.Vector3(x,y+.025,z),.019,'#719544');
 };
 const bloom=(x:number,z:number,r:number,h:number,bud:boolean,white:boolean)=>{
  const base=new T.Vector3(x,waterHeight+h,z),swivel=rng()*turn;
  stalks.branch(new T.Vector3(x+r*(rng()-.5)*.65,.09,z+.06),base,.032*r,'#8a9a47');
  const layers=bud?[[6,.85,-.86,0]]:[[10,1,.22,0],[8,.9,-.14,.045],[7,.75,-.48,.082],[5,.55,-.72,.12]];
  for(const [layer,[count,len,tilt,raise]] of layers.entries()){
   for(let j=0;j<count;j++){
    const angle=turn*(j+.41*layer)/count+swivel,s=r*len*(.93+rng()*.12);
    const c=white?['#fff3db','#fffafb','#fff2e7','#ffe4af'][layer]:['#eb588e','#ffa3c1','#ffd1d7','#ffeabf'][layer];
    petals.add([x,base.y+r*raise,z],[s*(bud?.64:1),s,s],[tilt+rng()*.12,angle,(rng()-.5)*.1],c);
   }
  }
  if(!bud){
   hearts.add([x,base.y+r*.46,z],[r*.169,r*.16,r*.169]);
   for(let i=0;i<10;i++)seeds.add([x+Math.sin(turn*i/10)*r*.153,base.y+r*(.55+rng()*.095),z+Math.cos(turn*i/10)*r*.153],[r*.023,r*.059,r*.023]);
  }
 };
 let flowers=0;
 for(const p of ponds){
  const side=Math.sign(p.x);
  // The open centre lets the palace and sky break across the water. The
  // outer band follows the curved coping, with pairs of buds along the edge.
  for(let i=0;i<54;i++){
   const a=i*2.399963+side*.54;
   const radius=i<20?.38+.43*Math.sqrt((i+1)/20):.81+rng()*.08;
   const x=p.x+side*Math.sin(a)*radius*p.rx,z=p.z+Math.cos(a)*radius*p.rz;
   const r=.36+rng()*.32;
   leaf(x+.22,z+.17,r*1.27);
   if(i%2===0)leaf(x-.52,z-.09,r*.85);
   bloom(x,z,r,.23+rng()*.5,i>=20&&i%3===0,i%4===1);flowers++;
  }
 }
 const plant=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,side:T.DoubleSide});
 plant.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    varying vec2 leaf;`).replace('#include <begin_vertex>',`#include <begin_vertex>
    leaf=position.xz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec2 leaf;`).replace('#include <color_fragment>',`#include <color_fragment>
    float radius=length(leaf),sector=atan(leaf.y,leaf.x)*6.;
    float branch=abs(sin(sector));
    float stroke=1.-smoothstep(.015,.045+fwidth(branch),branch*radius);
    float line=abs(sin(radius*43.-branch*3.+sin(sector*2.)*.17));
    float detail=1.-smoothstep(.03,.11+fwidth(line),line);
    diffuseColor.rgb*=.86+.09*detail+.12*branch;
    diffuseColor.rgb+=vec3(.104,.13,.048)*stroke*(1.-smoothstep(.64,1.,radius));
  `);
 };
 const silk=new T.MeshStandardMaterial({vertexColors:true,roughness:.36,side:T.DoubleSide,emissive:'#4e1322'});
 petals.buildBeds(root,'lotus-curved-petals',lotusPetal(),lotusPetal(5,4),silk,15);
 pads.buildBeds(root,'lotus-veined-pads',lotusPad(),lotusPad(3,32),plant,15);
 stalks.build(root,'lotus-stems',new T.CylinderGeometry(.81,1,1,6),new T.MeshStandardMaterial({roughness:.68}),false);
 hearts.build(root,'lotus-hearts',new T.SphereGeometry(1,10,6),new T.MeshStandardMaterial({color:'#ffc62e'}));
 seeds.build(root,'lotus-stamens',new T.OctahedronGeometry(),new T.MeshStandardMaterial({color:'#ffe39d',emissive:'#ac6916'}),false);
 root.userData.plants=flowers;return root;
}
