import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {Atelier,BuiltScene} from './models';
import {TAU,fbm,noise,seeded,heightField} from './scenery';

// A composed, fully spatial environment. Textures describe surfaces; the concept
// painting is never projected onto the landscape or used as a scenery billboard.
const maps=new Map<string,T.Texture>();
const pending=new Map<string,Promise<void>>();
export const landscapeMaterialsReady=()=>Promise.all([...pending.values()]).then(()=>{});
function texture(name:string,color=false){
 if(!maps.has(name)){let complete!:()=>void;pending.set(name,new Promise<void>(r=>{complete=r;}));const t=new T.TextureLoader().load('/atlas-materials/'+name,complete,undefined,complete);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;maps.set(name,t);}return maps.get(name)!;
}
export function surface(name:string,color='#ffffff',normal=.8){return new T.MeshStandardMaterial({color,map:texture(name+'-color.webp',true),normalMap:texture(name+'-normal.webp'),roughnessMap:texture(name+'-rough.webp'),normalScale:new T.Vector2(normal,normal),roughness:1,metalness:0});}
export function uvScale(g:T.BufferGeometry,x:number,y=x){const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*x,uv.getY(i)*y);return g;}
function stoneUV(g:T.BufferGeometry,scale=.22){const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv');for(let i=0;i<p.count;i++){const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));uv.setXY(i,(nx>.6?p.getZ(i):p.getX(i))*scale,(ny>.6?p.getZ(i):p.getY(i))*scale);}return g;}
function mesh(root:T.Object3D,g:T.BufferGeometry,m:T.Material,p:T.Vector3|number[]=new T.Vector3()){
 const o=new T.Mesh(g,m);if(Array.isArray(p))o.position.fromArray(p);else o.position.copy(p);o.castShadow=true;o.receiveShadow=true;root.add(o);return o;
}
export function block(root:T.Object3D,mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,round=.1){return mesh(root,stoneUV(round>0?new RoundedBoxGeometry(w,h,d,1,Math.min(round,h*.18,w*.1,d*.1)):new T.BoxGeometry(w,h,d)),mat,[x,y,z]);}
export function tube(root:T.Object3D,points:T.Vector3[],start:number,end:number,mat:T.Material,sides=8,steps=18){
 const curve=new T.CatmullRomCurve3(points),g=new T.TubeGeometry(curve,steps,1,sides,false),p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv'),length=curve.getLength();
 for(let j=0;j<=steps;j++){const center=curve.getPointAt(j/steps),r=T.MathUtils.lerp(start,end,Math.pow(j/steps,.8));for(let k=0;k<=sides;k++){const i=j*(sides+1)+k,rr=r*(1+.11*Math.sin(k*TAU/sides*3+j*.1)+.05*Math.sin(j*.8+k*3));p.setXYZ(i,center.x+n.getX(i)*rr,center.y+n.getY(i)*rr,center.z+n.getZ(i)*rr);uv.setXY(i,k/sides*Math.max(.5,TAU*start/3),j/steps*length/5);}}
 g.computeVertexNormals();return mesh(root,g,mat);
}
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

function leafGeometry(){
 const vertices=[0,.18,.72],uvs=[.5,.45];
 for(let i=0;i<16;i++){const a=i*TAU/16,t=(Math.cos(a)+1)/2;vertices.push(Math.sin(a)*.4,.12*Math.sin(t*Math.PI),t*1.6);uvs.push(Math.sin(a)*.5+.5,t);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));const ids=[];for(let i=0;i<16;i++)ids.push(0,i+1,(i+1)%16+1);g.setIndex(ids);g.computeVertexNormals();return g;
}
let individualLeaf:T.CanvasTexture|undefined;
function leafMaterial(){
 if(!individualLeaf){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d')!,grad=ctx.createLinearGradient(0,0,128,0);grad.addColorStop(0,'#98955a');grad.addColorStop(.46,'#dae0a0');grad.addColorStop(.53,'#e5e6b4');grad.addColorStop(1,'#a2b276');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);ctx.strokeStyle='#d3db9c';ctx.lineWidth=1;for(let i=12;i<128;i+=13){ctx.beginPath();ctx.moveTo(16,i-22);ctx.lineTo(64,i);ctx.lineTo(112,i-22);ctx.stroke();}individualLeaf=new T.CanvasTexture(c);individualLeaf.colorSpace=T.SRGBColorSpace;}
 const mat=new T.MeshStandardMaterial({map:individualLeaf,color:'#c3c88b',side:T.DoubleSide,roughness:.85});
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.16,0.12,0.035) * (1.0 - abs(dot(normal, geometryViewDir)));`);};return mat;
}
export function ancientTree(root:T.Object3D,x:number,y:number,z:number){
 const g=new T.Group();g.position.set(x,y,z);root.add(g);const rnd=seeded(391),bark=surface('bark_brown_02','#c5bd94',1.25),leaf=leafMaterial();
 const terminals:T.Vector3[]=[];
 // Fused trunks, a fluted silhouette and long buttress roots, with actual volume.
 for(let k=0;k<8;k++){
  const a=k*TAU/8,base=V(Math.cos(a)*2.5,0,Math.sin(a)*2.5),tip=V(-2+Math.cos(a+1)*2,26+rnd()*7,Math.sin(a)*3);
  tube(g,[base,base.clone().add(V(-1,8,1)),V(-3+Math.cos(a),18,Math.sin(a)),tip],1.8,.52,bark,10,22);
  tube(g,[V(Math.cos(a)*16,.1,Math.sin(a)*13),V(Math.cos(a)*7,1,Math.sin(a)*7),base.clone().add(V(0,4,0))],.18,1.5,bark,7,16);
 }
 for(let k=0;k<16;k++){
  const a=k*2.399,height=18+(k%4)*3.7,reach=19+rnd()*15,end=V(Math.cos(a)*reach,height+6+rnd()*6,Math.sin(a)*reach*.8);
  tube(g,[V(-1,height-8,0),V(Math.cos(a)*6,height,Math.sin(a)*5),end.clone().multiply(V(.7,1,.7)),end],1.6,.24,bark,9,22);
  for(let j=0;j<7;j++){
   const aa=a+(rnd()-.5)*2,mid=end.clone().multiply(V(.7,.94,.7)),tip=end.clone().add(V(Math.cos(aa)*(4+rnd()*7),rnd()*5-1,Math.sin(aa)*(4+rnd()*7)));
   tube(g,[mid,mid.clone().lerp(tip,.5).add(V(0,2,0)),tip],.25,.035,bark,5,9);terminals.push(tip);
  }
  if(k%2===0){const from=end.clone().multiply(V(.7,.92,.7));tube(g,[from,from.clone().add(V(.6,-8,-1)),V(from.x+1,1,from.z-2)],.075,.13,bark,5,12);}
 }
 const leaves=new T.InstancedMesh(leafGeometry(),leaf,terminals.length*70),o=new T.Object3D();let n=0;
 for(const p of terminals)for(let i=0;i<70;i++){
  const a=rnd()*TAU,r=Math.sqrt(rnd())*5.7;o.position.copy(p).add(V(Math.cos(a)*r,(rnd()-.5)*3,Math.sin(a)*r));o.rotation.set((rnd()-.5)*2.1,rnd()*TAU,(rnd()-.5)*1.7);const size=.38+rnd()*.48;o.scale.set(size,size,size);o.updateMatrix();leaves.setMatrixAt(n,o.matrix);leaves.setColorAt(n++,new T.Color().setHSL(.18+rnd()*.07,.28+rnd()*.15,.42+rnd()*.2));
 }leaves.castShadow=true;leaves.receiveShadow=true;g.add(leaves);return g;
}

let crownMap:T.CanvasTexture|undefined;
function crownTexture(){
 if(crownMap)return crownMap;const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d')!,rnd=seeded(29);
 for(let i=0;i<680;i++){
  const a=rnd()*TAU,r=Math.sqrt(rnd()),x=256+Math.cos(a)*216*r,y=263+Math.sin(a)*202*r,v=95+Math.floor((1-r*.45)*rnd()*105);
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=`rgb(${v},${v+18},${Math.floor(v*.48)})`;ctx.beginPath();ctx.ellipse(0,0,9+rnd()*10,4+rnd()*5,0,0,TAU);ctx.fill();ctx.restore();
 }crownMap=new T.CanvasTexture(c);crownMap.colorSpace=T.SRGBColorSpace;crownMap.anisotropy=8;return crownMap;
}
export function woodland(root:T.Object3D,points:{x:number;y:number;z:number;s:number}[],jewel=false){
 const rnd=seeded(66),mat=new T.MeshStandardMaterial({map:crownTexture(),color:'#bbc18c',side:T.DoubleSide,alphaTest:.4,roughness:1});
 if(jewel){mat.color.set('#ffffff');mat.metalness=.25;mat.roughness=.4;mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP\nvec4 leafSample=texture2D(map,vMapUv);diffuseColor*=vec4(vec3(.4+dot(leafSample.rgb,vec3(.25,.55,.2))*.6),leafSample.a);\n#endif`);};}
 const leaves=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,points.length*7),trunks=new T.InstancedMesh(new T.CylinderGeometry(.12,.32,1,5),surface('bark_brown_02','#92815e'),points.length),o=new T.Object3D();let n=0;
 for(const p of points){
  o.position.set(p.x,p.y+p.s*2,p.z);o.scale.set(p.s,p.s*4,p.s);o.rotation.set(0,rnd()*TAU,0);o.updateMatrix();trunks.setMatrixAt(n,o.matrix);
  for(let j=0;j<7;j++){const a=j*2.399;o.position.set(p.x+Math.cos(a)*p.s*.95,p.y+p.s*(3.4+(j%3)*.35),p.z+Math.sin(a)*p.s*.9);o.rotation.set(j===6?-1.5:(rnd()-.5)*.5,a,0);o.scale.set(p.s*(4.3+rnd()),p.s*(3.5+rnd()),1);o.updateMatrix();leaves.setMatrixAt(n*7+j,o.matrix);leaves.setColorAt(n*7+j,jewel?new T.Color(['#e5c67f','#aad5e6','#e1aebf','#f3e1b5'][n%4]):new T.Color().setHSL(.21+rnd()*.055,.23+rnd()*.2,.48+rnd()*.18));}n++;
 }
 leaves.castShadow=true;leaves.receiveShadow=true;trunks.castShadow=true;root.add(leaves,trunks);
}

