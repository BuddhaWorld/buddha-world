import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {yakshaCostume,samplePatch} from './sea-costume.ts';
import {seeded} from './geometry.ts';

// These are articulated three-dimensional meshes, not layered portraits.
// Appearance of Wudu is an artistic design; the sutra names him and records his courteous speech.
type Limb={group:T.Group;elbow:T.Group;side:number;phase:number};
const smooth=(color:string,metalness=0,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness});
function ellipsoid(parent:T.Object3D,m:T.Material,p:number[],s:number[],segments=16){const o=new T.Mesh(new T.SphereGeometry(1,segments,10),m);o.position.fromArray(p);o.scale.fromArray(s);parent.add(o);return o;}
function tube(parent:T.Object3D,m:T.Material,pts:number[][],radius:number,end=.01){const steps=radius<.07?4:9,curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p as [number,number,number]))),g=new T.TubeGeometry(curve,steps,1,6,false),pos=g.getAttribute('position');for(let i=0;i<pos.count;i++){const t=Math.floor(i/7)/steps,center=curve.getPointAt(t),delta=new T.Vector3().fromBufferAttribute(pos,i).sub(center).multiplyScalar(T.MathUtils.lerp(radius,end,t));pos.setXYZ(i,center.x+delta.x,center.y+delta.y,center.z+delta.z);}g.computeVertexNormals();const o=new T.Mesh(g,m);parent.add(o);return o;}
function mergePart(group:T.Group){group.updateMatrixWorld(true);const map=new Map<T.Material,T.BufferGeometry[]>();const inv=group.matrixWorld.clone().invert();group.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv);const mat=o.material as T.Material;const list=map.get(mat)??[];list.push(g);map.set(mat,list);});group.clear();for(const [m,gs]of map){const g=mergeGeometries(gs);gs.forEach(x=>x.dispose());if(g)group.add(new T.Mesh(g,m));}}
function batchPivots(root:T.Group){const groups:T.Group[]=[];root.traverse(o=>{if(o instanceof T.Group)groups.push(o);});for(const group of groups){const meshes=group.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&!o.userData.dynamic);const bins=new Map<T.Material,T.BufferGeometry[]>();for(const o of meshes){o.updateMatrix();const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix);const mat=o.material as T.Material,list=bins.get(mat)??[];list.push(g);bins.set(mat,list);}for(const [mat,gs]of bins){const g=mergeGeometries(gs);gs.forEach(x=>x.dispose());if(g)group.add(new T.Mesh(g,mat));}for(const o of meshes){o.removeFromParent();o.geometry.dispose();}}}
function face(parent:T.Group,skin:T.Material,horn:T.Material,eyes:T.Material,variant=0){
 const head=new T.Group();parent.add(head);
 ellipsoid(head,skin,[0,0,0],[.49,.62,.39]);ellipsoid(head,skin,[0,-.28,.2],[.42,.29,.32]);
 const dark=smooth('#172825'),mouth=smooth('#2c101c'),ivory=smooth('#e8d2a1',.12),pupil=smooth('#0d1110');
 ellipsoid(head,mouth,[0,-.24,.45],[.29,.12,.035]);
 for(const s of [-1,1]){
  ellipsoid(head,skin,[s*.28,.03,.32],[.25,.2,.13]);ellipsoid(head,dark,[s*.21,.16,.397],[.18,.115,.036]);
  ellipsoid(head,eyes,[s*.21,.17,.432],[.10,.032,.026]);ellipsoid(head,pupil,[s*.21,.17,.455],[.022,.052,.016]);
  const brow=ellipsoid(head,skin,[s*.21,.28,.4],[.25,.085,.1]);brow.rotation.z=s*.23;
  tube(head,skin,[[s*.4,.08,0],[s*.66,.18,0],[s*.9,.48,-.05]],.16,.008);
  tube(head,horn,[[s*.3,.45,-.1],[s*.5,.78,-.2],[s*.48,1.1,-.16],[s*.29,1.35,.02]],.14,.003);
  tube(head,ivory,[[s*.23,-.32,.45],[s*.26,-.12,.53],[s*.2,.04,.54]],.055,.003);
  for(let i=0;i<4;i++)tube(head,horn,[[s*(.25+i*.09),.46,-.2],[s*(.42+i*.09),.1,-.39],[s*(.42+i*.07),-.65-i*.08,-.35]],.07,.006);
 }
 ellipsoid(head,skin,[0,.04,.45],[.11,.19,.13]);ellipsoid(head,skin,[0,-.07,.5],[.19,.08,.1]);
 if(variant){ellipsoid(head,dark,[0,.43,.39],[.10,.14,.035]);ellipsoid(head,eyes,[0,.43,.425],[.045,.085,.015]);}
 for(let i=0;i<6;i++)tube(head,horn,[[(i-2.5)*.075,-.42,.3],[(i-2.5)*.06,-.68,.33],[(i-2.5)*.04,-.83,.22]],.04,.002);
 mergePart(head);return head;
}
function robe(material:T.Material){const g=new T.CylinderGeometry(.52,1.05,2.5,32,12,true),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=p.getY(i),a=Math.atan2(z,x),fold=1+.055*Math.sin(a*22+y*.8);p.setXYZ(i,x*fold,y+.08*Math.sin(a*7),z*fold*.7);}g.computeVertexNormals();return new T.Mesh(g,material);}
export function createGhost(king=false,variant=0,art?:T.Texture){
 const root=new T.Group(),body=new T.Group();root.add(body);root.name=king?'无毒鬼王':'多形夜叉';
 const skin=smooth(king||art?'#49645c':variant%2?'#744a50':'#385e68',.12,.58),hair=smooth('#172525',.15),gold=smooth('#ac8549',.65,.38),cloth=smooth(king?'#243f43':'#4c3435',.1,.75),eyes=new T.MeshBasicMaterial({color:'#f8c15e'});
 const torso=new T.Group();torso.position.y=2.55;body.add(torso);
 let head:T.Group,skirt:T.Mesh;
 if(art){
  ({head,skirt}=yakshaCostume(body,torso,art,eyes,gold));
  head.scale.setScalar(.86);head.position.y=1.61;
 }else{
  ellipsoid(torso,skin,[0,.57,0],[.69,.89,.37]);
 for(const s of [-1,1]){ellipsoid(torso,skin,[s*.32,.84,.27],[.34,.27,.17]);ellipsoid(torso,gold,[s*.69,.91,0],[.37,.16,.39]);if(s>0)for(let i=0;i<3;i++){const band=new T.Mesh(new T.TorusGeometry(.71-i*.06,.028,6,40),gold);band.scale.y=.40;band.position.set(0,.56-i*.17,.34);torso.add(band);}}
 skirt=robe(cloth);skirt.position.y=1.32;skirt.userData.dynamic=true;body.add(skirt);cloth.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat thread=sin(vViewPosition.y*250.)*sin(vViewPosition.x*250.);diffuseColor.rgb*=.90+thread*.05;');};
 for(let i=0;i<16;i++){const a=i/16*Math.PI*2;const plate=new T.Mesh(new T.BoxGeometry(.15,.72,.055),gold);plate.position.set(Math.sin(a)*.62,2.47,Math.cos(a)*.42);plate.rotation.y=a;body.add(plate);}
 for(const s of [-1,1]){ellipsoid(body,skin,[s*.42,.23,.17],[.21,.26,.44]);for(let i=0;i<3;i++)tube(body,gold,[[s*.42+(i-1)*.10,.2,.4],[s*.42+(i-1)*.11,.15,.67]],.06,.005);}
 head=face(torso,skin,hair,eyes,variant);head.scale.setScalar(.82);head.position.y=1.60;

 }
 if(king){for(let i=0;i<7;i++){const a=(i-3)*.25;const prong=new T.Mesh(new T.ConeGeometry(.075,.45+(i===3?.18:0),6),gold);prong.position.set(Math.sin(a)*.49,2.15,Math.cos(a)*.31);prong.rotation.z=-a*.6;torso.add(prong);}}
 const limbs:Limb[]=[];const pairs=king?1:variant%2?3:2;
 for(let j=0;j<pairs;j++)for(const s of [-1,1]){
  const arm=new T.Group();arm.position.set(s*.63,.82-j*.38,-j*.1);torso.add(arm);
  if(art){
   ellipsoid(arm,skin,[s*.17,-.107,0],[.251,.25,.259],10);
   ellipsoid(arm,skin,[s*.33,-.42,.089],[.202,.301,.192],10).rotation.z=s*.4;
  }
  tube(arm,skin,[[0,0,0],[s*.35,-.3,.02],[s*.46,-.69,.14]],.21,.14);
  const fore=new T.Group();fore.position.set(s*.46,-.69,.14);arm.add(fore);fore.name='elbow';ellipsoid(fore,skin,[0,0,0],[.147,.155,.15],8);
  tube(fore,skin,[[0,0,0],[s*.02,-.34,.16],[-s*.13,-.61,.29]],.15,.1);ellipsoid(fore,skin,[-s*.12,-.67,.3],[.13,.22,.07]);
  for(let k=0;k<4;k++)tube(fore,skin,[[-s*.12+(k-1.5)*.055,-.72,.34],[-s*.12+(k-1.5)*.055,-.99,.40],[-s*.14+(k-1.5)*.05,-1.02,.45]],.028,.011);
  tube(fore,skin,[[-s*.22,-.56,.34],[-s*.3,-.74,.40],[-s*.24,-.8,.46]],.05,.012);
  if(art){
   const cuff=new T.Mesh(new T.CylinderGeometry(.173,.132,.34,10),gold);
   cuff.position.set(-s*.062,-.405,.196);cuff.rotation.set(-.47,0,-s*.34);fore.add(cuff);
  }
  const bracelet=new T.Mesh(new T.TorusGeometry(.13,.035,6,20),gold);bracelet.rotation.x=Math.PI/2;bracelet.position.set(-s*.10,-.56,.28);fore.add(bracelet);
  if(!art&&!king&&j===pairs-1){const blade=new T.Mesh(new T.ConeGeometry(.14,1.7,3),smooth('#959e98',.82,.28));blade.position.set(-s*.1,-1.7,.38);blade.rotation.z=Math.PI;fore.add(blade);}
  arm.rotation.z=s*(king?-.5:.6+j*.45);limbs.push({group:arm,elbow:fore,side:s,phase:j});
  mergePart(fore);
 }
 torso.name='chest';head.name='head';
 root.userData={body,height:5.6,model:true,kind:king?'鬼王':'夜叉',tick:(t:number,speaking=false)=>{
  const reach=king?0:root.userData.reaching??0,breath=Math.sin(t*1.75);
  body.position.y=.046*breath-reach*.18;
  torso.scale.y=1+.017*breath;
  torso.rotation.set(king?0:.08+reach*.44+.06*Math.sin(t*2),Math.sin(t*1.42)*.23,Math.sin(t*1.2)*.055);
  head.rotation.set(.11+.11*Math.sin(t*1.63-.45)-reach*.07,-torso.rotation.y*.58+Math.sin(t*.91)*.16,.05*Math.sin(t*2.1));
  for(const l of limbs){
    const phase=t*2.1-l.phase*.94+l.side*.62;
    const sweep=Math.sin(phase),extension=Math.sin(phase-.7);
    l.group.rotation.z=l.side*(king?-.5-(speaking?.14:0):1.54-l.phase*.694+.31*sweep-.29*reach);
    l.group.rotation.x=king?.12*sweep:-.28-.58*reach-.32*extension;
    l.group.rotation.y=l.side*(.1-.32*extension+.24*reach);
    l.elbow.rotation.x=-.58-.34*Math.cos(phase-.5)+.37*reach;
    l.elbow.rotation.z=l.side*((l.phase===0?.34:-.2)+.29*Math.sin(phase-.75));
  }
  skirt.rotation.y=-.12*Math.sin(t*1.42-.45);
  skirt.rotation.z=(art?.021:.055)*Math.sin(t*1.2-.8);
 }};
 batchPivots(root);return root;
}
function joint(parent:T.Group,name:string,x:number,y:number,z:number){
 const part=new T.Group();part.name=name;part.position.set(x,y,z);parent.add(part);return part;
}

