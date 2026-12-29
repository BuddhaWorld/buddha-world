import * as T from 'three';
import {ornateCanopy} from './palace-ornament.ts';
import {Craft} from './geometry.ts';
import {ponds} from './court-layout.ts';
import {assemblyCourt} from './assembly-court.ts';
import {sceneTexture} from './texture-resources.ts';

export function celestialGarden(root:T.Group){
  // Preserve UVs, instance transforms and the shared reflective surface.
  const court=assemblyCourt(sceneTexture('atlas-materials/heaven-marquetry.png'),sceneTexture('atlas-materials/heaven-trim.png'),matchMedia('(max-width:700px)').matches);
  const previous=root.userData.tick;root.add(court);
  root.userData.tick=(time:number)=>{previous?.(time);court.userData.tick(time);};
  root.userData.refreshReflection=court.userData.refresh;
  root.userData.heavenFinishes.ponds+=ponds.length;
  root.userData.heavenFinishes.lotuses+=court.getObjectByName('botanical-lotus-beds')!.userData.plants;
}
export function ceremonialCanopy(c:Craft,root:T.Group){
  ornateCanopy(c,root);
  const gold=c.mat('#eab843',.66,.26),light=c.mat('#ffe5a0',.45,.35),white=c.mat('#fff4d9',.12,.8),jade=c.mat('#84c9ca',.18,.55);
  const glow=new T.MeshBasicMaterial({color:new T.Color('#ffdf85').multiplyScalar(2.3)});
  // 通透的主殿框架，立柱离开主要人物的视线。
  for(const s of [-1,1])for(const z of [-9,-16]){
    const x=s*9;c.cylinder(root,light,[x,6.7,z],.32,.48,13.4,32);c.cylinder(root,gold,[x,.5,z],.66,.78,1,32);
    for(const y of [1.1,2,8,11.8,13.0])c.cylinder(root,gold,[x,y,z],.48,.5,.15,32);
    for(let k=0;k<12;k++){const a=k/12*Math.PI*2;c.tube(root,gold,[[x+Math.sin(a)*.38,1.3,z+Math.cos(a)*.38],[x+Math.sin(a)*.32,12.8,z+Math.cos(a)*.32]],.022);}
    const cap=c.sphere(root,gold,[x,13.5,z],[.68,.4,.68],24);cap.rotation.y=.3;
    for(let j=0;j<3;j++){const yy=12.4-j*.55;c.sphere(root,j===2?glow:gold,[x,yy,z+.7],[.11,.16,.11],16);}
  }
  for(const z of [-9,-16]){
    c.mesh(root,new T.BoxGeometry(19.8,.44,.65),gold,[0,13.5,z]);c.mesh(root,new T.BoxGeometry(20,.14,.78),light,[0,13.8,z]);
    for(let i=-9;i<=9;i++){const x=i*.96;c.tube(root,gold,[[x-.42,13.35,z+.32],[x,12.88,z+.35],[x+.42,13.35,z+.32]],.04);c.sphere(root,glow,[x,12.8,z+.35],[.035,.10,.035],12);}
  }
  for(const s of [-1,1]){
    c.mesh(root,new T.BoxGeometry(.65,.44,8),gold,[s*9,13.5,-12.5]);
    // 玉色幡带与金色坠饰。
    for(const z of [-8.7,-15.7]){const ribbon=c.mesh(root,new T.PlaneGeometry(.60,5),jade,[s*9.7,10.3,z]);(ribbon.material as T.MeshStandardMaterial).side=T.DoubleSide;for(let j=0;j<7;j++)c.sphere(root,gold,[s*9.7,12.5-j*.6,z+.04],[.09,.13,.025],12);}
  }
  // 主殿金色藻井与叠檐，形成包围法会的完整顶盖。
  for(let tier=0;tier<2;tier++){
    const width=22-tier*2.7,depth=11-tier*2.1,y=13.9+tier*1.5,positions:number[]=[],indices:number[]=[],n=16;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const u=i/n*2-1,v=j/n*2-1,e=Math.max(Math.abs(u),Math.abs(v));positions.push(u*width/2,y+(1-e)*1.6+Math.pow(e,7)*.42,-12.5+v*depth/2);}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;indices.push(a,b,a+1,b,b+1,a+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();const roofMat=c.mat(tier?'#325fd1':'#24469b',.38,.24);roofMat.side=T.DoubleSide;c.mesh(root,g,roofMat);
    for(const side of [-1,1])c.tube(root,light,Array.from({length:29},(_,i)=>{const u=i/28*2-1;return[u*width/2,y+.44+Math.pow(Math.abs(u),8)*.22,-12.5+side*depth/2];}),.085);
  }
  const steps=5;for(let i=0;i<steps;i++){const slab=c.cylinder(root,i%2?white:light,[0,.09+i*.10,-5],4.9-i*.15,5.1-i*.15,.12,64);slab.scale.z=.93;}
}