function relief(root:T.Object3D,mat:T.Material,x:number,y:number,z:number){
 const disc=mesh(root,new T.TorusGeometry(.64,.075,5,32),mat,[x,y,z]);
 for(let j=0;j<8;j++){const a=j*TAU/8,p=mesh(root,new T.SphereGeometry(.18,7,5),mat,[x+Math.cos(a)*.4,y+Math.sin(a)*.4,z+.045]);p.scale.set(.8,1.8,.3);p.rotation.z=a-Math.PI/2;}
 const center=mesh(root,new T.SphereGeometry(.17,8,6),mat,[x,y,z+.09]);center.scale.z=.4;return disc;
}
function railing(root:T.Object3D,stone:T.Material,start:T.Vector3,end:T.Vector3,rosettes=true){
 const g=new T.Group();g.position.copy(start);g.rotation.y=Math.atan2(end.x-start.x,end.z-start.z);root.add(g);const length=start.distanceTo(end),count=Math.max(1,Math.round(length/3.7));
 for(let i=0;i<=count;i++){
  const z=i/count*length;block(g,stone,0,1.5,z,.95,3,.95);block(g,stone,0,3.05,z,1.35,.42,1.35);block(g,stone,0,.12,z,1.35,.35,1.35);
  if(i<count){const mid=z+length/count/2;for(const y of [.7,1.55,2.4])block(g,stone,0,y,mid,.48,.34,length/count-.55);if(rosettes){const ornament=new T.Group();ornament.position.set(.29,1.55,mid);ornament.rotation.y=Math.PI/2;g.add(ornament);relief(ornament,stone,0,0,0);}}
 }return g;
}
function stupa(root:T.Object3D,stone:T.Material,x:number,y:number,z:number,size=1){
 const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(size);root.add(g);
 for(let i=0;i<5;i++)mesh(g,uvScale(new T.CylinderGeometry(14-i*.8,14.3-i*.8,.65,96),9,1),stone,[0,.3+i*.65,0]);
 const dome=uvScale(new T.SphereGeometry(10.9,80,40,0,TAU,0,Math.PI/2),9,4.5);mesh(g,dome,stone,[0,3.25,0]);
 for(let j=0;j<48;j++){const a=j*TAU/48,post=new T.Group();post.position.set(Math.cos(a)*13,3.2,Math.sin(a)*13);post.rotation.y=-a;g.add(post);block(post,stone,0,1,0,.4,2,.4);for(const y of [.5,1.3])block(post,stone,0,y,.72,.23,.28,1.5);}
 block(g,stone,0,14.3,0,3.2,1.3,3.2);block(g,stone,0,15.2,0,4,.4,4);
 mesh(g,uvScale(new T.CylinderGeometry(.18,.3,7.4,12),1,2),stone,[0,18.8,0]);
 for(let i=0;i<3;i++){const r=3.4-i*.72;mesh(g,uvScale(new T.CylinderGeometry(r*.8,r,.32,64),3,1),stone,[0,16.2+i*2.1,0]);mesh(g,uvScale(new T.ConeGeometry(r*.8,.7,64),3,1),stone,[0,16.7+i*2.1,0]);}
 return g;
}

