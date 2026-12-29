import * as T from 'three';
import {frame,part,type Enamel} from './heaven-ornament';
import {bridge,bridgeHeight,galleryBay} from './heaven-layout.ts';
import {seeded} from './scenery';

export function jadeBridge(root:T.Group,art:Enamel){
 const segments=20,step=(bridge.right-bridge.left)/segments;
 for(let i=0;i<=segments;i++){
  const x=bridge.left+i*step,y=bridgeHeight(x);
  if(i<segments){
   const next=bridgeHeight(x+step);
   const span=frame(root,x+step/2,(y+next)/2,bridge.z);
   span.rotation.z=Math.atan2(next-y,step);
   const length=Math.hypot(step,next-y)+.05;
   art.box(span,art.stone,0,-.62,0,length,1.24,bridge.width);
   // The inlay follows the same slope as each piece of the curved deck.
   art.panel(span,1,0,.015,0,bridge.width-1.17,length-.12,.028).rotation.set(-Math.PI/2,0,Math.PI/2);
   art.box(span,art.gold,length/2,.018,0,.046,.04,bridge.width-.42);
   for(const side of [-1,1]){
    const z=side*bridge.width/2;
    art.box(span,art.gold,0,-.2,z,length,.23,.38);
    art.box(span,art.gold,0,.068,z*.881,length,.08,.12);
    art.panel(span,1,0,1.53,z,length,1.78,.53);
    art.box(span,art.stone,0,2.76,z,length,.55,.84);
    art.box(span,art.gold,0,3.1,z,length,.13,.96);
   }
  }
  for(const sign of [-1,1]){
   const z=bridge.z+sign*bridge.width/2;
   art.box(root,art.stone,x,y+1.45,z,.83,3.67,.83);
   art.ring(root,x,y+3.4,z,.65,.37);
   art.jewel(root,x,y+4.09,z,.48,i%2===0?3:1);
  }
  if(i>0&&i<segments&&i%5===0){
   art.box(root,art.stone,x,(y-2.6)/2,bridge.z,2.8,y+2.6,8.3);
   for(const sign of [-1,1])art.panel(root,1,x,y*.39,bridge.z+sign*4.14,2.88,y*.86,.28);
   for(const h of [.03,y-1.32])art.box(root,art.gold,x,h,bridge.z,3.26,.24,8.69);
  }
 }
}

// Successive courtyards form a distant skyline, with colonnades following the
// curve of the hill. All the silhouette details are geometry, even at the back.
export function distantGalleries(root:T.Group,art:Enamel,roof:T.Material){
 const random=seeded(730);
 const marble=new T.MeshStandardMaterial({color:'#b7bdda',roughness:.65,metalness:.12});
 const shadow=new T.MeshStandardMaterial({color:'#747a90',roughness:.73});
 const finial=new T.CylinderGeometry(.22,1.84,6.8,6);
 const ridge=new T.CylinderGeometry(6,16,5,4);
 for(let j=0;j<4;j++){
  for(let i=-9;i<=9;i++){
   const {x,z,width:w,top}=galleryBay(i,j);
   const g=frame(root,x,top,z,-Math.atan(x*.000174));
   art.box(g,marble,0,-top/2,-63,w+2,top,126);
   art.box(g,shadow,0,-13,0,w,12,1);
   for(let k=-3;k<=3;k++)art.panel(g,0,k*w/7,-7.52,1.7,w/7,2.47,.55);
   art.panel(g,1,0,-22.2,.71,w,6.5,.76);
   art.panel(g,0,0,-27.6,.98,w,2.63,.96);
   for(const h of [-37,-19,-4.7])art.box(g,art.gold,0,h,1.48,w,.87,2.38);
   for(let n=0;n<8;n++){
    const dx=(n-3.5)*w/8;
    art.box(g,marble,dx,-17,1,2.31,28,3.2);
    art.box(g,art.gold,dx,-6.4,1.5,3.8,2,3.46);
    art.panel(g,1,dx,-34.5,.72,w/8,11,.86);
    art.box(g,marble,dx,1.1,1.5,1.5,5.4,1.5);
    art.ring(g,dx,4,1.5,1.1,1.35);
   }
   art.box(g,art.gold,0,1.4,1.5,w,.67,1);
   art.box(g,art.stone,0,-2.4,0,w+1,4.5,4);
   art.box(g,art.gold,0,-.54,2,w+.4,.97,1.1);
   const guard=frame(g,(random()-.5)*w*.55,0,-4,0,.66+random()*.83);
   for(const dx of [-8,8])art.box(guard,marble,dx,6.5,0,2.85,13,9);
   art.panel(guard,0,0,12,0,21,3,10);
   part(guard,ridge,roof,0,15.6,0).rotation.y=Math.PI/4;
   part(guard,finial,art.gold,0,21.4,0);
  }
 }
 // The smaller archways repeat the central opening on the upper approach.
 for(const [x,y,z,s] of [[0,7,-118,.61],[0,7,-146,.42],[-57,7,-117,.52],[-65,20,-214,.64],
  [-85,34,-313,.7],[-104,47,-435,.72]]){
  art.gate(frame(root,x,y,z,0,s),roof,false);
 }
}
