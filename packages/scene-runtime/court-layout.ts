import {listeningDais as dais} from '../dialogue-runtime/presence.ts';

// Dimensions shared by the garden meshes, walking limits and seated view.
export const ponds=[-1,1].map(side=>({x:side*12.15,z:5.9,rx:7.65,rz:9.25}));
export const waterHeight=.15;
export const flowerTrees=[
 {x:-21.65,z:3.3,size:1.20}, {x:21.85,z:3.8,size:1.05},
 {x:-23.7,z:-12.8,size:.91}, {x:23.3,z:-12.4,size:.89},
 {x:-18.2,z:26.5,size:.64}, {x:18.2,z:26.5,size:.71}
];
export function stepBounds(i:number){
 return {width:(dais.halfWidth-i*dais.tread)*2,depth:(dais.halfDepth-i*dais.tread)*2,top:(i+1)*dais.rise};
}
export function courtHeight(x:number,z:number){
 const run=Math.min(dais.halfWidth-Math.abs(x),dais.halfDepth-Math.abs(z-dais.z));
 return Math.max(0,Math.min(dais.steps,Math.floor(run/dais.tread)+1))*dais.rise;
}
export function courtWalkable(x:number,z:number){
 if(Math.abs(x)>18||z<5||z>33)return false;
 if(ponds.some(p=>((x-p.x)/(p.rx+.55))**2+((z-p.z)/(p.rz+.55))**2<=1))return false;
 return !flowerTrees.some(t=>Math.hypot(x-t.x,z-t.z)<t.size*2.2+.3);
}
