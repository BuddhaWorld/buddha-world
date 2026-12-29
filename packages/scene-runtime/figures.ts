import * as T from 'three';
import {Craft} from './geometry.ts';

export function lotus(c:Craft,parent:T.Object3D,r=1.4,y=0){
  const gold=c.mat('#ddb149',0.62,0.30),light=c.mat('#f6ced9',0.04,0.72);light.side=T.DoubleSide;
  c.cylinder(parent,gold,[0,y+0.13,0],r*0.78,r*0.9,0.26);
  for(let layer=0;layer<2;layer++)for(let i=0;i<16;i++)c.petal(parent,light,i/16*Math.PI*2+layer*0.2,r*0.46,y+0.22+layer*0.18,r*0.62);
  c.cylinder(parent,c.mat('#ffe4a3',0.3),[0,y+0.47,0],r*0.72,r*0.62,0.2);
}