function terrace(root:T.Object3D,stone:T.Material,floor:T.Material){
 // Continuous walkable stone terrace with real treads, joined to the hillside.
 block(root,stone,0,35,229,116,50,114,.4);block(root,stone,48,10,146,53,100,62,.4);block(root,stone,-31,30,159,49,60,49,.4);
 for(let j=0;j<17;j++)for(let i=0;i<23;i++){
  const x=(i-11)*4.95+(j%2)*2.4,z=184+j*5.9;if(x< -52||x>54)continue;
  const slab=block(root,floor,x,60.1+(noise(i,j)-.5)*.08,z,4.88,.42,5.84,.14);slab.rotation.y=(noise(i+8,j)-.5)*.012;
 }
 for(let j=0;j<12;j++)for(let i=0;i<10;i++)block(root,floor,26+i*4.9,60.1,116+j*5.9,4.84,.42,5.84,.14);
 for(let j=0;j<42;j++){
  const z=181-j*1.4,y=60.15-j*.3;for(let k=0;k<5;k++)block(root,floor,-7+k*3.5,y,z,3.44,.38,1.5,.08);
  if(j%5===0)for(const sign of [-1,1]){block(root,stone,sign*10,y+1.4,z,.8,2.7,.8);block(root,stone,sign*10,y+2.85,z,1.2,.3,1.2);}
 }
 railing(root,stone,V(22,60.4,182),V(22,60.4,119));railing(root,stone,V(22,60.4,119),V(72,60.4,119));railing(root,stone,V(-53,60.4,183),V(-13,60.4,183));
 stupa(root,stone,50,60.4,147,1.18);
}

