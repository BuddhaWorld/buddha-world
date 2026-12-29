import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ViewCulling} from './view-culling.ts';
import {sceneTexture} from './texture-resources.ts';
import {Craft,seeded} from './geometry.ts';
import {storyMaterial,storyTexture,scaleUV} from './story-materials.ts';
import {createGhost,createIronBeast} from './story-creatures.ts';

type Person={x:number;z:number;phase:number;scale:number;speed:number};
type Encounter={person:number;phase:number;tempo:number;type:'yaksha'|'beast';winged:boolean};
const TAU=Math.PI*2;
const pulse=(t:number)=>Math.pow(Math.max(0,Math.sin(t)),6);
const wave=(x:number,z:number,t:number)=>Math.sin(x*.18+z*.10-t*1.1)*1.20+Math.sin(z*.31-x*.12+t*.8)*.65;

// Reuse one rig and its GPU buffers per species. Evaluate it at each visible
// animal's own time before copying joint matrices into the shared instances.
function creatureBatch(template:T.Group,count:number){
 const group=new T.Group();
 const parts:{source:T.Mesh;mesh:T.InstancedMesh}[]=[];
 template.traverse(o=>{
  if(!(o instanceof T.Mesh))return;
  const mesh=new T.InstancedMesh(o.geometry,o.material,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  parts.push({source:o,mesh});group.add(mesh);
 });
 const matrix=new T.Matrix4(),transform=new T.Object3D();
 let active=0;
 return {group,
  set(p:T.Vector3,yaw:number,scale:number,lean:number,bank:number,time:number,reach:number){
   const i=active++;
   template.userData.reaching=reach;template.userData.tick(time);
   template.updateMatrixWorld(true);
   transform.position.copy(p);
   transform.rotation.set(lean,yaw,bank,'YXZ');
   transform.scale.setScalar(scale);transform.updateMatrix();
   for(const part of parts){
    matrix.multiplyMatrices(transform.matrix,part.source.matrixWorld);
    part.mesh.setMatrixAt(i,matrix);
   }
  },
  finish(){
   for(const p of parts){p.mesh.count=active;if(active)p.mesh.instanceMatrix.needsUpdate=true;}
   active=0;
  }
 };
}

function strugglingCrowd(people:Person[],encounters:Encounter[]){
 const root=new T.Group(),skin=new T.MeshStandardMaterial({color:'#b1937d',roughness:.82}),cloth=new T.MeshStandardMaterial({color:'#526467',roughness:.94}),hair=new T.MeshStandardMaterial({color:'#212727',roughness:.92});
 const geometry=new T.SphereGeometry(1,8,5),count=people.length;
 const head=new T.InstancedMesh(geometry,skin,count),torso=new T.InstancedMesh(geometry,cloth,count),cap=new T.InstancedMesh(geometry,hair,count),limbs=new T.InstancedMesh(new T.CapsuleGeometry(1,1,3,6),skin,count*4),hands=new T.InstancedMesh(geometry,skin,count*2);
 for(const mesh of[head,torso,cap,limbs,hands]){mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;root.add(mesh);}
 const rng=seeded(802),colors=people.map(()=>({
  skin:new T.Color().setHSL(.06+rng()*.05,.18+rng()*.15,.34+rng()*.22),
  cloth:new T.Color().setHSL(.04+rng()*.52,.15+rng()*.22,.18+rng()*.2)
 }));
 const visible:number[]=[];
 function select(view?:ViewCulling){
  let n=0,changed=false;
  for(let id=0;id<people.length;id++){
   const p=people[id];
   // Includes wave crests, lifted hands and sideways movement.
   if(view&&!view.includes(p.x,0,p.z,6))continue;
   if(visible[n]!==id){
    visible[n]=id;changed=true;
    const color=colors[id];
    head.setColorAt(n,color.skin);torso.setColorAt(n,color.cloth);
    for(let j=0;j<2;j++)hands.setColorAt(n*2+j,color.skin);
    for(let j=0;j<4;j++)limbs.setColorAt(n*4+j,color.skin);
   }
   n++;
  }
  visible.length=n;
  head.count=torso.count=cap.count=n;hands.count=2*n;limbs.count=4*n;
  if(changed)for(const mesh of [head,torso,hands,limbs])mesh.instanceColor!.needsUpdate=true;
 }
 select();
 const target=new Map(encounters.map(e=>[e.person,e])),dummy=new T.Object3D(),up=new T.Vector3(0,1,0),dir=new T.Vector3(),mid=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
 function oval(mesh:T.InstancedMesh,i:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,tilt=0){dummy.position.set(x,y,z);dummy.rotation.set(0,0,tilt);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}
 function bone(i:number,from:T.Vector3,to:T.Vector3,r:number){dir.subVectors(to,from);const len=dir.length();mid.addVectors(from,to).multiplyScalar(.5);dummy.position.copy(mid);dummy.quaternion.setFromUnitVectors(up,dir.normalize());dummy.scale.set(r,Math.max(.01,len/3),r);dummy.updateMatrix();limbs.setMatrixAt(i,dummy.matrix);}
 function tick(t:number){for(let i=0;i<visible.length;i++){
  const id=visible[i],p=people[id],e=target.get(id),cycle=t*p.speed+p.phase,alarm=e?pulse(t*e.tempo+e.phase):.1,s=p.scale;
  const x=p.x+Math.sin(cycle*.6)*.15-alarm*.42,z=p.z+Math.cos(cycle*.7)*.18+alarm*.55,y=wave(x,z,t)-.25+Math.sin(cycle*1.4)*.23;
  const sway=Math.sin(cycle)*.22+alarm*.32;
  oval(torso,i,x,y+.40*s,z,.25*s,.46*s,.15*s,sway);
  oval(head,i,x-sway*.45*s,y+.98*s,z,.17*s,.23*s,.17*s,sway*.5);
  oval(cap,i,x-sway*.45*s,y+1.10*s,z-.03*s,.174*s,.14*s,.171*s,sway*.5);
  for(let side=0;side<2;side++){
   const sign=side?1:-1,flail=cycle+side*1.7,shoulderX=x+sign*.2*s,shoulderY=y+.66*s;
   a.set(shoulderX,shoulderY,z);b.set(x+sign*(.45+Math.sin(flail)*.12)*s,y+(.95+Math.sin(flail*.9)*.32+alarm*.2)*s,z+Math.cos(flail)*.14*s);bone(i*4+side*2,a,b,.068*s);
   a.copy(b);b.set(x+sign*(.54+Math.sin(flail*.8)*.16)*s,y+(1.27+Math.sin(flail)*.32+alarm*.45)*s,z+Math.sin(flail*.7)*.25*s);bone(i*4+side*2+1,a,b,.052*s);oval(hands,i*2+side,b.x,b.y,b.z,.073*s,.12*s,.045*s,Math.sin(flail)*.4);
  }
 }
 for(const m of[head,torso,cap,limbs,hands])m.instanceMatrix.needsUpdate=true;}
 return {root,tick,select};
}

function seaLife(){
 const root=new T.Group(),rng=seeded(9082),people:Person[]=[],encounters:Encounter[]=[];
 // A legible near field, followed by increasingly broad groups to the horizon.
 for(let i=0;i<720;i++){
  const near=i<160,a=rng()*TAU,r=near?18+Math.sqrt(rng())*95:100+Math.sqrt(rng())*420;
  people.push({x:Math.sin(a)*r,z:-40+Math.cos(a)*r,phase:rng()*TAU,scale:.9+rng()*.5,speed:.85+rng()*.55});
 }
 // Named interaction pairs remain spatially related throughout their loops.
 for(let i=0;i<48;i++){const p=people[i];p.x=(rng()-.5)*148;p.z=-24-rng()*105;encounters.push({person:i,phase:rng()*TAU,tempo:.71+p.speed*.17, type:i<28?'yaksha':'beast',winged:i>=40});}
 for(const p of people)if(Math.abs(p.x)<17&&p.z< -16&&p.z> -68)p.x+=p.x>0?21:-21;
 // Keep three close silhouettes visible in the channel beyond the headland.
 for(const [id,x,z] of [[0,-6,-43],[28,6,-48],[40,4,-58]]){
  people[id].x=x;people[id].z=z;
 }
 const crowd=strugglingCrowd(people,encounters);root.add(crowd.root);
 const sheet=sceneTexture('stories/sea-spirits-design-v1.png');
 const yaksha=creatureBatch(createGhost(false,1,sheet),8);
 const distant=creatureBatch(createGhost(false,2),20);
 const beast=creatureBatch(createIronBeast(false,sheet),12);
 const flying=creatureBatch(createIronBeast(true,sheet),8);
 root.add(yaksha.group,distant.group,beast.group,flying.group);
 const rings=new T.InstancedMesh(new T.TorusGeometry(1,.025,4,24),new T.MeshBasicMaterial({color:'#c6b79d',transparent:true,opacity:.42,depthWrite:false}),48);rings.frustumCulled=false;root.add(rings);
 const dummy=new T.Object3D(),pos=new T.Vector3();
 const view=new ViewCulling(),active=encounters.slice();
 function prepareView(camera:T.Camera){
  if(!view.update(camera))return;
  crowd.select(view);
  active.length=0;
  for(const encounter of encounters){
   const p=people[encounter.person];
   if(view.includes(p.x,3,p.z,16))active.push(encounter);
  }
  rings.count=active.length;
 }
 const tick=(t:number)=>{
  crowd.tick(t);
  for(let i=0;i<active.length;i++){
   const e=active[i],p=people[e.person],cy=t*e.tempo+e.phase,k=pulse(cy),ghost=e.type==='yaksha';
   const swim=t*(.67+p.speed*.27)+e.phase*3.21;
   const a=e.person===0?Math.PI-.3+Math.sin(cy)*.44:e.phase+(ghost?Math.sin(cy*.67)*.74:cy*(e.winged?.96:.61));
   const r=ghost?2.05+1.45*(1-k):2.8+(e.winged?6:4.3)*(1-k);
   const x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;
   const surface=wave(x,z,t);
   const yaw=a+Math.PI-(ghost?.13:1.18)*(1-.86*k);
   const slope=wave(x+Math.sin(yaw),z+Math.cos(yaw),t)-surface;
   const close=e.person===0||e.person===28||e.person===40;
   const size=(.86+p.scale*.14)*(close?1.87:1);
   pos.set(x,surface+(ghost?-.42:e.winged?2.6+(1-k)*5.8:.13),z);
   if(ghost)(e.person<8?yaksha:distant).set(pos,yaw,size*.73,-slope*.25,.07*Math.sin(swim),swim,k);
   else if(e.winged)flying.set(pos,yaw,size*.9,.27*Math.cos(cy)+.12*k,.32*Math.sin(cy-.3),swim,k);
   else beast.set(pos,yaw,size*.95,-slope*.86,.12*Math.cos(swim),swim,k);
   const ripple=(cy/TAU)%1;
   dummy.position.set(x,surface+.07,z);
   dummy.rotation.set(Math.PI/2+wave(x,z+1,t)-surface,0,wave(x+1,z,t)-surface,'ZXY');
   dummy.scale.setScalar((ghost?.56:1.04)+ripple*1.22);
   dummy.updateMatrix();rings.setMatrixAt(i,dummy.matrix);
  }
 yaksha.finish();distant.finish();beast.finish();flying.finish();rings.instanceMatrix.needsUpdate=true;};
 return {root,tick,prepareView,metrics:{people:people.length,yakshas:28,beasts:20,interactions:48,animatedPeople:people.length}};
}

export function createSeaWorld(){
 const root=new T.Group(),c=new Craft(),ticks:((t:number)=>void)[]=[],rng=seeded(610);
 // Blend only the edge of the hand-painted sky where its meridians meet.
 const panorama=`vec3 sampleSky(sampler2D atlas,vec2 uv){
   float t=.5*(1.-smoothstep(0.,.092,min(uv.x,1.-uv.x)));
   vec3 color=texture2D(atlas,uv).rgb;
   if(t>0.)color=mix(color,texture2D(atlas,vec2(1.-uv.x,uv.y)).rgb,t);
   return color;
 }`;
 const noise=`float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=noise(p)*a;p=p*2.03+7.4;a*=.5;}return s;}`;
 const waterTime={value:0},water=new T.ShaderMaterial({uniforms:{time:waterTime,seaSky:{value:storyTexture('seaSky')}},vertexShader:`uniform float time;varying vec3 vWorld;float wave(vec2 p){return sin(p.x*.18+p.y*.10-time*1.1)*1.20+sin(p.y*.31-p.x*.12+time*.8)*.65;}void main(){vec3 q=position;vec4 w=modelMatrix*vec4(q,1.);w.y+=wave(w.xz);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:`uniform float time;uniform sampler2D seaSky;varying vec3 vWorld;${noise}${panorama}void main(){vec2 p=vWorld.xz;float d=distance(cameraPosition,vWorld);float n=fbm(p*.21+vec2(time*.16,-time*.12));float ripple=fbm(p*1.8+time*.3);float dx=cos(p.x*.18+p.y*.1-time*1.1)*.216-cos(p.y*.31-p.x*.12+time*.8)*.078;float dz=cos(p.x*.18+p.y*.1-time*1.1)*.12+cos(p.y*.31-p.x*.12+time*.8)*.2015;vec3 normal=normalize(vec3(-dx-(n-.5)*.18,1.,-dz-(ripple-.5)*.11));vec3 view=normalize(cameraPosition-vWorld);float fres=pow(1.-max(0.,dot(normal,view)),3.);vec3 col=mix(vec3(.014,.045,.049),vec3(.13,.20,.21),fres);float crest=smoothstep(.56,.76,n)*smoothstep(.35,.64,ripple);col+=vec3(.12,.16,.15)*crest;
 float beach=length((p-vec2(0.,12.))/vec2(22.,30.));
 float foam=(1.-smoothstep(1.16,1.32,beach+.04*(n-.5)+.05*sin(time*1.95+n*13.)))*smoothstep(.28,.64,ripple);
 col=mix(col,vec3(.74,.79,.74),foam*.72);float copper=pow(max(0.,sin(p.x*.025+p.y*.013+fbm(p*.05)*3.)),14.);vec3 reflected=reflect(-view,normal);vec2 skyUV=vec2(atan(reflected.z,reflected.x)/6.28318+.5,.43+asin(clamp(reflected.y,-1.,1.))/3.14159);vec3 skyColor=sampleSky(seaSky,skyUV);col=mix(col,skyColor,.16+fres*.34);col+=vec3(.06,.012,.004)*copper;float glint=pow(max(0.,dot(reflect(-normalize(vec3(-.4,.4,-.7)),normal),view)),45.);col+=glint*vec3(.18,.075,.018);col=mix(col,vec3(.12,.17,.19),1.-exp(-d*.0010));gl_FragColor=vec4(col,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>}`.replace(';#include',';\n#include')});
 const center=new T.Mesh(new T.PlaneGeometry(440,440,220,220),water);center.rotation.x=-Math.PI/2;root.add(center);
 const outer=new T.Mesh(new T.RingGeometry(210,1800,128,12),water);outer.rotation.x=-Math.PI/2;root.add(outer);ticks.push(t=>waterTime.value=t);
 const rock=storyMaterial('rock','#9b9ea9',.13),mountains:T.BufferGeometry[]=[];
 // A continuous rocky shore supports the dialogue figures and the listener.
 // Its edge slopes below the water; the central walking area is level at 5.35.
 const shoreGeometry=new T.PlaneGeometry(70,96,50,64),shoreVertices=shoreGeometry.getAttribute('position');
 for(let i=0;i<shoreVertices.count;i++){const x=shoreVertices.getX(i),z=-shoreVertices.getY(i)+12,r=Math.hypot(x/22,(z-12)/30),edge=T.MathUtils.smoothstep(r,1,1.32),rough=Math.sin(x*.57+z*.2)*Math.cos(z*.63)*edge*.55;shoreVertices.setXYZ(i,x,5.35-edge*9+rough,z);}
 scaleUV(shoreGeometry,6,8);
 shoreGeometry.computeVertexNormals();const shore=new T.Mesh(shoreGeometry,rock);shore.name='story-shore';shore.receiveShadow=true;root.add(shore);
 // A broken basalt rim sits entirely outside the walking ellipse.
 const rocks:T.BufferGeometry[]=[];
 for(let i=0;i<206;i++){
  const a=rng()*TAU,scale=.28+rng()**2*1.86,radial=1.04+rng()*.29;
  const g=new T.DodecahedronGeometry(1,1),v=g.getAttribute('position');
  for(let j=0;j<v.count;j++){
   const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
   const r=.87+.16*Math.sin(x*9+y*5)*Math.cos(z*7);
   v.setXYZ(j,x*r+.17*y,Math.min(y,.6)+x*.24,z*r);
  }
  const h=(.6+.36*Math.cos(a*7)+rng())*scale;
  g.scale(scale*1.25,h,scale).rotateY(a).translate(Math.sin(a)*22*radial,
    5.21-T.MathUtils.smoothstep(radial,1,1.32)*6.8,12+Math.cos(a)*30*radial);
  g.computeVertexNormals();rocks.push(g);
 }
 const rim=mergeGeometries(rocks);rocks.forEach(g=>g.dispose());
 if(rim){const outcrop=new T.Mesh(rim,rock);outcrop.name='basalt-rim';root.add(outcrop);}
 for(let i=0;i<120;i++){const a=i/120*TAU,r=900+rng()*110,h=3+rng()*10,g=new T.IcosahedronGeometry(1,2),p=g.getAttribute('position');for(let j=0;j<p.count;j++){const x=p.getX(j),y=p.getY(j),z=p.getZ(j),rough=1+Math.sin(x*11+z*8)*.12; p.setXYZ(j,x*rough,y*(1+.18*Math.sin(x*7+z*5)),z*rough);}g.computeVertexNormals();const o=new T.Object3D();o.position.set(Math.sin(a)*r,h*.2-3,Math.cos(a)*r);o.scale.set(23+rng()*30,h,23+rng()*35);o.rotation.y=a;o.updateMatrix();g.applyMatrix4(o.matrix);mountains.push(g);}
 const mg=mergeGeometries(mountains);mountains.forEach(g=>g.dispose());if(mg)root.add(new T.Mesh(mg,rock));
 const skyGeometry=new T.SphereGeometry(1070,64,32),skyUV=skyGeometry.getAttribute('uv');for(let i=0;i<skyUV.count;i++)skyUV.setY(i,T.MathUtils.clamp(.43+(skyUV.getY(i)-.5)*2.6,0,1));const sky=new T.Mesh(skyGeometry,new T.MeshBasicMaterial({map:storyTexture('seaSky'),side:T.BackSide,depthWrite:false,toneMapped:false,fog:false}));sky.material.onBeforeCompile=shader=>{
  shader.fragmentShader=panorama+shader.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb*=sampleSky(map,vMapUv);');
 };
 sky.renderOrder=-2;root.add(sky);
 const mistTime={value:0},mistMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:mistTime},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float time;${noise}void main(){float density=fbm(v*vec2(22.,4.)+vec2(time*.025,0.));float edge=sin(v.y*3.14159)*sin(v.x*3.14159);gl_FragColor=vec4(.48,.57,.57,edge*density*.2);}`});
 for(let i=0;i<5;i++){const m=new T.Mesh(new T.PlaneGeometry(900,10+i*3),mistMaterial);m.position.set(0,2+i,-99-i*90);root.add(m);}ticks.push(t=>mistTime.value=t);
 const life=seaLife();root.add(life.root);ticks.push(life.tick);root.userData.prepareView=life.prepareView;
 root.userData.tick=(t:number)=>ticks.forEach(f=>f(t));root.userData.seaMetrics={...life.metrics,mountainRadius:900,waterRadius:1800};root.userData.creatures=life.metrics;return root;
}
