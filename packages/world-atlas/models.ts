import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {type AtlasScene,sceneById,groupColors} from './data';
import {mountainGeometry,mineralMaterial,foliageTexture,sky as createSky,cloudBanks,heightField,fbm,forest,waterSurface} from './scenery';
import {buildLandscape,buildGrandWorld} from './landscapes';
import {buildDetailedWorld} from './detailed-worlds';

export type WorldInteraction={id:string;title:string;topic:string;at:T.Vector3;conversation?:string;speaker?:string;line?:string;turn?:number};
export type Anchor={id:string;at:T.Vector3};
export type BuiltScene={root:T.Group;anchors:Anchor[];target:T.Vector3;eye:T.Vector3;extent:number;sky:string;water:T.ShaderMaterial[];stars?:boolean;level?:number;orbitPolarMax?:number;fov?:number;fogDensity?:number;exposure?:number;groundHeight?:(x:number,z:number)=>number;walkStart?:T.Vector3;walkHeading?:number;travelSpeed?:number;ready?:Promise<void>;interactions?:WorldInteraction[];update?:(camera:T.Camera,dt:number,reduced:boolean)=>void;lighting?:{sun:[number,number,number];target:[number,number,number];color:string;intensity:number;ambient:number;shadowSpan:number;environment?:string;rotation?:number;clearGoldSky?:boolean;bloom?:number;fill?:number;fxaa?:boolean}};
const TAU=Math.PI*2;
const rng=(seed:number)=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};