function groundCover(root:T.Object3D,ground:(x:number,z:number)=>number){
 const rnd=seeded(991),o=new T.Object3D(),leaf=leafMaterial(),leaves=new T.InstancedMesh(leafGeometry(),leaf,5500),flowers=new T.InstancedMesh(new T.SphereGeometry(.09,5,4),new T.MeshStandardMaterial({color:'#bf6b9e',roughness:.9}),550);
 for(let i=0;i<5500;i++){
  const side=i%2?1:-1,x=side*(13+rnd()*44),z=118+rnd()*113;let y=ground(x,z);if(z>182)y=60.32;else if(x>23)y=60.32;else if(x< -7&&z>135)y=60.32;
  if(x>31&&Math.hypot(x-50,z-147)<17){o.scale.setScalar(0);}else{o.scale.setScalar(.2+rnd()*.55);}o.position.set(x,y+rnd()*.35,z);o.rotation.set(rnd()*1.2,rnd()*TAU,rnd()*.8);o.updateMatrix();leaves.setMatrixAt(i,o.matrix);leaves.setColorAt(i,new T.Color().setHSL(.21+rnd()*.06,.35,.32+rnd()*.18));
  if(i<550){o.position.y+=.6;o.scale.setScalar(.6+rnd());o.updateMatrix();flowers.setMatrixAt(i,o.matrix);}
 }leaves.castShadow=true;leaves.receiveShadow=true;root.add(leaves,flowers);
}

