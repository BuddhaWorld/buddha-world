import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {listeningDais as dais,daisHeight} from '../dialogue-runtime/presence.ts';
import {ponds,stepBounds} from './court-layout.ts';
import {courtMirror,moduleSize} from './court-mirror.ts';
import {CourtInstances,turn} from './court-instances.ts';
import {lotusPetal} from './botanical-lotuses.ts';
import {participationGarden} from './participation-garden.ts';

function trimBand(geometry:T.BufferGeometry,index:number){
 const uv=geometry.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setY(i,1-(index+.015+.97*(1-uv.getY(i)))*.25);
 return geometry;
}

function petalStone(){
 const shape=new T.Shape();
 shape.moveTo(0,0);shape.bezierCurveTo(-.32,.29,-.25,.62,0,1);
 shape.bezierCurveTo(.25,.62,.32,.29,0,0);
 return new T.ExtrudeGeometry(shape,{depth:.01,bevelSize:.007,bevelThickness:.004,curveSegments:7,bevelSegments:1}).rotateX(-Math.PI/2);
}

/** Three concentric rows of cut stones in individual raised gold settings. */
function mandalas(root:T.Group,gold:T.Material,marble:T.Texture){
 const beads=new CourtInstances(),frames=new CourtInstances(),gems=new CourtInstances(),rings=new CourtInstances();
 const floors=[[0,0],[moduleSize,0],[moduleSize*2,0],[dais.z,daisHeight]];
 for(const [z,y] of floors){
  for(const r of [.31,1.37,2.46,2.66])rings.add([0,y+.012,z],[r,r,1],[-Math.PI/2,0,0]);
  for(let i=0;i<48;i++){
   const a=i*turn/48;
   beads.add([2.56*Math.sin(a),y+.018,z-2.56*Math.cos(a)],[.034,.026,.05],[0,-a,0]);
  }
  for(const [layer,[inner,length,width,count]] of [[1.17,1.28,1.86,12],[.5,1.035,1.22,12],[.13,.69,.79,8]].entries()){
   for(let i=0;i<count;i++){
    const a=turn*(i+(layer===1?.5:0))/count;
    const d=inner+.032,color=layer===0?(i%2?'#9fffe8':'#a6c5ff'):layer===1?(i%2?'#fff2df':'#ffd2e0'):'#ffefc7';
    const h=y+.009+layer*.016;
    frames.add([Math.sin(a)*inner,h,z-Math.cos(a)*inner],[width,1,length],[0,-a,0]);
    gems.add([Math.sin(a)*d,h+.009,z-Math.cos(a)*d],[width*.85,1,length-.092],[0,-a,0],color);
   }
  }
  beads.add([0,y+.023,z],[.27,.044,.27]);
 }
 const stone=new T.MeshPhysicalMaterial({map:marble,metalness:.22,roughness:.23,clearcoat:.79,clearcoatRoughness:.17});
 // Cut gems sample the same marble veins as the slabs beneath their bezels.
 stone.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec3 site=(instanceMatrix*vec4(position,1.)).xyz;
    if(site.y>${(daisHeight/2).toFixed(2)})site.z-=${dais.z.toFixed(1)};
    vMapUv=fract(site.xz*vec2(1.,-1.)/${moduleSize}+.5);`);
 };
 beads.build(root,'mandala-gold-dots',new T.SphereGeometry(1,10,6),gold,false);
 rings.build(root,'mandala-brass-lines',new T.TorusGeometry(1,.0065,5,96),gold,false);
 const petal=petalStone();
 frames.build(root,'mandala-cloisonne',petal,gold,false);
 gems.build(root,'mandala-cut-stones',petal,stone,false);
}

function terrace(root:T.Group,ivory:T.Material,gold:T.Material,ornament:T.Material,marble:T.Texture){
 const treads=new CourtInstances(),lip=new CourtInstances(),risers=new CourtInstances();
 for(let i=0;i<dais.steps;i++){
  const {width,depth,top}=stepBounds(i),front=dais.z-depth/2;
  treads.add([0,top-dais.rise/2,dais.z],[width,dais.rise,depth]);
  lip.add([0,top-.027,dais.z],[width+.016,.035,depth+.015]);
  const count=Math.ceil(width/2.3),w=width/count;
  for(let j=0;j<count;j++)risers.add([(j+.5)*w-width/2,top-.12,front-.004],[w,.14,.012]);
 }
 treads.build(root,'eighteen-marble-steps',new T.BoxGeometry(),ivory);
 lip.build(root,'stair-gold-nosing',new T.BoxGeometry(),gold,false);
 risers.build(root,'stair-lotus-fascia',trimBand(new T.BoxGeometry(),1),ornament,false);
 // The landing itself is a solid stone cap. Its central lotus has separate inlays.
 const lids=new CourtInstances();
 for(const x of [-7,0,7])lids.add([x,daisHeight-.025,dais.z],[x?5.9:8,.062,6.65]);
 lids.build(root,'seat-stone-cap',new RoundedBoxGeometry(1,1,1,1,.003),new T.MeshPhysicalMaterial({map:marble,roughness:.29,clearcoat:.4}),false);
}

function banks(root:T.Group,ivory:T.Material,gold:T.Material,ornament:T.Material){
 const footings=new CourtInstances(),rims=new CourtInstances(),strips=new CourtInstances(),rails=new CourtInstances(),plinths=new CourtInstances();
 const finials=new CourtInstances(),jewels=new CourtInstances(),lamps=new CourtInstances();
 for(const p of ponds){
  footings.add([p.x,-.025,p.z],[p.rx+.17,.26,p.rz+.17]);
  for(const y of [.053,.256])rims.add([p.x,y,p.z],[p.rx,p.rz,1],[-Math.PI/2,0,0]);
  for(let i=0;i<96;i++){
   const a=i*turn/96,sn=Math.sin(a),cs=Math.cos(a),angle=Math.atan2(p.rz*sn,p.rx*cs);
   const x=p.x+p.rx*sn,z=p.z+p.rz*cs;
   const length=turn*Math.hypot(p.rx*cs,p.rz*sn)/96;
   strips.add([x,.114,z],[length+.012,.243,.39],[0,angle,0]);
   // A low balustrade along the far bank leaves a clear view over the near bank.
   const outer=sn*Math.sign(p.x);
   if(cs<-.4||outer>.83){
    rails.add([x,.69,z],[length+.04,.62,.118],[0,angle,0]);
    for(const y of [.36,1.025])plinths.add([x,y,z],[length+.03,.07,.15],[0,angle,0]);
   }
   if(i%6===0){
    const tall=cs<-.4||outer>.83,h=tall?1.16:.47;
    strips.add([x,h/2,z],[.38,h,.38],[0,angle,0]);
    for(const y of [h,h-.14])plinths.add([x,y,z],[.46,.072,.46],[0,angle,0]);
    finials.add([x,h+.089,z],[.20,.082,.20]);
    jewels.add([x,h+.273,z],[.132,.208,.132],[0,angle,0],i%12?'#ffbaca':'#fff4d5');
    for(let k=0;k<15;k++){
     const inner=k>=8,a=k*turn/(inner?7:8)+angle;
     lamps.add([x,h+.152,z],[.31,.31,.31],[inner?-.63:-.09,a,0],i%12?(inner?'#ffe3cd':'#ff95b7'):'#fffcec');
    }
   }
  }
 }
 footings.build(root,'lotus-pond-basins',new T.CylinderGeometry(1,1,1,128),ivory,false);
 rims.build(root,'lotus-pond-waterline',new T.TorusGeometry(1,.006,6,128),gold,false);
 strips.build(root,'carved-pond-coping',new RoundedBoxGeometry(1,1,1,1,.055),ivory);
 rails.build(root,'jewelled-balustrades',trimBand(new T.BoxGeometry(),2),ornament);
 plinths.build(root,'gilt-bank-caps',new T.BoxGeometry(),gold);
 finials.build(root,'lamp-settings',new T.SphereGeometry(1,12,6),gold);
 lamps.build(root,'lotus-lantern-glass',lotusPetal(),new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,emissive:'#a65339',roughness:.16,clearcoat:1,metalness:.25}));
 jewels.build(root,'bank-crystals',new T.OctahedronGeometry(1,1),new T.MeshPhysicalMaterial({emissive:'#c48546',roughness:.12,clearcoat:1,flatShading:true}));
}

function ringWall(top:number,bottom:number,h:number,band:number,repeats:number){
 const g=trimBand(new T.CylinderGeometry(top,bottom,h,160,1,true),band);
 // Each UV island spans one carved motif. Split the seam at each repeat.
 const flat=g.toNonIndexed();g.dispose();
 const attrs=flat.getAttribute('uv');
 for(let i=0;i<attrs.count;i+=3){
  const u0=Math.floor(Math.min(attrs.getX(i),attrs.getX(i+1),attrs.getX(i+2))*repeats+.0001);
  for(let j=i;j<i+3;j++)attrs.setX(j,attrs.getX(j)*repeats-u0);
 }
 return flat;
}

/** Dress the existing five elliptical steps without replacing their mesh. */
function preachingDais(root:T.Group,marble:T.Texture,gold:T.Material,ornament:T.Material,ivory:T.Material){
 const rails=new CourtInstances(),cornice=new CourtInstances(),pearl=new CourtInstances();
 const inset=new T.MeshPhysicalMaterial({map:marble,roughness:.29,clearcoat:.42});
 const add=(name:string,geometry:T.BufferGeometry,material:T.Material,y:number)=>{
  const m=new T.Mesh(geometry,material);m.name=name;m.position.set(0,y,-18);m.scale.z=.93*3.3/3.5;m.receiveShadow=true;root.add(m);return m;
 };
 for(let i=0;i<5;i++){
  const y=.54+i*.36,r=(4.90-i*.15)*3.5;
  add('lotus-frieze',ringWall(r+.035,r+.6,.345,i===4?0:1,32),ornament,y-.161);
  rails.add([0,y+.005,-18],[r+.028,r*.93*3.3/3.5,1],[-Math.PI/2,0,0]);
 }
 add('jade-pulpit',new T.CylinderGeometry(15.05,15.09,.062,128),inset,2);
 add('white-lotus-seat',new T.CylinderGeometry(10.7,11,.48,128),ivory,2.24);
 add('sapphire-lotus-frieze',ringWall(10.76,11.04,.41,0,20),ornament,2.24);
 add('gold-lotus-lip',new T.CylinderGeometry(10.86,10.83,.079,128),gold,2.49);
 // Low pearl balustrade follows the curve, with an opening on the central axis.
 for(const sign of [-1,1])for(let i=0;i<13;i++){
  const a=sign*(.34+i*.095),x=Math.sin(a)*14.4,z=-18+Math.cos(a)*12.56;
  cornice.add([x,2.58,z],[.29,1.18,.29],[0,a,0]);
  pearl.add([x,3.29,z],[.19,.26,.19]);
  if(i===12)continue;
  const b=a+.0475*sign;
  for(const y of [2.33,2.96])cornice.add([Math.sin(b)*14.4,y,-18+Math.cos(b)*12.56],[1.43,.095,.135],[0,b,0]);
 }
 rails.build(root,'tiered-gold-edging',new T.TorusGeometry(1,.003,6,128),gold,false);
 cornice.build(root,'palace-terrace-rails',new T.BoxGeometry(),gold);
 pearl.build(root,'palace-terrace-finials',new T.SphereGeometry(1,12,6),ivory);
 const supports=new T.Group();supports.name='side-lotus-platforms';root.add(supports);
 for(const [id,side] of [['manjushri',-1],['ksitigarbha',1]] as const){
  const platform=new T.Group();platform.name=id;
  platform.position.set(side*12,0,-side);
  const base=new T.Mesh(new T.CylinderGeometry(2.48,2.65,.64,64),ivory);base.position.y=.235;
  const border=new T.Mesh(ringWall(2.53,2.60,.24,0,8),ornament);border.position.y=.375;
  const rim=new T.Mesh(new T.CylinderGeometry(2.56,2.56,.07,64),gold);rim.position.y=.527;
  platform.add(base,border,rim);supports.add(platform);
 }
}

function palaceJewels(root:T.Group,gold:T.Material,ornament:T.Material,ivory:T.Material){
 const shafts=new CourtInstances(),bands=new CourtInstances(),beads=new CourtInstances(),drops=new CourtInstances();
 for(const x of [-31.5,31.5])for(const z of [-31.2,-54.3]){
  for(const [low,high,r] of [[3.87,6.98,1.67],[7.48,28.57,1.56],[29.1,42.1,1.36]]){
   shafts.add([x,(low+high)/2,z],[r,high-low,r]);
   bands.add([x,low,z],[r+.24,.34,r+.24]);
  }
 }
 for(let j=0;j<9;j++){
  for(let k=0;k<3;k++)for(let i=0;i<=16;i++){
   const u=i/16,x=(j+u-4.5)*7,y=47.6-4*u*(1-u)*(1.5+k*1.7);
   beads.add([x,y,-29.5],[.145,.155,.145]);
   if(i===8&&k===2)drops.add([x,y-.5,-29.5],[.26,.62,.26],[0,0,0],j%2?'#2e8ed2':'#64cfdf');
  }
 }
 shafts.build(root,'crystal-column-sheaths',trimBand(new T.CylinderGeometry(.94,1,1,32,1,true),3),ornament);
 bands.build(root,'column-collars',new T.CylinderGeometry(1,1,1,32),gold);
 beads.build(root,'canopy-pearl-swags',new T.SphereGeometry(1,8,5),ivory);
 drops.build(root,'canopy-jewel-drops',new T.OctahedronGeometry(1),new T.MeshPhysicalMaterial({metalness:.28,roughness:.14,clearcoat:1}));
}

export function assemblyCourt(marble:T.Texture,trim:T.Texture,compact:boolean){
 const root=new T.Group();root.name='assembly-lotus-court';
 const ivory=new T.MeshPhysicalMaterial({color:'#fff2e9',metalness:.09,roughness:.32,clearcoat:.38});
 const gold=new T.MeshStandardMaterial({color:'#ffbd4b',metalness:.78,roughness:.23,emissive:'#623414',envMapIntensity:1.35});
 const ornament=new T.MeshStandardMaterial({map:trim,metalness:.32,roughness:.28});
 const surface=courtMirror(marble,compact);root.add(surface);
 terrace(root,ivory,gold,ornament,marble);mandalas(root,gold,marble);banks(root,ivory,gold,ornament);preachingDais(root,marble,gold,ornament,ivory);palaceJewels(root,gold,ornament,ivory);
 root.add(participationGarden());
 root.userData.tick=surface.userData.tick;root.userData.refresh=surface.userData.refresh;
 return root;
}