// 独立的程序化环境建模，不使用经文页面中的人物、状态或共享可变场景。
export class Atelier{
 root=new T.Group();materials=new Map<string,T.MeshStandardMaterial>();waters:T.ShaderMaterial[]=[];random:()=>number;continuous=false;
 constructor(seed=7){this.random=rng(seed);}
 mat(c:string,metal=.2,emission=0){const k=c+metal+emission;if(!this.materials.has(k)){const m=mineralMaterial(c,metal,1.5);m.emissive.set(c);m.emissiveIntensity=emission;this.materials.set(k,m);}return this.materials.get(k)!;}
 mesh(g:T.BufferGeometry,c:string|T.Material,p:number[]=[0,0,0],s?:number[],parent:T.Object3D=this.root){const m=new T.Mesh(g,typeof c==='string'?this.mat(c):c);m.position.fromArray(p);if(s)m.scale.fromArray(s);m.castShadow=!(c instanceof T.ShaderMaterial);m.receiveShadow=true;parent.add(m);return m;}
 box(c:string,p:number[],s:number[],parent:T.Object3D=this.root){return this.mesh(new T.BoxGeometry(1,1,1),c,p,s,parent);}
 cylinder(c:string,p:number[],r:number,h:number,rt=r,parent:T.Object3D=this.root,sides=32){return this.mesh(new T.CylinderGeometry(rt,r,h,sides),c,p,undefined,parent);}
 sphere(c:string,p:number[],s:number[],parent:T.Object3D=this.root,detail=1){return this.mesh(new T.IcosahedronGeometry(1,detail),c,p,s,parent);}
 ring(c:string,p:number[],r:number,t=.045,parent:T.Object3D=this.root){const m=this.mesh(new T.TorusGeometry(r,t,5,96),this.mat(c,.65,.12),p,undefined,parent);m.rotation.x=Math.PI/2;return m;}
 branch(c:string,from:T.Vector3,to:T.Vector3,r:number,parent:T.Object3D){const d=to.clone().sub(from);const m=this.cylinder(c,from.clone().add(to).multiplyScalar(.5).toArray(),r,d.length(),r*.55,parent,7);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
 water(r:number,y:number,color='#145757',parent:T.Object3D=this.root){
  const mat=new T.ShaderMaterial({uniforms:{time:{value:0},base:{value:new T.Color(color)}},side:T.DoubleSide,transparent:true,vertexShader:`uniform float time;varying vec3 v;void main(){v=position;vec3 p=position;p.z+=.06*sin(p.x*.8+time*.5)+.04*cos(p.y*.9-time*.4);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`uniform float time;uniform vec3 base;varying vec3 v;void main(){float f=sin(v.x*1.6+sin(v.y*.8)+time*.3)*sin(v.y*1.5-time*.2);float g=pow(max(0.,sin(v.x*.28+v.y*.2+time*.1)),20.);vec3 c=base+vec3(.06,.14,.12)*(f*.5+.5)+vec3(.3,.26,.16)*g*.2;gl_FragColor=vec4(c,.94);}`});
  mat.fragmentShader=`uniform float time;uniform vec3 base;varying vec3 v;void main(){float w=sin(v.x*.42+v.y*.65+sin(v.x*.16-v.y*.29+time*.14)*2.+time*.3);float f=pow(max(0.,w),9.);float g=pow(max(0.,sin(v.x*.63+v.y*.8+sin(v.y*.2)*3.-time*.18)),18.);vec3 c=base+vec3(.03,.09,.07)*(w*.5+.5)+vec3(.08,.15,.13)*f+vec3(.1,.12,.09)*g;gl_FragColor=vec4(c,.96);}`;
  this.waters.push(mat);const m=this.mesh(new T.CircleGeometry(r,96),mat,[0,y,0],undefined,parent);m.rotation.x=-Math.PI/2;return m;
 }
 island(r=18,y=0,c='#2e6156',parent:T.Object3D=this.root){
  if(this.continuous)return;
  this.cylinder(c,[0,y-.6,0],r,1.1,r*.99,parent,64);
  const rock=this.mesh(new T.ConeGeometry(r*.99,r*.65,16,3),this.mat('#213d3b'),[0,y-r*.33-.8,0],undefined,parent);rock.rotation.z=Math.PI;
  this.ring('#8c9770',[0,y+.03,0],r*.97,.04,parent);
 }
 mountain(x:number,z:number,h:number,r:number,c:string,parent:T.Object3D=this.root){
  const g=mountainGeometry(r,h,Math.floor(this.random()*10000),32);const m=this.mesh(g,this.mat(c,.08),[x,0,z],undefined,parent);m.rotation.y=this.random()*2;return m;
 }
 tree(x:number,z:number,size=1,jewel=false,parent:T.Object3D=this.root){
  const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(size);parent.add(g);
  this.cylinder(jewel?'#a4905d':'#715139',[0,1.9,0],.25,3.8,.16,g,9);
  const palette=jewel?['#4eb6ad','#a6b7d7','#cfb47a','#4a9d9c']:['#3c7661','#5c8560','#2d6755','#78916b'];
  if(jewel){for(let k=0;k<12;k++){const a=k*2.4,y=2.7+(k%3)*.55;const end=new T.Vector3(Math.cos(a)*1.25,y+.6,Math.sin(a)*1.25);this.branch('#b4a978',new T.Vector3(0,y-.4,0),end,.11,g);this.sphere(palette[k%4],end.toArray(),[.55,1.1,.55],g,1);}}
  else{
   const leafKey='leaf-foliage';if(!this.materials.has(leafKey))this.materials.set(leafKey,new T.MeshStandardMaterial({map:foliageTexture(),color:'#b3bd7f',alphaTest:.43,side:T.DoubleSide,roughness:.96}));
   const leaves=this.materials.get(leafKey)!;
   for(let k=0;k<18;k++){const a=k*2.399,y=2.9+(k%4)*.45,r=1.2+this.random()*1.3,end=new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);this.branch('#6b5139',new T.Vector3(0,1.4+k%3*.5,0),end,.095,g);for(let j=0;j<2;j++){const leaf=this.mesh(new T.PlaneGeometry(3,2.5),leaves,end.toArray(),undefined,g);leaf.rotation.set(j*.5,a+j*Math.PI/2,0);}if(k%3===0)this.branch('#716044',end,new T.Vector3(end.x,.1,end.z),.025,g);}
   for(let k=0;k<8;k++){const a=k*TAU/8;this.branch('#65503b',new T.Vector3(0,.8,0),new T.Vector3(Math.cos(a)*.8,.03,Math.sin(a)*.8),.12,g);}
  }
  return g;
 }
 lotus(x:number,z:number,scale=1,c='#e5a6a6',parent:T.Object3D=this.root){
  const g=new T.Group();g.position.set(x,.15,z);g.scale.setScalar(scale);parent.add(g);
  this.cylinder('#ab9d57',[0,.12,0],.3,.2,.26,g,16);
  for(let j=0;j<2;j++)for(let i=0;i<10;i++){const a=i*TAU/10+j*.3;const m=this.sphere(c,[Math.cos(a)*(.5-j*.12),.2+j*.24,Math.sin(a)*(.5-j*.12)],[.24,.16,.65],g,1);m.rotation.y=-a+Math.PI/2;m.rotation.z=.12;}
 }
 roof(w:number,d:number,y:number,c:string,parent:T.Object3D){
  const pts:number[]=[],idx:number[]=[];const n=12;
  for(let k=0;k<=n;k++)for(let j=0;j<2;j++){const u=k/n*2-1;pts.push(j===0?-w/2:w/2,y+(.82-Math.abs(u)*.85+Math.pow(Math.abs(u),5)*.25)*w*.23,u*d/2);}
  for(let k=0;k<n;k++){let a=k*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();const m=this.mat(c,.5);m.side=T.DoubleSide;this.mesh(g,m,[0,0,0],undefined,parent);
  for(const x of [-w/2,w/2]){this.box('#d7ba7a',[x,y+w*.1,0],[.06,.08,d],parent);}
  this.box('#d2b06c',[0,y+w*.19,0],[w*1.05,.1,.13],parent);
 }
 palace(x:number,z:number,s=1,levels=2,c='#b3a371',parent:T.Object3D=this.root){
  const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(s);parent.add(g);
  for(let i=0;i<3;i++)this.box('#a99f7b',[0,i*.18,0],[8-i*.5,.2,5-i*.25],g);
  for(let j=0;j<levels;j++){let w=7-j*.8,d=4-j*.35,y=.6+j*2.7;
   this.box('#586f61',[0,y+1,0],[w-.6,2,d-.5],g);this.box('#d6caa1',[0,y+.1,0],[w,.18,d],g);
   for(const z0 of [-d/2,d/2])for(let k=0;k<6;k++)this.cylinder(c,[-w/2+k*w/5,y+1.2,z0],.11,2.35,.09,g,10);
   for(let k=0;k<5;k++)this.box('#243f3a',[-w*.39+k*w*.195,y+1.1,d/2+.01],[w*.12,1.45,.05],g);
   this.roof(w+1.4,d+1.5,y+2.2,'#ac8e51',g);
  }
  for(let k=0;k<7;k++)this.box('#c5bb94',[0,-.04+k*.08,3.3-k*.16],[2.3,.12,.34],g);
  return g;
 }
 rail(r:number,y=0,parent:T.Object3D=this.root){
  this.ring('#a3a780',[0,y+.6,0],r,.065,parent);this.ring('#b7af80',[0,y+1.05,0],r,.05,parent);
  for(let i=0;i<48;i++){const a=i*TAU/48;this.cylinder('#bcb48a',[Math.cos(a)*r,y+.5,Math.sin(a)*r],.075,1.05,.07,parent,6);}
 }
 tower(x:number,z:number,scale=1,parent:T.Object3D=this.root){
  const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(scale);parent.add(g);
  for(let j=0;j<6;j++){const r=3.5-j*.38;this.cylinder('#b3ac8e',[0,j*1.65+.6,0],r,1.15,r*.96,g,8);this.cylinder('#d0b16e',[0,j*1.65+1.35,0],r*1.3,.45,r*.7,g,8);for(let k=0;k<8;k++){const a=k*TAU/8;this.box('#3d6663',[Math.cos(a)*r,j*1.65+.65,Math.sin(a)*r],[.3,.7,.2],g);}}
  this.cylinder('#d8bd7b',[0,10.4,0],.3,1.8,0,g,10);return g;
 }
 stupa(x:number,z:number,s=1,parent:T.Object3D=this.root){const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(s);parent.add(g);this.cylinder('#aca581',[0,.3,0],3,.6,3,g);this.mesh(new T.SphereGeometry(2.4,28,14,0,TAU,0,Math.PI/2),'#cfbe8b',[0,.6,0],undefined,g);this.box('#c9b67e',[0,3,0],[1,1,1],g);for(let i=0;i<6;i++)this.cylinder('#d6bd75',[0,3.5+i*.4,0],1.3-i*.16,.1,1.3-i*.16,g);return g;}
 pond(x:number,z:number,r=4,parent:T.Object3D=this.root){const g=new T.Group();g.position.set(x,.23,z);parent.add(g);this.water(r,.02,'#1c6661',g);this.ring('#aaba94',[0,.04,0],r,.18,g);for(let i=0;i<12;i++){let a=this.random()*TAU,d=Math.sqrt(this.random())*r*.82;this.lotus(Math.cos(a)*d,Math.sin(a)*d,.25+this.random()*.2,['#dca2a1','#e3cd94','#e1e7dc','#8bbfc7'][i%4],g);}}
 finish(){
  this.root.updateMatrixWorld(true);const buckets=new Map<string,{material:T.Material;geometries:T.BufferGeometry[]}>();const old:T.Mesh[]=[];
  this.root.traverse(o=>{if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||Array.isArray(o.material)||o.material instanceof T.ShaderMaterial)return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);for(const k of Object.keys(g.attributes))if(!['position','normal','color','uv'].includes(k))g.deleteAttribute(k);if(!g.getAttribute('normal'))g.computeVertexNormals();if(!g.getAttribute('uv'))g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));const key=o.material.uuid+':'+Boolean(g.getAttribute('color'));const bucket=buckets.get(key)??{material:o.material,geometries:[] as T.BufferGeometry[]};bucket.geometries.push(g);buckets.set(key,bucket);old.push(o);});
  for(const m of old){m.removeFromParent();m.geometry.dispose();}
  for(const {material,geometries:gs} of buckets.values()){const merged=mergeGeometries(gs);if(merged){const mesh=new T.Mesh(merged,material);mesh.castShadow=true;mesh.receiveShadow=true;this.root.add(mesh);}gs.forEach(g=>g.dispose());}
  return this.root;
 }
}

function sumeru(b:Atelier,parent:T.Object3D,small=false){
 b.water(27,-.3,'#164d50',parent);
 for(let i=0;i<7;i++){const r=11+i*2.05;const pts:number[]=[],idx:number[]=[];const segments=180;
  for(let j=0;j<=segments;j++)for(let k=0;k<3;k++){const a=j/segments*TAU,rr=r+(k-1)*(.65-i*.035);const h=k===1?(.9-i*.07)*(1+.4*Math.sin(a*23+i)+.2*Math.cos(a*47)):0;pts.push(Math.cos(a)*rr,h,Math.sin(a)*rr);}
  for(let j=0;j<segments;j++)for(let k=0;k<2;k++){const a=j*3+k;idx.push(a,a+3,a+1,a+1,a+3,a+4);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();b.mesh(g,b.mat(i%2?'#697d62':'#8b9069',.35),[0,0,0],undefined,parent);b.ring('#a49665',[0,.06,0],r+.75,.025,parent);
 }
 const profile=[new T.Vector2(7,0),new T.Vector2(8,2),new T.Vector2(5.4,7),new T.Vector2(4.4,13),new T.Vector2(5.7,19),new T.Vector2(8,24),new T.Vector2(7.8,25)];
 const smooth=new T.SplineCurve(profile);const g=new T.LatheGeometry(smooth.getPoints(65),96);const p=g.getAttribute('position');const colors:number[]=[];
 for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i));const f=1+.08*Math.sin(a*13+y*.5)+.045*Math.sin(a*27-y*.9)+.022*Math.sin(a*57+y*1.2);p.setX(i,p.getX(i)*f);p.setZ(i,p.getZ(i)*f);const color=new T.Color('#466f61').lerp(new T.Color('#d9ba72'),T.MathUtils.clamp(y/26+.08*Math.sin(a*6),0,1));colors.push(color.r,color.g,color.b);}
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();b.mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.74}),[0,0,0],undefined,parent);
 for(let i=0;i<22;i++){const a=i*TAU/22;b.mountain(Math.cos(a)*6,Math.sin(a)*6,4+b.random()*8,1.1,'#698571',parent);}
 for(let j=0;j<4;j++){let y=3+j*4.4;let r=7-j*.6;b.cylinder(['#668a76','#78a2a0','#9d9b80','#bcb27c'][j],[0,y,0],r,.55,r,parent,8);}
 const top=new T.Group();top.position.y=25;parent.add(top);b.cylinder('#c3b078',[0,0,0],8,.5,8,top,32);b.palace(0,0,1,3,'#e1c986',top);
 for(let i=0;i<8;i++){const a=i*TAU/8;b.palace(Math.cos(a)*6,Math.sin(a)*6,.23,2,'#d4bc80',top);}
 if(!small){for(let i=0;i<4;i++){let a=i*TAU/4;const p=new T.Group();p.position.set(Math.cos(a)*20,.1,Math.sin(a)*20);parent.add(p);b.island(3.7,0,'#437565',p);for(let j=0;j<5;j++)b.tree(Math.cos(j)*2,Math.sin(j)*2,.32,false,p);}}
}

function environment(b:Atelier,s:AtlasScene,parent:T.Object3D){
 const model=s.model;const blue=s.id==='vaidurya';const base=blue?'#407f82':model==='hell'||model==='iron'?'#343b3c':model==='ice'?'#8baab1':'#41685b';
 if(model==='foundation'){foundations(b,parent);sumeru(b,parent);return;}
 if(model==='cosmos'){for(let i=0;i<80;i++){const a=i*2.4,r=Math.sqrt(i/80)*20;b.sphere('#aac6c8',[Math.cos(a)*r,(i%5)*1.5,Math.sin(a)*r],[.3,.3,.3],parent,0);}return;}
 if(model==='formless'){
  for(let j=0;j<8;j++){const r=5+j*2.3;const m=b.ring(['#8aa4ba','#91b3bf','#717d9f'][j%3],[0,j*.8,0],r,.016,parent);m.rotation.z=j*.19;}
  return;
 }
 if(model==='sumeru'||model==='rings'){sumeru(b,parent);return;}
 if(model==='orbs'){b.sphere('#efd392',[-7,7,0],[4,4,4],parent,3);b.sphere('#a7c9cf',[8,5,0],[2.8,2.8,2.8],parent,3);b.ring('#a8a87b',[0,0,0],17,.04,parent);return;}
 if(['ocean','karma','metaphor','undersea'].includes(model)){
  b.water(38,0,model==='karma'?'#663a32':model==='undersea'?'#154e68':'#163c4c',parent);
  for(let i=0;i<9;i++){const a=i*TAU/9;b.mountain(Math.cos(a)*28,Math.sin(a)*28,3+b.random()*6,3,'#2b474b',parent);}
  if(model==='undersea'){b.palace(0,-6,1.6,3,'#b9b48c',parent);for(let i=0;i<12;i++){let a=i*TAU/12;b.tree(Math.cos(a)*15,Math.sin(a)*15,.9,true,parent);}}
  else {const boat=new T.Group();boat.position.set(0,.35,3);parent.add(boat);b.mesh(new T.SphereGeometry(1,12,6,0,TAU,Math.PI/2,Math.PI/2),'#8e7755',[0,0,0],[1,.9,3.5],boat);b.box('#c0a975',[0,.05,0],[1.8,.12,5],boat);b.cylinder('#c1a77b',[0,1.8,0],.05,3.6,.05,boat);b.sphere('#f7dca3',[0,2.4,0],[.2,.3,.2],boat);}
  if(model==='karma')for(let i=0;i<12;i++)b.mountain((b.random()-.5)*40,(b.random()-.5)*40,2+b.random()*2,.6,'#9d583b',parent);
  return;
 }
 if(model==='lotus-cosmos'){
  b.water(26,-1,'#295b65',parent);b.lotus(0,0,15,'#8c9cba',parent);
  for(let j=0;j<3;j++)for(let i=0;i<8;i++){const a=i*TAU/8+j*.3,r=8+j*5;let g=new T.Group();g.position.set(Math.cos(a)*r,4+j*5,Math.sin(a)*r);g.scale.setScalar(.4);parent.add(g);b.lotus(0,0,4,'#afbfba',g);b.tower(0,0,.45,g);b.ring('#c9b986',[0,0,0],5,.04,g);}
  return;
 }
 b.island(22,0,base,parent);
 if(['grove','bamboo','bodhi','sala','deer','sacred-tree','jewel-grove'].includes(model)){
  b.box('#a39b78',[0,.025,4],[2.7,.1,25],parent);b.pond(9,4,4.2,parent);
  if(model==='bamboo')for(let i=0;i<160;i++){const x=(b.random()-.5)*39,z=(b.random()-.5)*37;if(Math.abs(x)<4)continue;const h=3+b.random()*5;b.cylinder('#6a9065',[x,h/2,z],.075,h,.05,parent,5);for(let j=0;j<3;j++)b.sphere('#47816a',[x+.2,h-j*.6,z],[.8,.1,.6],parent,0);}
  else for(let i=0;i<48;i++){const a=b.random()*TAU,r=8+Math.sqrt(b.random())*12,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(x)<5&&z>-10)continue;b.tree(x,z,.7+b.random()*.5,model==='jewel-grove',parent);}
  if(model==='grove'||model==='bamboo'){b.palace(0,-7,1.4,1,'#bdab86',parent);for(let i=0;i<4;i++)b.palace(-12+i*8,-14,.55,1,'#9f8d68',parent);}
  else if(model==='sala'){b.tree(-3,-2,2.8,false,parent);b.tree(3,-2,2.8,false,parent);b.box('#bfb89b',[0,.4,0],[5,.8,2],parent);}
  else if(model==='deer'){for(let i=0;i<8;i++){let x=-9+b.random()*15,z=-2+b.random()*12;let g=new T.Group();g.position.set(x,.75,z);g.rotation.y=b.random()*TAU;parent.add(g);b.sphere('#b79d6d',[0,0,0],[.65,.4,.3],g);b.branch('#bba780',new T.Vector3(.45,0,0),new T.Vector3(.65,.7,0),.14,g);b.sphere('#c2ab7f',[.7,.7,0],[.3,.16,.18],g);for(const xx of [-.4,.4])for(const zz of [-.2,.2])b.cylinder('#a58e68',[xx,-.4,zz],.045,.8,.04,g,5);}}
  else{b.tree(0,-2,3.2,model==='jewel-grove',parent);b.cylinder('#bfb694',[0,.3,1],2.6,.6,2.6,parent,24);b.lotus(0,1,1.8,'#d3b696',parent);}
 }else if(['heaven','hall','guardians','luminous','pureland','crystal','fragrant'].includes(model)){
  b.cylinder(blue?'#6eafba':'#b0ad85',[0,.05,0],13,.18,13,parent,64);b.rail(20,0,parent);
  if(model==='guardians')for(let i=0;i<4;i++){const g=new T.Group();g.rotation.y=i*Math.PI/2;parent.add(g);b.palace(0,-12,1.3,2,['#b4c7c0','#bbb284','#b4a0a9','#bfb48b'][i],g);}
  else b.palace(0,-6,1.8,model==='hall'?2:3,blue?'#97d6d6':'#d6bf80',parent);
  for(let i=0;i<8;i++){let a=i*TAU/8;b.tree(Math.cos(a)*16,Math.sin(a)*16,1.2,true,parent);}
  b.pond(-9,5,4.4,parent);b.pond(9,5,4.4,parent);
  for(let i=0;i<4;i++)b.ring(model==='luminous'?'#bbbcde':'#b9b181',[0,3+i*2,0],18+i,.025,parent);
  if(model==='pureland'||model==='fragrant')for(let i=0;i<14;i++){let a=b.random()*TAU,r=6+b.random()*12;b.lotus(Math.cos(a)*r,Math.sin(a)*r,.7,model==='fragrant'?'#ccb0d7':'#ddaca8',parent);}
 }else if(['hell','iron','ice','wilderness','phantom','asura'].includes(model)){
  const ice=model==='ice';const c=ice?'#92b7c9':model==='wilderness'?'#827756':'#323c3f';
  for(let i=0;i<18;i++){const a=i*TAU/18;b.mountain(Math.cos(a)*18,Math.sin(a)*18,5+b.random()*10,3.5,c,parent);}
  if(ice){for(let i=0;i<24;i++){const x=(b.random()-.5)*30,z=(b.random()-.5)*30;b.mesh(new T.ConeGeometry(.8,3+b.random()*6,5),b.mat('#a5cbd8',.45),[x,2,z],undefined,parent);}}
  else{
   for(let i=0;i<7;i++){const a=b.random()*TAU;const line=b.box(model==='wilderness'?'#a09573':'#b5633c',[Math.cos(a)*5,.09,Math.sin(a)*5],[.16,.04,24],parent);line.rotation.y=a;}
   for(let k=0;k<4;k++){const g=new T.Group();g.rotation.y=k*TAU/4;parent.add(g);b.box('#42454a',[0,2,-12],[18,4,1],g);for(let j=-8;j<=8;j+=2)b.box('#57534e',[j,4.3,-12],[1,.8,1.15],g);b.box('#1b252c',[0,1.8,-11.4],[3,3.6,.1],g);}
   if(model==='asura'||model==='phantom')b.palace(0,-6,1.4,3,'#ad9580',parent);
   if(s.id==='crushing'){b.mountain(-4,0,17,6,'#3f484b',parent);b.mountain(4,0,17,6,'#4b5351',parent);}
   if(s.id==='black-cord')for(let i=0;i<10;i++)b.box('#101f25',[-10+i*2,.13,0],[.12,.04,22],parent);
  }
 }else if(model==='lake'){
  b.water(11,.08,'#40848c',parent);b.ring('#b1baa4',[0,.15,0],11,.2,parent);
  for(let i=0;i<12;i++){const a=i*TAU/12;const h=7+b.random()*9;const x=Math.cos(a)*17,z=Math.sin(a)*17;b.mountain(x,z,h,4,'#7b9691',parent);const cap=b.mesh(new T.ConeGeometry(1.4,h*.3,7),'#ccd8d2',[x,h*.85,z],undefined,parent);cap.rotation.y=i;}
  for(let i=0;i<4;i++){const a=i*TAU/4;const m=b.box('#4b9caa',[Math.cos(a)*15,.12,Math.sin(a)*15],[1.4,.1,14],parent);m.rotation.y=Math.PI/2-a;}
 }else if(['peak','coastal','cave','continent'].includes(model)){
  for(let i=0;i<13;i++){let a=i*TAU/13;b.mountain(Math.cos(a)*16,Math.sin(a)*16,4+b.random()*12,5,'#4e7568',parent);}
  b.cylinder('#b0b399',[0,.2,0],5,.5,5,parent,24);b.box('#aeb29a',[0,.2,8],[2.3,.25,12],parent);
  b.tree(-5,-2,1.7,false,parent);b.stupa(2,-3,.55,parent);
  if(model==='coastal')b.water(35,-2,'#245d63',parent);
  if(model==='cave'){b.mountain(0,-7,16,9,'#57665e',parent);b.sphere('#122e30',[0,3,-2],[3.2,4.2,.8],parent,2);}
 }else if(model==='city'){
  b.box('#b7ab83',[0,.05,0],[5,.1,38],parent);b.box('#b7ab83',[0,.05,0],[38,.1,3],parent);
  for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){if(x===0||z===0)continue;b.palace(x*7,z*7,.65,1+(Math.abs(x+z)%2),'#bbaa80',parent);}b.stupa(0,-11,1.4,parent);
 }else if(model==='chamber'){
  b.box('#bcae8a',[0,.3,0],[16,.6,14],parent);b.box('#8e9b83',[-8,3,0],[.5,6,14],parent);b.box('#8e9b83',[8,3,0],[.5,6,14],parent);b.box('#8e9b83',[0,3,-7],[16,6,.5],parent);for(let i=-2;i<=2;i++)b.cylinder('#bda36f',[i*3,3,-6],.14,6,.12,parent);b.lotus(0,-3,3,'#c3b58d',parent);b.pond(0,13,3,parent);
 }else if(model==='tower'||model==='stupa'){
  if(model==='tower')b.tower(0,0,2,parent);else b.stupa(0,0,3,parent);b.rail(18,0,parent);for(let i=0;i<12;i++){let a=i*TAU/12;b.lotus(Math.cos(a)*15,Math.sin(a)*15,.8,'#c6bca7',parent);}
 }else if(model==='lotus'){b.water(20,.1,'#397877',parent);for(let i=0;i<70;i++){const a=b.random()*TAU,r=Math.sqrt(b.random())*19;b.lotus(Math.cos(a)*r,Math.sin(a)*r,.6+b.random()*.6,['#db9ba4','#d8c889','#bedfe4','#e9e6d2'][i%4],parent);}b.rail(21,0,parent);}
}

function foundations(b:Atelier,parent:T.Object3D){
 // 依《俱舍论》：虚空所依的风轮、水轮、上部凝成的金轮；地表位于金轮上。
 b.cylinder('#a99964',[0,-2.9,0],27,4.7,27,parent,128);
 b.cylinder('#296b78',[0,-8.2,0],27,6.1,27,parent,128);
 b.cylinder('#4b666c',[0,-17,0],27.3,11.5,27.3,parent,128);
 for(let i=0;i<12;i++){const ring=b.ring(i%2?'#658d94':'#73959a',[0,-11.4-i*.9,0],27.3+.15*Math.sin(i),.055,parent);ring.rotation.z=.012*Math.sin(i*2);}
 for(let i=0;i<9;i++)b.ring('#65a6b5',[0,-5.4-i*.64,0],27.04,.026,parent);
 b.ring('#e5c982',[0,-.3,0],27.1,.1,parent);b.ring('#cfb774',[0,-4.9,0],27.1,.1,parent);
}

function compactBackdrop(b:Atelier,s:AtlasScene){
 const human=['人间道场','华严游历'].includes(s.group),hell=s.group==='幽冥诸趣',formless=s.group==='无色界';
 const ocean=['ocean','metaphor','karma','coastal','undersea'].includes(s.model);
 const cosmic=['sumeru','rings','foundation','orbs'].includes(s.model);
 let top=human?'#4e7c87':hell?'#080f21':formless?'#081022':'#0c3040',bottom=human?'#bfd0bb':hell?(s.model==='ice'?'#7c9bb0':'#433c46'):formless?'#1f2843':'#7b9f99';
 if(s.id==='sukhavati'||s.model==='fragrant'){top='#344c69';bottom='#c2b48c';}
 if(s.id==='vaidurya'){top='#1e4772';bottom='#8acbc7';}
 if(s.model==='undersea'){top='#164956';bottom='#0d2344';}
 if(cosmic){top='#091626';bottom='#183541';}
 const shader=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color(top)},bottom:{value:new T.Color(bottom)},clouds:{value:formless?0:human?.27:.12}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;uniform vec3 top;uniform vec3 bottom;uniform float clouds;float n(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(n(i),n(i+vec2(1,0)),f.x),mix(n(i+vec2(0,1)),n(i+vec2(1,1)),f.x),f.y);}void main(){vec3 d=normalize(v);float h=smoothstep(-.12,.7,d.y);vec3 c=mix(bottom,top,h);vec2 p=d.xz/(max(.12,d.y+.3))*2.5;float f=noise(p)*.6+noise(p*2.7)*.25+noise(p*6.)*.15;float cloud=smoothstep(.48,.82,f)*smoothstep(-.05,.18,d.y);c+=cloud*clouds;float glow=pow(max(0.,dot(d,normalize(vec3(-.7,.32,-.6)))),18.);c+=glow*vec3(.15,.12,.06);gl_FragColor=vec4(c,1.);}`});
 const dome=b.mesh(new T.SphereGeometry(290,40,24),shader);dome.renderOrder=-10;
 if(formless||cosmic)return;
 if(human||hell||s.group==='须弥山海'){
  const mountainous=['peak','coastal','cave','lake'].includes(s.model)||hell;
  if(mountainous)for(let i=0;i<28;i++){const a=i*TAU/28;const r=80+b.random()*25;const h=6+b.random()*16;b.mountain(Math.cos(a)*r,Math.sin(a)*r,h,15+b.random()*7,hell?'#283c4b':ocean?'#527c7d':'#5b8075');}
  if(!ocean)b.cylinder(hell?'#273d42':'#41685b',[0,-.54,0],110,1,110,b.root,96);
  else b.water(120,-3,s.model==='karma'?'#573d3a':'#2f6b76');
  if(human&&!ocean)for(let i=0;i<130;i++){let a=b.random()*TAU,r=29+b.random()*52;b.tree(Math.cos(a)*r,Math.sin(a)*r,.7+b.random()*.8,false);}
 }else if(['欲界诸天','十方佛国'].includes(s.group)){
  for(let i=0;i<9;i++){const a=i*TAU/9;const g=new T.Group();g.position.set(Math.cos(a)*60,3+(i%3)*5,Math.sin(a)*60);g.scale.setScalar(.55+(i%2)*.2);b.root.add(g);b.island(11,0,'#829b8d',g);b.palace(0,0,1,2,'#c7ba84',g);for(let j=0;j<5;j++)b.tree(Math.cos(j)*8,Math.sin(j)*8,.65,true,g);}
 }else if(s.group==='色界诸天'){
  for(let i=0;i<8;i++){const ring=b.ring('#9fb8c8',[0,10+i*4,0],45+i*5,.035);ring.rotation.z=i*.08;}
 }
}

function backdrop(b:Atelier,s:AtlasScene){
 if(s.model==='formless'){compactBackdrop(b,s);return undefined;}
 const natural=['人间道场','华严游历'].includes(s.group)||['lake','coastal','cave','wilderness'].includes(s.model),ocean=['ocean','karma','metaphor','undersea','coastal'].includes(s.model),dark=s.group==='幽冥诸趣';
 const mood=dark?'storm':natural?'day':s.model==='orbs'?'cosmic':'gold';
 b.waters.push(createSky(b.root,mood));cloudBanks(b.root,24,620,natural?125:35,dark?'#728190':'#d1d6c6',s.seed);
 if(natural||dark){
  const height=(x:number,z:number)=>{const d=Math.hypot(x,z);return T.MathUtils.smoothstep(d,28,95)*(fbm(x*.009+s.seed*.001,z*.009)*25-3);};
  if(!ocean){const mat=mineralMaterial('#ffffff',.02,.8);mat.vertexColors=true;b.mesh(heightField(1600,1600,120,height,dark?['#354149','#536168','#77756a']:['#38533f','#72805b','#8b8d78']),mat);}
  else waterSurface(b.root,1700,-3,s.model==='karma'?'#523f42':'#386e7e');
  if(natural&&!ocean){const trees=[];for(let i=0;i<1400;i++){const a=b.random()*TAU,r=35+Math.sqrt(b.random())*650,x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(x)<9&&z>-20&&z<95)continue;trees.push({x,y:height(x,z),z,size:1+b.random()*2});}forest(b.root,trees,s.seed);}
  if(['peak','coastal','cave','lake'].includes(s.model)||dark)for(let i=0;i<14;i++){const a=i*TAU/14,r=660+b.random()*110;b.mountain(Math.cos(a)*r,Math.sin(a)*r,80+b.random()*160,160+b.random()*70,dark?'#3d515f':'#647d7d');}
  return ocean?undefined:height;
 }
 if(['欲界诸天','十方佛国','色界诸天'].includes(s.group)){
  const grounded=s.group==='十方佛国'&&s.model!=='lotus-cosmos';
  if(grounded){const mat=mineralMaterial(s.id==='vaidurya'?'#78a2a8':'#aaa77c',.24,.25);b.mesh(new T.PlaneGeometry(2200,2200).rotateX(-Math.PI/2),mat,[0,-.1,0]);for(let k=0;k<6;k++){const a=k*TAU/6,r=130+(k%2)*70,g=new T.Group();g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);g.scale.setScalar(4);b.root.add(g);b.pond(0,0,9,g);}}
  for(let i=0;i<12;i++){
   const a=i*TAU/12,r=170+(i%3)*65,g=new T.Group();g.position.set(Math.cos(a)*r,grounded?0:4+(i%3)*20,Math.sin(a)*r);g.scale.setScalar(2+i%3*.45);b.root.add(g);if(!grounded)b.island(24,0,'#8a9c91',g);b.palace(0,0,2,3,'#c6b482',g);for(let j=0;j<8;j++){const aa=j*TAU/8;b.tree(Math.cos(aa)*16,Math.sin(aa)*16,1.4,true,g);}if(!grounded)cloudBanks(g,4,40,-2,'#cad3c5',s.seed+i);
  }
 }
 return undefined;
}

