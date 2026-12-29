import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Craft} from './geometry.ts';
import {lotus} from './figures.ts';
import {Radiance} from './radiance.ts';

export interface FigureAssets {head:T.BufferGeometry;face:T.Texture;silk:T.Texture;}
export async function loadFigureAssets():Promise<FigureAssets>{
  const base=import.meta.env.BASE_URL+'models/human/',loader=new T.TextureLoader();
  const [model,face,silk]=await Promise.all([new GLTFLoader().loadAsync(base+'head.glb'),loader.loadAsync(base+'face-anime.png'),loader.loadAsync(base+'silk.png')]);
  let source:T.BufferGeometry|undefined;model.scene.traverse(o=>{if(o instanceof T.Mesh)source=o.geometry;});
  const raw=source!.index?source!.toNonIndexed():source!.clone(),p=raw.getAttribute('position'),uv=raw.getAttribute('uv'),normal=raw.getAttribute('normal'),positions:number[]=[],uvs:number[]=[],ns:number[]=[];
  for(let i=0;i<p.count;i+=3){if(Math.min(p.getY(i),p.getY(i+1),p.getY(i+2))<-.95)continue;for(let j=0;j<3;j++){
    const x=p.getX(i+j),y=p.getY(i+j),z=p.getZ(i+j),jaw=y<.6?.89:1;
    const yy=y<.5?.5+(y-.5)*.78:y;const smile=z>1.8?Math.exp(-Math.pow((y-.45)/.28,2))*Math.exp(-Math.pow((Math.abs(x)-.54)/.3,2))*.11:0;positions.push((x+.05)*.164*jaw,(yy+.95+smile)*.168,(z-.1)*.145);uvs.push(uv.getX(i+j),uv.getY(i+j));ns.push(normal.getX(i+j)/(.156*jaw),normal.getY(i+j)/.168,normal.getZ(i+j)/.145);
  }}
  const head=new T.BufferGeometry();head.setAttribute('position',new T.Float32BufferAttribute(positions,3));head.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));head.setAttribute('normal',new T.Float32BufferAttribute(ns,3));head.normalizeNormals();raw.dispose();
  face.colorSpace=T.SRGBColorSpace;face.flipY=true;face.anisotropy=8;
  silk.colorSpace=T.SRGBColorSpace;silk.wrapS=silk.wrapT=T.RepeatWrapping;silk.repeat.set(2,3);silk.anisotropy=8;
  return {head,face,silk};
}

