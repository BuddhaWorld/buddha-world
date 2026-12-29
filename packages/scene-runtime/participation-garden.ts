import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {botanicalLotuses,curvedSurface} from './botanical-lotuses.ts';
import {CourtInstances,turn,type Point} from './court-instances.ts';
import {flowerTrees} from './court-layout.ts';
import {seeded} from './geometry.ts';

function leafBlade(rows=4){
 return curvedSurface(rows,2,(u,v)=>{
  const span=Math.sin(u*Math.PI),vein=1-Math.abs(2*v-1);
  const color=new T.Color('#54703a').lerp(new T.Color('#c3de81'),u).multiplyScalar(.86+vein*.25);
  return [(v-.5)*.58*span,.16*span+.055*span*vein-.14*u*u,u,color];
 });
}

function plumBlossom(rows=3){
 const pieces=Array.from({length:5},(_,i)=>curvedSurface(rows,2,(u,t)=>{
  const v=t*2-1,s=Math.sin(u*Math.PI);
  const shade=new T.Color('#cd5a64').lerp(new T.Color('#fff9f3'),Math.sqrt(u));
  return [.44*v*Math.sqrt(s),u*u*.42+.15*v*v*s,u,shade];
 }).rotateY(i*turn/5));
 const blossom=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());
 return blossom;
}

export function participationGarden(){
 const root=new T.Group();root.name='participation-garden';root.add(botanicalLotuses());
 const rng=seeded(31582),wood=new CourtInstances(),twigs=new CourtInstances(),blooms=new CourtInstances(),greens=new CourtInstances();
 const hearts=new CourtInstances(),rocks=new CourtInstances();
 const vector=(a:number,r:number,h:number)=>new T.Vector3(Math.sin(a)*r,h,Math.cos(a)*r);
 const flower=(p:T.Vector3,s:number,color:string)=>{
  const orientation:Point=[rng()*2.6-1.3,rng()*turn,rng()*2.7-1.35];
  blooms.add(p.toArray(),[s,s,s],orientation,color);
  hearts.add(p.toArray(),[s*.24,s*.29,s*.24]);
 };
 const colors=['#ffb4cc','#fff5e5','#ffbbdf','#fff5f0','#ff89af','#ffc9d6','#ffe2e6'];
 const branch=(base:T.Vector3,angle:number,reach:number,lift:number,r:number)=>{
  const bend=base.clone().add(vector(angle+.21,reach*.45,lift*.35));
  const end=base.clone().add(vector(angle,reach,lift));
  wood.branch(base,bend,r,'#73472c');wood.branch(bend,end,r*.745,'#966047');return end;
 };
 for(const [n,tree] of flowerTrees.entries()){
  const {x,z,size:s}=tree;
  const p=new T.Vector3(x,-.1,z),a=rng()*turn;
  const trunk=branch(p,a,.43*s,2.9*s,.65*s);
  for(let k=0;k<9;k++){
   const theta=k*turn/9+.3*rng();
   wood.branch(p.clone().lerp(trunk,.31),p.clone().add(vector(theta,s*1.41,.14)),s*.31,'#66422c');
   const d=vector(theta,s*1.13,.24);
   rocks.add([x+d.x,.03,z+d.z],[s*(.59+rng()*.47),s*.44,s*.61],[rng()*.3,theta,0],k%2?'#688448':'#54805a');
  }
  const limbs=n<2?11:6;
  for(let i=0;i<limbs;i++){
   const theta=2.39996*i+a,t=i/limbs;
   const elbow=branch(trunk.clone().lerp(p,rng()*.22),theta,s*(2.45-1.95*t+rng()*.75),s*(1.2+t*3.3),s*(.24-t*.11));
   for(let j=0;j<5;j++){
    const dir=theta+(j-2)*.62;
    const fork=branch(elbow,dir,s*(1.25+rng()*.97),s*(.82+rng()*1.45),s*(.091+.013*rng()));
    for(let k=0;k<(n<2?5:4);k++){
     const b=k*turn/5+rng()*.63;
     const tip=fork.clone().add(vector(b,s*(.72+rng()*.67),s*(rng()*1.43-.38)));
     twigs.branch(fork,tip,s*.062,'#815631');
     const shade=colors[Math.floor(rng()*colors.length)];
     for(let m=0;m<(n<2?8:6);m++){
      const twig=tip.clone().add(vector(b+2.4*m,s*(.12+rng()*.48),s*(rng()-.4)));
      twigs.branch(tip,twig,s*.022,'#946335');
      const r=s*(.3+rng()*.37);
      greens.add(tip.clone().lerp(twig,.6).toArray(),[r,r,r],[.71-rng()*1.9,2.4*m+b,rng()*1.4-.7],m%2?'#c8cb8a':'#acb87c');
      flower(twig,s*(.20+rng()*.193),m%4?shade:colors[Math.floor(rng()*colors.length)]);
     }
    }
   }
  }
 }
 // Low clumps frame the water without growing through the marble kerbs.
 for(const side of [-1,1])for(let i=0;i<44;i++){
  const a=i/44*Math.PI,far=i<27;
  const x=side*(far?7+i*.53:20.9+Math.sin(a)*.86),z=far?-4.8-Math.sin(a)*1.9:1.6+(i-27)*.8;
  const p=new T.Vector3(x,0,z);
  for(let k=0;k<12;k++){
   const b=k*2.4,tip=p.clone().add(vector(b,.29+rng()*.57,.39+rng()*.75));
   twigs.branch(p,tip,.033,'#657c34');
   for(let j=0;j<3;j++)greens.add(p.clone().lerp(tip,.34+.25*j).toArray(),[.58,.6,.72],[-rng()*.7,b+j*2,rng()*1.3-.65]);
   if(k%3===0)flower(tip,.17+rng()*.16,colors[(i+k)%colors.length]);
  }
 }
 const bark=new T.MeshStandardMaterial({roughness:.89});
 bark.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 grain;');
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 grain;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\ngrain=uv;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float u=grain.x*6.2831853,v=grain.y;
   float curl=.09*sin(u*4.+v*3.)+.04*sin(u*8.-v*7.);
   float ridge=sin((u+curl)*23.)+sin((u-curl)*46.);
   diffuseColor.rgb*=vec3(1.,.89,.86)*(.85+.16*ridge+.2*sin(u*6.+v*3.));
  `);
 };
 wood.build(root,'flowering-tree-limbs',new T.CylinderGeometry(.70,1,1,9),bark);
 twigs.build(root,'flowering-tree-twigs',new T.CylinderGeometry(.39,1,1,3,1,true),bark,false);
 const foliage=new T.MeshStandardMaterial({vertexColors:true,roughness:.71,side:T.DoubleSide});
 greens.buildBeds(root,'flowering-tree-leaves',leafBlade(),leafBlade(2),foliage,16);
 const silk=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,side:T.DoubleSide,emissive:'#603130'});
 blooms.buildBeds(root,'flowering-tree-blossoms',plumBlossom(),plumBlossom(2),silk,16);
 hearts.build(root,'flowering-tree-pollen',new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:'#f7bd41',emissive:'#9f511b'}),false);
 rocks.build(root,'mossy-root-stones',new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial({flatShading:true,roughness:.87}));
 return root;
}