const riverCenter=(z:number)=>95+Math.sin(z*.0033)*140+Math.sin(z*.007+1)*38;
const riverWidth=(z:number)=>32+Math.sin(z*.0012+1)*11;
function landHeight(x:number,z:number){
 const dist=Math.abs(x-riverCenter(z)),bank=T.MathUtils.smoothstep(dist,riverWidth(z),riverWidth(z)+145);
 const sides=Math.pow(Math.max(0,(Math.abs(x)-250)/1500),.7)*110;
 const shoulder=95*Math.exp(-(((x+580)/300)**2+((z+950)/410)**2))+125*Math.exp(-(((x-660)/350)**2+((z+1550)/460)**2));
 const hills=7+fbm(x*.0028+2,z*.0032)*65+fbm(x*.012,z*.012)*12+sides+shoulder;
 const valley=(hills*bank-4);
 const mound=104*Math.exp(-((x/150)**2+((z-220)/135)**2));
 let result=Math.max(valley,mound-3);
 if(x>=-58&&x<=58&&z>=181&&z<=288)result=Math.min(result,99.7);
 if(x>=21&&x<=75&&z>=114&&z<=180)result=Math.min(result,99.7);
 if(Math.abs(x)<11&&z>=122&&z<182)result=Math.min(result,99-Math.floor((182-z)/1.4)*.3);
 return result;
}
function terrain(root:T.Object3D){
 const g=heightField(5200,5200,250,landHeight,['#929f54','#b2bb71','#aaa07e'],[0,-1300]);g.translate(0,0,-1300);uvScale(g,100);const mat=surface('aerial_grass_rock','#ffffff',.85);mat.vertexColors=true;
 mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP\n vec4 groundColor=texture2D(map,vMapUv);float grain=dot(groundColor.rgb,vec3(.25,.55,.2));diffuseColor.rgb*=mix(vec3(.42,.46,.24),vec3(.82,.87,.53),grain*1.8);\n#endif`);};mesh(root,g,mat);
 // Multiple connected ridgelines, with lower ranges in front of the snow range.
 for(let row=0;row<3;row++){
  const depth=1800+row*600,width=10000,center=-2200-row*1100;
  const height=(x:number,z:number)=>{
   const ridgeZ=center+Math.sin(x*.0014+row)*180+Math.sin(x*.0032)*100;
   const peak=(300+row*220)+Math.pow(fbm(x*.0016+row*13,2+row),1.4)*(800+row*900);
   const taper=Math.pow(Math.max(0,1-Math.abs(z-ridgeZ)/(depth*.6)),1.3);
   const spine=(1-Math.abs(noise(x*.007,z*.005)*2-1));
   return 28+peak*taper*(.66+spine*.17+fbm(x*.015,z*.015)*.12)*.48;
  };
  const gg=heightField(width,depth,190,height,['#728277','#8a9b8e','#99aaaf'],[0,center]),p=gg.getAttribute('position'),colors=gg.getAttribute('color');
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i)+center,y=p.getY(i),slope=Math.abs(height(x+5,z)-height(x-5,z))+Math.abs(height(x,z+5)-height(x,z-5));
   const c=new T.Color(row===0?'#5c7971':row===1?'#6b859d':'#7d98ad');const snow=T.MathUtils.smoothstep(y+noise(x*.013,z*.012)*45-slope*2.1,160+row*45,210+row*65);
   if(row>0)c.lerp(new T.Color('#f2f1df'),snow*.9);c.multiplyScalar(.86+noise(x*.04,z*.03)*.24);colors.setXYZ(i,c.r,c.g,c.b);
  }
  gg.translate(0,0,center);uvScale(gg,110,70);const mm=new T.MeshStandardMaterial({vertexColors:true,normalMap:texture('rocky_terrain_02-normal.webp'),normalScale:new T.Vector2(.7,.7),roughness:1});mesh(root,gg,mm);
 }
}