const fabricTime={value:0};
export function setFigureTime(t:number){fabricTime.value=t;}
function luminousMaterial(color:string,sacred:boolean,opacity=.84,cloth=false){
  const m=new T.MeshPhysicalMaterial({color,metalness:0,roughness:cloth?.84:.67,transparent:false,opacity:1,transmission:sacred?.24:.34,thickness:.045,ior:1.02,depthWrite:true,emissive:sacred?'#ffc56f':'#e5bc89',emissiveIntensity:sacred?.22:.012,side:T.FrontSide,sheen:cloth?.8:0,sheenColor:new T.Color('#ffe2b8'),sheenRoughness:.75});
  m.customProgramCacheKey=()=>cloth?'cloth-light-v3':'skin-light-v3';
  m.onBeforeCompile=s=>{if(cloth){s.uniforms.fabricTime=fabricTime;s.vertexShader='uniform float fabricTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=sin(position.y*3.1+fabricTime*.6)*.009*max(0.,1.-position.y/3.6);');}s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float facing=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.);
    float rim=pow(1.-facing,3.);
    vec3 rainbow=.5+.5*cos(6.28318*(vec3(.04,.36,.69)+facing*.58));
    outgoingLight+=rim*(vec3(.24,.15,.04)+rainbow*.19);
    diffuseColor.a*=.9+.1*rim;
    #include <opaque_fragment>
  `);};return m;
}
function clothGeometry(){
  const rows=64,cols=96,positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  const profile=[[0,.77,.40],[.25,.62,.34],[.52,.46,.29],[.70,.35,.23],[.88,.43,.24],[1,.45,.24]];
  for(let j=0;j<=rows;j++){const v=j/rows;let k=0;while(k<profile.length-2&&v>profile[k+1][0])k++;const a=profile[k],b=profile[k+1],f=(v-a[0])/(b[0]-a[0]);const rx=T.MathUtils.lerp(a[1],b[1],f),rz=T.MathUtils.lerp(a[2],b[2],f);
    for(let i=0;i<=cols;i++){const u=i/cols,angle=u*Math.PI*2,front=Math.max(0,Math.cos(angle));const top=3.65-.46*Math.pow(front,4);const fold=(Math.sin(angle*19+v*4)*.023+Math.sin(angle*37-v*5)*.007)*(1.25-v*.55);const drape=Math.sin(v*38+angle*3)*.015*Math.pow(front,3);
      positions.push(Math.sin(angle)*(rx+fold),.58+v*(top-.58),Math.cos(angle)*(rz+fold)+drape);uvs.push(u,v);
    }}
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+cols+1;indices.push(a,a+1,b,b,a+1,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function drapedRobe(c:Craft,parent:T.Group,material:T.MeshPhysicalMaterial){
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[],rows=72,cols=48;
  // 斜搭在身前的袈裟，边缘回卷到身体两侧，保留宽窄不同的柔软褶皱。
  for(let j=0;j<=rows;j++){const v=j/rows;for(let i=0;i<=cols;i++){
    const u=i/cols,a=(u-.5)*Math.PI*1.17,width=.76*(1-v)+.39*v;
    const top=2.85+.52*u,bottom=.61+.10*Math.sin(u*Math.PI),y=T.MathUtils.lerp(bottom,top,v);
    const fold=Math.sin(v*42-u*6)*(.018+.024*Math.sin(u*Math.PI))*Math.sin(v*Math.PI);
    positions.push(Math.sin(a)*width,y,Math.cos(a)*(.43*(1-v)+.30*v)+fold+.02);uvs.push(u,v);
  }}
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+cols+1;indices.push(a,a+1,b,b,a+1,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
  const mat=material.clone();mat.side=T.DoubleSide;mat.color.set('#ffdb75');mat.transmission=.16;c.mesh(parent,g,mat);
}
function sleeve(c:Craft,parent:T.Group,mat:T.Material,points:number[][]){
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3().fromArray(v))),g=new T.TubeGeometry(curve,32,1,24,false),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){const t=Math.floor(i/25)/32,center=curve.getPointAt(t),d=new T.Vector3().fromBufferAttribute(p,i).sub(center);const radius=.155+.065*Math.sin(t*Math.PI)+.013*Math.sin(i%25/24*Math.PI*12);d.multiplyScalar(radius);p.setXYZ(i,center.x+d.x,center.y+d.y,center.z+d.z);}
  g.computeVertexNormals();return c.mesh(parent,g,mat);
}
function ribbon(c:Craft,parent:T.Group,mat:T.Material,points:number[][],width=.08){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3().fromArray(p))),positions:number[]=[],uvs:number[]=[],indices:number[]=[];
  for(let i=0;i<=48;i++){const t=i/48,p=curve.getPoint(t),tangent=curve.getTangent(t),side=new T.Vector3(-tangent.y,tangent.x,0).normalize();for(const s of [-1,1]){const q=p.clone().addScaledVector(side,s*width/2);q.z+=Math.sin(t*16)*.016;positions.push(q.x,q.y,q.z);uvs.push((s+1)/2,t*3);}if(i<48){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return c.mesh(parent,g,mat);
}
function hand(c:Craft,parent:T.Group,skin:T.Material,at:number[],holding=false){
  const root=new T.Group();root.position.fromArray(at);parent.add(root);c.sphere(root,skin,[0,0,0],[.085,.13,.042],24);
  for(let i=0;i<4;i++){const x=(i-1.5)*.038,length=.13+(i===1||i===2?.04:0);c.tube(root,skin,[[x,-.07,.01],[x,-.07-length*.6,holding?.055:.025],[x*.8,-.07-length,holding?.08:.07]],.018);}
  c.tube(root,skin,[[.07,.04,0],[.115,-.015,.04],[.08,-.07,.075]],.026);if(holding)root.rotation.z=Math.PI*.78;return root;
}
function flower(c:Craft,parent:T.Group,at:number[],size=.30){
  const p=new T.Group();p.position.fromArray(at);parent.add(p);const pink=new T.MeshStandardMaterial({color:'#f7b3cc',roughness:.8,side:T.DoubleSide,emissive:'#ffb8ce',emissiveIntensity:.16}),rose=pink.clone();rose.color.set('#eb79aa');
  c.tube(p,c.mat('#378c68',0,.8),[[0,-.43,0],[.035,-.18,.02],[0,0,0]],.018);
  for(let layer=0;layer<2;layer++)for(let i=0;i<9;i++)c.petal(p,layer?pink:rose,i/9*Math.PI*2+layer*.3,.015,layer*.06,size*(layer?.72:1));
  c.sphere(p,c.mat('#ffdc79',0,.8),[0,.085,0],[size*.25,.06,size*.25],16);return p;
}
function crown(c:Craft,parent:T.Group){
  const gold=luminousMaterial('#eec36b',true,.91);gold.metalness=.65;gold.roughness=.32;const band=c.ring(parent,gold,[0,.64,0],.27,.018);band.rotation.x=Math.PI/2;
  for(let i=0;i<7;i++){const a=-Math.PI/2+(i-3)*.34;const gem=c.sphere(parent,gold,[Math.cos(a)*.26,.72+(i===3?.14:0),-Math.sin(a)*.26],[.045,.14,.018],16);gem.rotation.z=(i-3)*-.12;}
}
function makeHead(c:Craft,parent:T.Group,assets:FigureAssets,skin:T.MeshPhysicalMaterial,kind:string){
  const root=new T.Group();root.position.set(0,3.6,0);root.rotation.set(.07,0,.10);parent.add(root);
  const face=skin.clone();face.map=assets.face;face.color.setRGB(.9,.78,1.6);face.transmission=.20;face.emissiveIntensity=.065;face.roughness=.78;c.mesh(root,assets.head.clone(),face);
  const hair=new T.MeshStandardMaterial({color:'#10162a',roughness:.85,transparent:true,opacity:.96,depthWrite:true});
  const cap=new T.SphereGeometry(1,48,32,0,Math.PI*2,0,Math.PI*.49),hp=cap.getAttribute('position');
  for(let i=0;i<hp.count;i++){const x=hp.getX(i),y=hp.getY(i),z=hp.getZ(i);const front=Math.max(0,z),edge=Math.pow(1-y,4);hp.setY(i,y+front*edge*(.14+Math.sin(x*3.4)*.16));}cap.computeVertexNormals();
  c.mesh(root,cap,hair,[0,.53,-.015],[.30,.33,.35]);
  c.sphere(root,hair,[-.055,.86,-.055],[.14,.14,.13],32);
  const strand=hair.clone();strand.color.set('#22273e');
  for(let i=0;i<15;i++){const x=(i-7)*.033;c.tube(root,strand,[[x,.57+Math.sin(i*.22)*.04,.309],[x+.035,.70,.27],[x*.54-.04,.83,.10],[-.055,.88,-.015]],.0035);}
  for(let i=0;i<4;i++){const line=c.ring(root,strand,[-.055,.82+i*.028,-.055],.115-Math.abs(i-1)*.012,.004);line.rotation.x=Math.PI/2;}
  if(kind==='bodhisattva'||kind==='guardian')crown(c,root);
  if(kind.startsWith('woman')){c.sphere(root,hair,[0,.68,-.22],[.25,.25,.15]);const gold=luminousMaterial('#e3be6d',false,.93);c.tube(root,gold,[[-.24,.7,0],[0,.78,.24],[.24,.7,0]],.013);}
  return root;
}
export function createFigure(c:Craft,kind:string,assets:FigureAssets,withAura=true){
  const group=new T.Group(),body=new T.Group();group.add(body);const sacred=['buddha','statue','bodhisattva'].includes(kind),bodhi=kind==='bodhisattva',woman=kind.startsWith('woman'),guardian=kind==='guardian';
  const skin=luminousMaterial('#f6c2aa',sacred,.91),cloth=luminousMaterial(woman?'#f2e1d8':guardian?'#658f8f':bodhi?'#fff1b9':'#ffc330',sacred,.87,true),trim=luminousMaterial(woman?'#bc789d':guardian?'#e0b96e':'#2e9b6b',sacred,.89,true);
  cloth.map=sacred?assets.silk:null;if(sacred)cloth.color.set(bodhi?'#fff1bd':'#ffe0a0');
  trim.side=T.DoubleSide;
  c.sphere(body,skin,[0,3.36,0],[.40,.34,.23]);c.cylinder(body,skin,[0,3.62,0],.135,.17,.28,32);
  c.mesh(body,clothGeometry(),cloth);if(sacred)drapedRobe(c,body,cloth);const head=makeHead(c,body,assets,skin,kind);
  const collar=Array.from({length:65},(_,i)=>{const a=i/64*Math.PI*2;return[Math.sin(a)*.45,3.65-.46*Math.pow(Math.max(0,Math.cos(a)),4),Math.cos(a)*.25];});c.tube(body,trim,collar,.032);
  const right=[[.43,3.48,0],[.65,3.1,.06],[.62,2.93,.30],[.47,3.22,.48]];
  const left=[[-.43,3.48,0],[-.70,2.97,.02],[-.83,2.55,.18],[-.86,2.25,.25]];
  const arm=new T.Group();body.add(arm);sleeve(c,arm,cloth,right);sleeve(c,body,cloth,left);
  hand(c,arm,skin,[.47,3.27,.50],true);hand(c,body,skin,[-.87,2.12,.29]);
  if(sacred)flower(c,arm,[.53,3.61,.51]);
  ribbon(c,body,trim,[[-.48,3.45,.13],[-.34,3.09,.28],[.10,2.92,.33],[.50,3.06,.32]],.08);
  ribbon(c,body,trim,[[-.85,2.43,.28],[-.73,1.78,.35],[-.58,1.1,.36],[-.49,.59,.44]],.085);
  ribbon(c,body,trim,[[.51,3.16,.45],[.62,2.60,.33],[.54,1.69,.36],[.56,.66,.4]],.08);
  const seam=luminousMaterial('#ffe193',sacred,.9,true);for(let i=0;i<5;i++)ribbon(c,body,seam,[[-.39,2.85-i*.28,.30],[0,2.61-i*.29,.35],[.42,2.50-i*.31,.30]],.012);
  c.sphere(body,skin,[-.2,.58,.23],[.12,.08,.24]);c.sphere(body,skin,[.2,.58,.23],[.12,.08,.24]);
  if(sacred)lotus(c,group,bodhi?1.05:1.20);else c.cylinder(group,c.mat('#eee2c5',.1,.8),[0,.50,0],.76,.8,.06);
  if(kind==='woman-seated'){
    body.updateMatrixWorld(true);const baked:T.Mesh[]=[];body.traverse(o=>{if(!(o instanceof T.Mesh))return;const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);const p=geometry.getAttribute('position');for(let i=0;i<p.count;i++){const y=p.getY(i),f=y<2.2?1+Math.max(0,1-y/2.2)*.7:1;p.setXYZ(i,p.getX(i)*f,y<2.2?.58+(y-.58)*.48:y-.84,p.getZ(i)*f);}if(geometry.index)geometry.computeVertexNormals();baked.push(new T.Mesh(geometry,o.material));o.geometry.dispose();});body.clear();body.add(...baked);
  }
  let aura:Radiance|undefined;const headY=kind==='woman-seated'?3.35:4.12;
  if(sacred&&withAura){aura=new Radiance(bodhi?.84:1.00,bodhi?9:17);aura.group.position.set(0,headY,-.26);group.add(aura.group);c.sphere(body,new T.MeshBasicMaterial({color:new T.Color('#fff5ce').multiplyScalar(2.5)}),[-.035,4.17,.34],[.016,.016,.016],12);}
  group.userData={body,head,arm,seated:kind==='woman-seated',headY,aura,appearance:'彩色动漫光体',sacred};return group;
}
export function createAssembly(c:Craft,assets:FigureAssets){
  const group=new T.Group(),template=createFigure(c,'attendant',assets,false);template.updateMatrixWorld(true);
  const batches=new Map<T.Material,T.BufferGeometry[]>();template.traverse(o=>{if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)return;const material=o.material as T.Material,g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));const list=batches.get(material)??[];list.push(g);batches.set(material,list);});
  const count=40,o=new T.Object3D();for(const [mat,geometries] of batches){const merged=mergeGeometries(geometries)!;geometries.forEach(g=>g.dispose());const m=mat as T.MeshPhysicalMaterial;if('transmission'in m){m.transmission=.57;m.transparent=false;m.opacity=1;}const instances=new T.InstancedMesh(merged,m,count);for(let i=0;i<count;i++){const row=Math.floor(i/20),a=Math.PI+(i%20+.5)/20*Math.PI,r=13.6+row*5;o.position.set(Math.cos(a)*r,row*.7,Math.sin(a)*r-2);o.scale.setScalar(.33+(i%3)*.025);o.rotation.set(0,-a-Math.PI/2,0);o.updateMatrix();instances.setMatrixAt(i,o.matrix);}group.add(instances);}
  return group;
}