export function buildDestination(s:AtlasScene):BuiltScene{
 if(s.model==='cosmos')return buildCosmos(s.id==='small-chiliocosm'?1:s.id==='medium-chiliocosm'?2:3);
 const b=new Atelier(s.seed);
 if(['sumeru','rings','foundation'].includes(s.model)||s.id==='world-system')return buildGrandWorld(b,false,s.model==='foundation');
 const detailed=buildDetailedWorld(s,b);if(detailed)return detailed;
 const landscape=buildLandscape(s,b);if(landscape)return landscape;
 b.continuous=['人间道场','华严游历'].includes(s.group)||(s.group==='十方佛国'&&s.model!=='lotus-cosmos');
 const celestial=['欲界诸天','色界诸天','十方佛国'].includes(s.group)&&s.model!=='lotus-cosmos';
 const grove=['grove','bamboo','bodhi','sala','deer','sacred-tree'].includes(s.model);
 const destination=new T.Group();destination.scale.setScalar(celestial?3:grove?1.7:1);b.root.add(destination);
 if(s.model==='foundation'){foundations(b,b.root);b.water(27,0);sumeru(b,b.root);}else environment(b,s,destination);
 if(s.id==='world-system')foundations(b,b.root);
 const groundHeight=backdrop(b,s),formless=s.model==='formless';
 return {root:b.finish(),anchors:[],target:new T.Vector3(0,celestial?16:grove?2.7:5,grove?-16:-8),eye:celestial?new T.Vector3(105,38,155):grove?new T.Vector3(0,3.2,42):new T.Vector3(34,17,60),extent:formless?100:800,sky:s.group==='幽冥诸趣'?'#283744':formless?'#101b30':'#859b9b',water:b.waters,stars:false,fogDensity:formless?.002:.0009,exposure:1.12,groundHeight,travelSpeed:celestial?18:12};
}