// Cambered wing panels meet along the same hinge, including the trailing edge.
function wingPanel(group:T.Group,material:T.Material,side:number,outer:boolean){
 const uv:number[]=[],positions:number[]=[],indices:number[]=[];
 for(let i=0;i<=12;i++){
  const u=i/12;
  for(let j=0;j<=5;j++){
   const v=j/5;
   const chord=outer?2.18*(1-u*.96):1.61+.57*u;
   const sweep=outer?1.68*u*u:.33*u;
   const camber=outer?.36*Math.sin(u*Math.PI)-.48*u:.62*u;
   const scallop=.33*Math.sin(u*Math.PI*(outer?4:2))**2*v*v;
   uv.push((1326-u*126-v*36)/1774,1-(128+v*85+u*11)/887);
   positions.push(side*u*(outer?2.58:1.45),camber+.22*Math.sin(Math.PI*v)-.19*v,-sweep-v*chord+scallop);
   if(i&&j){const p=i*6+j;indices.push(p-7,p-1,p,p-7,p,p-6);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
 group.add(new T.Mesh(g,material));
}

export function createIronBeast(winged=false,art?:T.Texture){
 const root=new T.Group(),metal=smooth('#425560',.52,.42),edge=smooth('#ac9981',.62,.32),dark=smooth('#121c25'),eye=new T.MeshBasicMaterial({color:'#ffaa40'});
 const body=joint(root,'spine',0,0,0);
 if(art){
  metal.map=art;metal.color.set('#617a93');metal.metalness=.43;metal.roughness=.54;
  metal.emissive.set('#0a1820');
  edge.color.set('#ad854e');
 }
 ellipsoid(body,metal,[0,0,-.15],[.75,.63,1.87]);
 ellipsoid(body,metal,[0,.1,.74],[.85,.74,.95]);
 const neck=joint(body,'neck',0,.16,1);
 ellipsoid(neck,metal,[0,.12,.46],[.53,.58,.8]);
 const head=joint(neck,'head',0,.2,.9);
 ellipsoid(head,metal,[0,0,0],[.64,.55,.72]);
 ellipsoid(head,dark,[0,-.04,.56],[.43,.18,.5]);
 for(const s of [-1,1]){
  ellipsoid(head,dark,[s*.17,.14,.98],[.109,.069,.1],8);
  for(let i=0;i<5;i++){
   const y=.41-i*.155;
   tube(head,metal,[[.41*s,y,0],[.68*s,y+.04,-.26],[.81*s,y-.08,-.49],[.69*s,y+.05,-.86]],.147,.003);
  }
 }
 ellipsoid(head,metal,[0,.05,.52],[.46,.21,.56]);
 const jaw=joint(head,'jaw',0,-.18,.06);
 ellipsoid(jaw,metal,[0,-.01,.48],[.42,.15,.59]);
 for(const s of [-1,1]){
  ellipsoid(head,eye,[s*.445,.18,.445],[.097,.048,.098],10).rotation.z=s*.42;
  ellipsoid(head,edge,[s*.39,.295,.39],[.25,.06,.17],10).rotation.z=s*.3;
  tube(head,edge,[[s*.36,.38,-.1],[s*.57,.88,-.44],[s*.58,1.12,-.99]],.165,.004);
  for(let i=0;i<6;i++)tube(head,edge,[[s*.35,.01,.31+i*.108],[s*.31,-.14-(i===2?.18:0),.32+i*.108]],.048,.003);
  for(let i=0;i<5;i++){
   const z=1.09-i*.55;
   tube(body,edge,[[s*.1,.61,z],[s*.62,.47,z-.12],[s*(.8-i*.05),.06,z-.37]],.072,.02);
  }
 }
 for(let i=0;i<11;i++){
  const z=-1.7+i*.26,h=.27+.49*Math.sin(Math.PI*i/14);
  const rise=.19+.28*Math.sin(i*.32)+.09*Math.sin(i*2.4);
  tube(body,metal,[[0,h-.19,z],[0,h+rise*.6,z-.1],[0,h+rise,z-.36]],.198,.004);
  tube(body,edge,[[0,h-.08,z+.12],[0,h+rise*.6,z],[0,h+rise,z-.36]],.041,.003);
 }
 const tail:T.Group[]=[];
 for(let i=0;i<5;i++){
  const part=joint(tail[i-1]??body,'tail',0,0,i?-.68:-1.49);tail.push(part);
  const r=.395-i*.073;
  tube(part,metal,[[0,0,.09],[0,0,-.37],[0,0,-.77]],r,i===4?.005:r-.066);
  if(i<4)tube(part,edge,[[0,r-.012,-.35],[0,r+.25,-.68]],.09,.002);
 }
 const wings:{base:T.Group,tip:T.Group,side:number}[]=[],legs:{arm:T.Group,foot:T.Group,phase:number,side:number}[]=[];
 if(winged){
  const membrane=smooth(art?'#668ba6':'#4e636c',.28,.56);
  if(art)membrane.map=art;membrane.side=T.DoubleSide;
  for(const s of [-1,1]){
   const base=joint(body,'wing',s*.48,.37,.78),tip=joint(base,'wingtip',s*1.45,.62,-.33);
   wingPanel(base,membrane,s,false);wingPanel(tip,membrane,s,true);
   tube(base,edge,[[0,0,0],[s*.72,.31,-.17],[s*1.45,.62,-.33]],.16,.09);
   for(let j=1;j<=4;j++){
    const u=j/4,dy=.36*Math.sin(u*Math.PI)-.48*u;
    tube(tip,edge,[[0,0,0],[s*1.27*u,.28+.27*dy,-.8],[s*2.58*u,dy-.19,-1.68*u*u-2.18*(1-u*.96)]],.08,.013);
   }
   tube(tip,edge,[[0,0,0],[s*1.29,.13,-.42],[s*2.59,-.48,-1.68]],.105,.012);
   wings.push({base,tip,side:s});
  }
 }else for(const s of [-1,1])for(const z of [-1.03,.82]){
  const arm=joint(body,'haunch',s*.55,.03,z),foot=joint(arm,'paw',s*.54,-.52,-.2);
  ellipsoid(arm,metal,[s*.17,-.13,0],[.31,.37,.42],10);
  tube(arm,metal,[[0,0,0],[s*.35,-.29,0],[s*.54,-.52,-.2]],.28,.14);
  tube(foot,metal,[[0,0,0],[s*.1,-.28,.26],[s*.12,-.31,.64]],.16,.086);
  for(let i=-1;i<=1;i++)tube(foot,edge,[[s*.12+i*.064,-.31,.57],[s*.15+i*.16,-.39,.98]],.064,.002);
  legs.push({arm,foot,phase:(s<0?Math.PI:0)+(z<0?2.39:0),side:s});
 }
 if(art){
  root.traverse(obj=>{
   if(obj instanceof T.Mesh&&obj.material===metal){
    samplePatch(obj.geometry,971,445,60,45);
   }
  });
  for(const side of [-1,1]){
   for(let i=0;i<7;i++){
    const plate=ellipsoid(body,metal,[side*(.69-.023*i),.28-.017*i,1.14-i*.389],[.187,.316,.5],9);
    samplePatch(plate.geometry,868,445,74,65);
    plate.rotation.set(-.25,-side*.36,side*.27);
   }
   const fin=tail[4];
   for(let i=0;i<3;i++){
    tube(fin,edge,[[0,0,-.15],[side*.19,0,-.5],[side*(.28+.18*i),.06,-1.03-i*.12]],.098,.004);
   }
  }
 }
 root.userData={kind:winged?'铁翼恶兽':'铁身恶兽',tick:(t:number)=>{
  const reach=root.userData.reaching??0,cycle=t*(winged?4.85:2.8),sway=Math.sin(cycle);
  body.position.y=(winged?-.23:.11)*Math.cos(cycle-.7);
  body.rotation.set(.07*Math.sin(cycle-.5)+.19*reach,(winged?.04:.15)*sway,.095*Math.cos(cycle));
  neck.rotation.set(-.18-.14*Math.sin(cycle-.97)-.14*reach,-body.rotation.y*.67,0);
  head.rotation.set(.13*Math.sin(cycle-1.5)+.21*reach,.19*Math.sin(t*1.72),-.6*body.rotation.z);
  jaw.rotation.x=.08+.15*(1+Math.cos(cycle-1.2))+reach*.49;
  tail.forEach((part,i)=>{
   part.rotation.y=Math.sin(cycle-i*.66-.5)*(winged?.16:.32);
   part.rotation.x=.07+.13*Math.sin(t*2.6-i*.58);
  });
  for(const {base,tip,side} of wings){
   base.rotation.z=side*(.59*sway-.12);
   tip.rotation.z=side*(.37*Math.sin(cycle-.98)-.1);
   tip.rotation.y=side*.24*Math.cos(cycle-.8);
  }
  for(const {arm,foot,phase,side} of legs){
   arm.rotation.x=.82*Math.sin(cycle+phase);
   arm.rotation.z=side*(.24+.28*Math.cos(cycle+phase));
   foot.rotation.x=-.34-.46*Math.sin(cycle+phase-.97);
  }
 }};
 batchPivots(root);return root;
}
export function seaAssembly(){const root=new T.Group(),rng=seeded(708),moving:T.Group[]=[];
 for(let i=0;i<7;i++){const beast=createIronBeast(i<3);beast.scale.setScalar(1.2+i%3*.35);beast.userData.phase=i;beast.userData.origin=new T.Vector3((i%2?-1:1)*(10+i*3),i<3?10+i*1.8:-.3,-12-i*5);root.add(beast);moving.push(beast);}
 for(let i=0;i<5;i++){const y=createGhost(false,i);y.position.set((i%2?-1:1)*(11+i*3),.5,-7-i*6);y.scale.setScalar(.9+i%3*.18);root.add(y);moving.push(y);}
 root.userData.tick=(t:number)=>{for(const o of moving){const p=o.userData.phase;if(p!==undefined){const origin=o.userData.origin as T.Vector3;o.position.copy(origin);o.position.x+=Math.sin(t*.18+p)*6;o.position.z+=Math.cos(t*.18+p)*4;o.rotation.y=Math.cos(t*.18+p)*.6+(p%2?1:-1);o.userData.tick(t+p);}else{o.rotation.y=Math.sin(t*.2+o.position.x)*.15;o.userData.tick(t+o.position.x);}}};root.userData.counts={beasts:7,yakshas:5};return root;}