function river(root:T.Object3D){
 const mat=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',fragmentShader:`varying vec3 world;uniform float time;void main(){float wave=sin(world.x*.43+world.z*.8+sin(world.x*.1-world.z*.1+time*.08)*7.+sin(world.x*.19+world.z*.07)*5.+time*.35);float fine=sin(world.z*2.+world.x*.5-time*.45);float distance=length(cameraPosition-world);vec3 base=mix(vec3(.09,.22,.22),vec3(.27,.45,.43),smoothstep(-1.,1.,wave)*.025);float silver=pow(max(0.,wave*.6+fine*.4),16.);base+=vec3(.3,.28,.19)*silver*.025;float mist=1.-exp(-distance*distance*.000000013);base=mix(base,vec3(.39,.50,.54),mist*.7);gl_FragColor=vec4(base,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
 const g=new T.PlaneGeometry(5000,6200,1,1);g.rotateX(-Math.PI/2);const m=mesh(root,g,mat,[0,0,-1600]);m.castShadow=false;return mat;
}
function settlement(b:Atelier,x:number,z:number,size:number,stone:T.Material){
 const rnd=seeded(Math.floor(x+z+5000)),g=new T.Group();g.position.set(x,landHeight(x,z),z);g.scale.setScalar(size);b.root.add(g);
 const wall=new T.MeshStandardMaterial({color:'#c5ae80',roughness:1}),dark=new T.MeshStandardMaterial({color:'#574f39',roughness:1}),roof=new T.MeshStandardMaterial({color:'#9b794f',roughness:1});
 for(let i=0;i<34;i++){
  const xx=(i%7-3)*10+rnd()*3,zz=(Math.floor(i/7)-2)*12,tall=3+rnd()*4;
  block(g,wall,xx,tall*.5,zz,6+rnd()*2,tall,7,0);block(g,roof,xx,tall+.2,zz,8,.4,8,0);for(const sign of [-1,1])block(g,wall,xx+sign*3.5,tall+.65,zz,.3,.9,7.5,0);
  block(g,dark,xx,1.5,zz+3.55,1.3,3,.05,0);for(const side of [-1,1])block(g,dark,xx+side*2.2,tall*.65,zz+3.56,.75,.9,.07,0);
 }
 stupa(g,stone,0,0,-44,.55);return g;
}