export function buildAtlas():BuiltScene{
 return buildGrandWorld(new Atelier(71));
}

export function buildCosmos(level:number):BuiltScene{
 const b=new Atelier(371+level),root=b.root;const count=1000;const geo=level===1?new T.CylinderGeometry(.35,.65,1.3,7):new T.IcosahedronGeometry(.6,0);const mat=new T.MeshStandardMaterial({color:level===1?'#bdc3a3':level===2?'#86b9bf':'#a99bc2',emissive:level===1?'#648a75':'#466b8d',emissiveIntensity:.7,roughness:.4,metalness:.3});const units=new T.InstancedMesh(geo,mat,count),dummy=new T.Object3D();const rings=new T.InstancedMesh(new T.TorusGeometry(1,.025,4,16),b.mat('#aeac80',.4,.15),count);const positions:number[][]=[];
 for(let i=0;i<count;i++){const a=i*2.399963,r=Math.cbrt((i+.5)/count)*47,y=(b.random()-.5)*27;const x=Math.cos(a)*r,z=Math.sin(a)*r;dummy.position.set(x,y,z);dummy.scale.setScalar(.5+b.random()*.5);dummy.rotation.set(0,a,0);dummy.updateMatrix();units.setMatrixAt(i,dummy.matrix);positions.push([x,y,z]);dummy.rotation.set(Math.PI/2,0,a);dummy.scale.multiplyScalar(level===1?1.25:1.7);dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix);}
 root.add(units,rings);for(let i=0;i<5;i++)b.ring(['#628b85','#5d7a9c','#8b7fa3'][level-1],[0,-18-i*.15,0],48+i*1.5,.025);
 const representative=level===1?'world-system':level===2?'small-chiliocosm':'medium-chiliocosm';const anchors:Anchor[]=[{id:representative,at:new T.Vector3(0,9,0)}];
 // 只合并普通静态网格，千个组成单位保留实例化矩阵。
 return{root,anchors,target:new T.Vector3(0,0,0),eye:new T.Vector3(55,46,86),extent:150,sky:'#0b1b2b',water:[],stars:true,level};
}

export function buildRegion(scenes:AtlasScene[],page=0):BuiltScene{
 const b=new Atelier(33);const anchors:Anchor[]=[];const shown=scenes.slice(page*9,page*9+9);
 for(let i=0;i<shown.length;i++){const s=shown[i],g=new T.Group();const x=(i%3-1)*28,z=(Math.floor(i/3)-1)*26;g.position.set(x,0,z);g.scale.setScalar(.35);b.root.add(g);environment(b,s,g);anchors.push({id:s.id,at:new T.Vector3(x,7,z)});b.ring(groupColors[s.group],[x,-4,z],9,.026);}
 return{root:b.finish(),anchors,target:new T.Vector3(0,0,0),eye:new T.Vector3(48,61,88),extent:130,sky:'#0e2930',water:b.waters};
}

export function disposeModel(root:T.Object3D){const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>();root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.LineSegments){gs.add(o.geometry);(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>ms.add(m));}else if(o instanceof T.Sprite)ms.add(o.material);});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});for(const texture of root.userData.ownedTextures??[])texture.dispose();for(const object of root.userData.disposables??[])object.dispose();root.removeFromParent();}