function valleyMist(root:T.Object3D){
 const c=document.createElement('canvas');c.width=256;c.height=64;const ctx=c.getContext('2d')!;ctx.scale(1,.25);const gradient=ctx.createRadialGradient(128,128,0,128,128,122);gradient.addColorStop(0,'rgba(255,245,219,.22)');gradient.addColorStop(.4,'rgba(255,245,219,.12)');gradient.addColorStop(1,'rgba(255,245,219,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);const map=new T.CanvasTexture(c);
 const mat=new T.SpriteMaterial({map,color:'#e7dec9',transparent:true,opacity:.6,depthWrite:false,fog:true});
 for(let i=0;i<20;i++){const s=new T.Sprite(mat);s.position.set(Math.sin(i*7)*900,70+i%3*35,-350-i*120);s.scale.set(550+i%3*260,90,1);root.add(s);}root.userData.ownedTextures=[map];
}

let cloudMap:T.Texture|undefined;
export function dawnClouds(root:T.Object3D){
 if(!cloudMap){cloudMap=new T.TextureLoader().load('/textures/celestial-cloud.png');cloudMap.colorSpace=T.SRGBColorSpace;}
 const mat=new T.SpriteMaterial({map:cloudMap,color:'#fff2dd',transparent:true,opacity:.65,depthWrite:false,fog:false});
 for(const [x,y,z,w,h] of [[-2200,1050,-4300,2100,410],[-700,1400,-4800,1400,290],[850,1100,-4800,2100,420],[2600,1200,-4700,1700,350],[3700,850,-4100,1600,320]]){const cloud=new T.Sprite(mat);cloud.position.set(x,y,z);cloud.scale.set(w,h,1);root.add(cloud);}
}

export function buildJambudvipa(b:Atelier):BuiltScene{
 const stone=surface('sandstone_blocks_05','#dfc9a3',1.15),floor=surface('stone_floor','#f0d3a9',.85);
 const foreground=new T.Group();foreground.position.y=40;b.root.add(foreground);
 terrain(b.root);const water=river(b.root);terrace(foreground,stone,floor);ancientTree(foreground,-24,60.4,167);groundCover(foreground,(x,z)=>landHeight(x,z)-40);
 const rnd=seeded(433),trees=[];
 for(let i=0;i<9800;i++){
  const x=(rnd()-.5)*4300,z=600-rnd()*3900,y=landHeight(x,z),cluster=fbm(x*.007,z*.007);
  if(y<4||Math.abs(x-riverCenter(z))<riverWidth(z)+22||Math.hypot(x,z-200)<125||cluster<.35)continue;
  if([[-320,-270],[360,-680],[-430,-1300],[300,-1900]].some(([xx,zz])=>Math.hypot(x-xx,z-zz)<110))continue;
  trees.push({x,y,z,s:1.4+rnd()*2.7});
 }woodland(b.root,trees);
 for(const [x,z,size] of [[-260,-350,.85],[320,-750,1.2],[-430,-1300,1.7],[300,-1900,1.8]])settlement(b,x,z,size,stone);
 const rocks=surface('rocky_terrain_02','#c4ba91',1.3);
 for(let i=0;i<65;i++){
  const x=-22-rnd()*46,z=160+rnd()*100,g=new T.IcosahedronGeometry(1,2),p=g.getAttribute('position');for(let j=0;j<p.count;j++){const v=V(p.getX(j),p.getY(j),p.getZ(j));v.multiplyScalar(.8+noise(v.x*3+i,v.z*4)*.4);p.setXYZ(j,v.x,v.y,v.z);}g.computeVertexNormals();
  const o=mesh(b.root,g,rocks,[x,z>183?100.3:landHeight(x,z),z]);o.scale.set(1+rnd()*3,1+rnd()*2,1+rnd()*3);o.rotation.y=rnd()*TAU;
 }valleyMist(b.root);dawnClouds(b.root);
 const ground=(x:number,z:number)=>{
  if(x>=-57&&x<=57&&z>=182&&z<=286)return 100.32;
  if(x>=21.5&&x<=74.5&&z>=115&&z<=177)return 100.32;
  if(x>=-55&&x<=-7&&z>=135&&z<=184)return 100.32;
  if(Math.abs(x)<10&&z>=122&&z<182)return 100.5-Math.floor((182-z)/1.4)*.3;
  return Math.max(.2,landHeight(x,z));
 };
 const portrait=matchMedia('(max-width:620px)').matches;
 return{root:b.finish(),anchors:[],target:portrait?V(5,90,-150):V(12,75,-120),eye:portrait?V(8,127,370):V(0,118,218),extent:2400,sky:'#b2c2cd',water:[water],stars:false,fogDensity:.0001,exposure:1.08,groundHeight:ground,walkStart:V(0,102.42,210),walkHeading:0,travelSpeed:14,ready:Promise.all([...pending.values()]).then(()=>{}),lighting:{sun:[-700,450,-800],target:[0,100,165],color:'#ffe0b4',intensity:3.8,ambient:.85,shadowSpan:145,environment:'/atlas-materials/clouded-dawn.hdr',rotation:2.7}};
}
