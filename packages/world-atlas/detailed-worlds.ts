import * as T from 'three';
import {buildReferenceHeaven} from './reference-heaven';
import {buildPurelandCity} from './pureland-city';
import {populatePureland} from './inhabitants';
import {Reflector} from 'three/addons/objects/Reflector.js';
import type {Atelier,BuiltScene} from './models';
import type {AtlasScene} from './data';
import {TAU,noise,fbm,seeded,heightField} from './scenery';
import {surface,uvScale,block,tube,ancientTree,woodland,dawnClouds,landscapeMaterialsReady} from './jambudvipa';

// These six compositions follow their own concept paintings and cited texts.
// Metric positions are navigable art direction, never a conversion of yojanas.
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const matte=(c:string)=>new T.MeshStandardMaterial({color:c,roughness:.87});
const metal=(c:string)=>new T.MeshStandardMaterial({color:c,metalness:.65,roughness:.26,emissive:c,emissiveIntensity:.07});
function put(root:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;root.add(o);return o;}
function ellipsoid(root:T.Object3D,m:T.Material,p:number[],scale:number[],detail=20){const o=put(root,new T.SphereGeometry(1,detail,detail>=16?12:5),m,...p as [number,number,number]);o.scale.fromArray(scale);return o;}
function terrain(root:T.Object3D,w:number,d:number,offset:number,fn:(x:number,z:number)=>number,palette:[string,string,string],natural=true){
 const g=heightField(w,d,180,fn,palette,[0,offset]);g.translate(0,0,offset);uvScale(g,w/38,d/38);
 const mat=surface('aerial_grass_rock','#ffffff',natural?.45:.16);mat.vertexColors=true;
 mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP\nvec4 sampleColor=texture2D(map,vMapUv);float grain=dot(sampleColor.rgb,vec3(.25,.55,.2));diffuseColor.rgb*=mix(vec3(.30,.42,.18),vec3(.68,.78,.41),grain*1.7);\n#endif`);};put(root,g,mat);
}
function sampledGround(fn:(x:number,z:number)=>number,w:number,d:number,offset:number){
 const sx=w/180,sz=d/180;return(x:number,z:number)=>{const gx=(x+w/2)/sx,gz=(z-offset+d/2)/sz,ix=Math.floor(gx),iz=Math.floor(gz),u=gx-ix,v=gz-iz,x0=ix*sx-w/2,z0=iz*sz-d/2+offset;const a=fn(x0,z0),b=fn(x0+sx,z0),c=fn(x0,z0+sz),e=fn(x0+sx,z0+sz);return u+v<=1?a+(b-a)*u+(c-a)*v:e+(c-e)*(1-u)+(b-e)*(1-v);};
}
function distantHills(root:T.Object3D,green=false){
 for(let row=0;row<3;row++){
  const center=-1800-row*650,depth=1200+row*300;
  const h=(x:number,z:number)=>12+(80+row*90+fbm(x*.002+row*18,2)*250)*Math.pow(Math.max(0,1-Math.abs(z-center-Math.sin(x*.002+row)*180)/(depth*.65)),1.3);
  const g=heightField(7500,depth,100,h,green?['#718e79','#7d9b86','#849c8d']:['#829aa4','#92a6ab','#95acac'],[0,center]);g.translate(0,0,center);put(root,g,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
 }
}
function water(root:T.Object3D,width:number,depth:number,x:number,y:number,z:number,color='#237e91',transparent=false){
 const base=new T.Color(color),mat=new T.ShaderMaterial({transparent,depthWrite:!transparent,side:T.DoubleSide,uniforms:{time:{value:0},base:{value:base}},vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`varying vec3 w;uniform float time;uniform vec3 base;void main(){float a=sin(w.x*.21+w.z*.4+sin(w.x*.08-w.z*.15+time*.1)*2.+time*.35);float b=sin(w.x*.47-w.z*.23-time*.3);float glint=pow(max(0.,a*.65+b*.35),12.);float distance=length(cameraPosition-w);float fresnel=pow(1.-abs(normalize(cameraPosition-w).y),3.);vec3 c=mix(base,vec3(.50,.66,.72),fresnel*.45)+vec3(.36,.38,.27)*glint*.2;c=mix(c,vec3(.50,.65,.69),1.-exp(-distance*distance*.000000024));gl_FragColor=vec4(c,${transparent?'.68':'1.'});\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
 const g=new T.PlaneGeometry(width,depth);g.rotateX(-Math.PI/2);const o=put(root,g,mat,x,y,z);o.castShadow=false;return mat;
}
function flowerBed(root:T.Object3D,count:number,bounds:[number,number,number,number],ground:(x:number,z:number)=>number,avoid?:(x:number,z:number)=>boolean){
 const rnd=seeded(282),o=new T.Object3D(),petal=new T.SphereGeometry(.14,6,4),m=matte('#fff4d0'),flowers=new T.InstancedMesh(petal,m,count),stems=new T.InstancedMesh(new T.CylinderGeometry(.016,.025,.8,4),matte('#667946'),count);let i=0,tries=0;
 while(i<count&&tries++<count*6){const x=bounds[0]+rnd()*(bounds[1]-bounds[0]),z=bounds[2]+rnd()*(bounds[3]-bounds[2]);if(avoid?.(x,z))continue;const y=ground(x,z);o.position.set(x,y+.35,z);o.scale.setScalar(.6+rnd()*1.4);o.rotation.set(0,rnd()*TAU,0);o.updateMatrix();stems.setMatrixAt(i,o.matrix);o.position.y+=.35;o.scale.set(1.4,.5,1.4);o.updateMatrix();flowers.setMatrixAt(i,o.matrix);flowers.setColorAt(i,new T.Color(['#fff4cf','#e6a1ba','#c9d7fa'][i%3]));i++;}
 flowers.count=stems.count=i;root.add(flowers,stems);
}
function grasses(root:T.Object3D,bounds:[number,number,number,number],ground:(x:number,z:number)=>number,avoid:(x:number,z:number)=>boolean,count=22000){
 const g=new T.BufferGeometry(),p:number[]=[],uv:number[]=[];
 for(let j=0;j<5;j++){const a=j*2.399,x=Math.cos(a),z=Math.sin(a),h=.4+(j%3)*.2;p.push(-z*.04,0,x*.04,z*.04,0,-x*.04,x*.28,h,z*.28);uv.push(0,0,1,0,.5,1);}
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();const mat=matte('#708343');mat.side=T.DoubleSide;const m=new T.InstancedMesh(g,mat,count),rnd=seeded(919),o=new T.Object3D();let n=0;
 for(let i=0;i<count;i++){const x=bounds[0]+rnd()*(bounds[1]-bounds[0]),z=bounds[2]+rnd()*(bounds[3]-bounds[2]);if(avoid(x,z))continue;o.position.set(x,ground(x,z)+.02,z);o.rotation.y=rnd()*TAU;o.scale.setScalar(.7+rnd()*1.8);o.updateMatrix();m.setMatrixAt(n,o.matrix);m.setColorAt(n++,new T.Color().setHSL(.19+rnd()*.05,.3+rnd()*.25,.23+rnd()*.2));}m.count=n;m.receiveShadow=true;root.add(m);
}
function pathway(root:T.Object3D,stone:T.Material,ground:(x:number,z:number)=>number,start:number,end:number,width=9,curve=(z:number)=>Math.sin(z*.016)*8){
 const steps=Math.ceil((start-end)/1.5),g=new T.PlaneGeometry(width,start-end,6,steps);g.rotateX(-Math.PI/2);const p=g.getAttribute('position');
 for(let i=0;i<p.count;i++){const z=p.getZ(i)+(start+end)/2,x=p.getX(i)+curve(z);p.setXYZ(i,x,ground(x,z)+.22,z);}g.computeVertexNormals();uvScale(g,width/3,(start-end)/3);put(root,g,stone);

}
function cloth(root:T.Object3D,x:number,y:number,z:number,w:number,d:number,mat:T.Material){
 const g=new T.PlaneGeometry(w,d,18,12);g.rotateX(-Math.PI/2);const p=g.getAttribute('position');for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i)/w*Math.PI)*.5+Math.sin(p.getZ(i)*2)*.06);g.computeVertexNormals();mat.side=T.DoubleSide;return put(root,g,mat,x,y,z);
}
function settlement(b:Atelier,x:number,z:number,ground:(x:number,z:number)=>number,scale=1,clothMarket=false){
 const group=new T.Group();group.position.set(x,ground(x,z),z);group.scale.setScalar(scale);b.root.add(group);
 const wall=surface('sandstone_blocks_05','#e0cfaa',.45),wood=surface('bark_brown_02','#948568',.5),dark=matte('#403d2c'),fabric=matte('#e8dfc6');
 for(let i=0;i<12;i++){
  const xx=(i%4-1.5)*12,zz=-Math.floor(i/4)*13,h=4+(i%3);block(group,wall,xx,h/2,zz,9,h,7,.12);block(group,dark,xx,1.6,zz+3.52,1.8,3.2,.06,0);
  for(const k of [-1,1])block(group,dark,xx+k*2.8,h*.64,zz+3.53,1.1,1.2,.06,0);
  const roofGroup=new T.Group();roofGroup.position.set(xx,0,zz);group.add(roofGroup);b.roof(10,8,h-.2,clothMarket?'#788782':'#ae7a52',roofGroup);
  // Distinct courtyard awnings, fabric rolls, and sealed grain baskets.
  if(i<4){for(const side of [-1,1])put(group,new T.CylinderGeometry(.1,.16,4,8),wood,xx+side*4,2,zz+7);cloth(group,xx,4.1,zz+5.5,9,5,fabric);for(let j=0;j<4;j++){const item=put(group,new T.CylinderGeometry(.65,.55,1.6,12),clothMarket&&j%2?fabric:wood,xx-3+j*1.7,.8,zz+5);if(clothMarket&&j%2){item.rotation.z=Math.PI/2;item.position.y=.6;}}}
 }
 return group;
}
function stoneBull(root:T.Object3D,mat:T.Material,x:number,y:number,z:number){
 const g=new T.Group();g.position.set(x,y,z);root.add(g);
 for(let i=0;i<4;i++)block(g,mat,0,.35+i*.65,0,7-i*.9,.7,6-i*.8,.2);
 block(g,mat,0,7,0,2.4,9,2.1,.15);block(g,mat,0,11.65,0,4.4,.65,3.5,.16);
 const bull=new T.Group();bull.position.set(0,12,0);g.add(bull);ellipsoid(bull,mat,[0,1.9,0],[2.4,1,1]);ellipsoid(bull,mat,[-1.8,2.4,0],[.8,1.25,.85]);ellipsoid(bull,mat,[-2.25,2.7,.3],[.7,.65,.55]);ellipsoid(bull,mat,[-2.65,2.45,.55],[.55,.3,.48]);
 for(const xx of [-1.4,1.5])for(const zz of [-.65,.65]){tube(bull,[V(xx,1.7,zz),V(xx+.2,.65,zz),V(xx-.05,.1,zz)],.26,.18,mat,8,6);block(bull,mat,xx,.07,zz,.65,.18,.5,.07);}
 for(const sign of [-1,1]){tube(bull,[V(-2.1,3,sign*.5),V(-2.0,3.9,sign*.95),V(-2.45,4.25,sign*.9)],.18,.015,mat,8,10);ellipsoid(bull,mat,[-1.9,2.85,sign*.9],[.6,.15,.27]);}
 tube(bull,[V(2.1,2.3,0),V(2.8,1.4,.1),V(2.65,.4,.3)],.12,.055,mat,7,12);
}
function ships(root:T.Object3D,seaY:number){
 const wood=surface('bark_brown_02','#8d714e',.4),sail=matte('#efe7cb');sail.side=T.DoubleSide;
 for(const [x,z,s] of [[390,-450,2.4],[610,-900,3.2],[160,-1200,2]]){const g=new T.Group();g.position.set(x,seaY,z);g.scale.setScalar(s);root.add(g);ellipsoid(g,wood,[0,0,0],[1.8,.8,5]);put(g,new T.CylinderGeometry(.07,.14,10,7),wood,0,5,0);const sheet=new T.PlaneGeometry(4.8,7,12,12),p=sheet.getAttribute('position');for(let i=0;i<p.count;i++)p.setZ(i,Math.sin((p.getX(i)/4.8+.5)*Math.PI)*1.1);sheet.computeVertexNormals();put(g,sheet,sail,1.8,6,0);}
}
function mainland(b:Atelier,id:'apara'|'purva'):BuiltScene{
 const west=id==='apara',rnd=seeded(west?451:984),root=b.root;
 const coast=(z:number)=>west?150+Math.sin(z*.0024)*230:200+Math.sin(z*.004)*140;
 const shape=(x:number,z:number)=>{
  const edge=coast(z)-x,bank=T.MathUtils.smoothstep(edge,-60,180),waves=5+fbm(x*.004+2,z*.004)*30;
  let y=bank*(waves+18*Math.exp(-(((z-65)/180)**2)))-(1-bank)*8;
  if(!west){const channel=Math.abs(x-(60+Math.sin(z*.006)*130));y-=32*Math.exp(-((channel/60)**2))*T.MathUtils.smoothstep(-z,100,600);}
  return y;
 };
 const h=sampledGround(shape,5400,5600,-1300);
 terrain(root,5400,5600,-1300,shape,west?['#8c9652','#bac278','#b3a67e']:['#839a68','#b2bd80','#b8b6a0']);distantHills(root,!west);const waves=water(root,7800,7000,0,0,-1700,west?'#237e92':'#468d9b');
 const stone=surface('stone_floor',west?'#ccb38d':'#cbd0bb',.8),tree=ancientTree(root,-22,h(-22,40),40);tree.scale.setScalar(1.4);pathway(root,stone,h,140,-230,10);
 if(west)stoneBull(root,surface('sandstone_blocks_05','#e3ceb0',1),1,h(1,43),43);
 const trees=[];for(let i=0;i<2300;i++){const x=(rnd()-.5)*3000,z=350-rnd()*3100,y=h(x,z);if(y<3||Math.hypot(x,z-45)<100||Math.abs(x-Math.sin(z*.016)*8)<16)continue;trees.push({x,y,z,s:1.2+rnd()*3});}woodland(root,trees);
 for(const [x,z,s] of [[-130,-360,1.9],[-80,-850,2.4],[-420,-1400,3]])settlement(b,x,z,h,s,!west);
 if(!west){const grain=matte('#c8bb71');for(let i=0;i<16;i++){const x=-50-(i%4)*70,z=-200-Math.floor(i/4)*100,g=heightField(65,80,8,h,['#b8aa62','#d1c585','#b1ad71'],[x,z]);g.translate(x,.12,z);put(root,g,grain);}const straw=new T.InstancedMesh(new T.ConeGeometry(.12,1.4,3),grain,2400),o=new T.Object3D();for(let i=0;i<2400;i++){const x=-12-rnd()*170,z=-30-rnd()*260;o.position.set(x,h(x,z)+.7,z);o.rotation.set(.1,0,.1);o.updateMatrix();straw.setMatrixAt(i,o.matrix);}root.add(straw);}
 grasses(root,[-130,160,-180,170],h,(x,z)=>Math.abs(x-Math.sin(z*.016)*8)<7||h(x,z)<2);
 flowerBed(root,1000,[-90,90,-40,155],h,(x,z)=>Math.abs(x-Math.sin(z*.016)*8)<7);ships(root,0);dawnClouds(root);
 const portrait=matchMedia('(max-width:620px)').matches;
 return{root:b.finish(),anchors:[],target:V(west?90:60,15,-500),eye:V(portrait?0:12,h(12,118)+(portrait?16:8),portrait?205:118),extent:2300,sky:west?'#b7c2c5':'#b8ccd5',water:[waves],fogDensity:.0001,exposure:1.08,groundHeight:(x,z)=>Math.max(.2,h(x,z)),walkStart:V(8,h(8,118)+2.1,118),walkHeading:0,travelSpeed:15,ready:landscapeMaterialsReady(),lighting:{sun:west?[-650,420,-600]:[-350,750,-400],target:[0,30,50],color:west?'#ffdaa4':'#e6efff',intensity:west?3.7:3.2,ambient:.9,shadowSpan:170,environment:'/atlas-materials/clouded-dawn.hdr',rotation:west?2.7:4.3}};
}

function ornamentRail(root:T.Object3D,start:T.Vector3,end:T.Vector3,gold:T.Material,gem:T.Material,net=false,spacing=5){
 const g=new T.Group();g.position.copy(start);g.rotation.y=Math.atan2(end.x-start.x,end.z-start.z);root.add(g);const length=start.distanceTo(end),n=Math.ceil(length/spacing);
 for(let i=0;i<=n;i++){
  const z=i/n*length;block(g,gold,0,.15,z,.9,.3,.9,.08);put(g,new T.CylinderGeometry(.18,.24,2.4,12),gold,0,1.4,z);ellipsoid(g,gem,[0,2.85,z],[.37,.6,.37],10);
  if(i===n)continue;const l=length/n,mid=z+l/2;
  for(const y of [.6,2.2])block(g,gold,0,y,mid,.2,.16,l,.04);
  // A pierced lotus in every bay; beaded swags make the net a spatial object.
  const ring=put(g,new T.TorusGeometry(.66,.055,5,24),gold,0,1.4,mid);ring.rotation.y=Math.PI/2;
  for(let j=0;j<6;j++){const a=j*TAU/6;ellipsoid(g,gem,[0,1.4+Math.sin(a)*.45,mid+Math.cos(a)*.45],[.06,.17,.32],8).rotation.x=-a;}
  if(net)for(let tier=0;tier<2;tier++)for(let k=0;k<=14;k++){const t=k/14;ellipsoid(g,gem,[0,2.15-.65*Math.sin(t*Math.PI)-tier*.22,z+t*l],[.055,.055,.055],6);}
 }
 return g;
}
function blossomTree(root:T.Object3D,x:number,y:number,z:number,size:number,palette=['#fff1cf','#eeb5bd','#fff5df']){
 const g=ancientTree(root,x,y,z);g.scale.setScalar(size);const rnd=seeded(88),o=new T.Object3D(),flowers=new T.InstancedMesh(new T.SphereGeometry(.25,5,4),new T.MeshStandardMaterial({color:'#ffffff',roughness:.65,emissive:'#dab58e',emissiveIntensity:.08}),2400);
 for(let i=0;i<2400;i++){const a=rnd()*TAU,r=12+Math.sqrt(rnd())*25;o.position.set(Math.cos(a)*r,27+rnd()*12-r*.1,Math.sin(a)*r*.85);o.scale.setScalar(.7+rnd()*1.5);o.updateMatrix();flowers.setMatrixAt(i,o.matrix);flowers.setColorAt(i,new T.Color(palette[i%palette.length]));}flowers.castShadow=true;g.add(flowers);return g;
}
function lotus(root:T.Object3D,x:number,y:number,z:number,size:number,color:string){
 const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(size);root.add(g);const mat=new T.MeshPhysicalMaterial({color,roughness:.2,metalness:.2,emissive:color,emissiveIntensity:.7,side:T.DoubleSide});
 const petal=new T.PlaneGeometry(1,1,8,12),p=petal.getAttribute('position');
 for(let i=0;i<p.count;i++){const u=p.getX(i)*2,t=p.getY(i)+.5,width=Math.pow(Math.sin(t*Math.PI),.8)*.45;p.setXYZ(i,u*width,.15+Math.pow(t,2)*.6+.09*u*u*Math.sin(t*Math.PI),.15+t*1.8);}petal.computeVertexNormals();
 for(let row=0;row<3;row++)for(let k=0;k<12;k++){const m=put(g,petal.clone(),mat,0,row*.12,0);m.rotation.y=k*TAU/12+row*.27;m.rotation.x=-row*.23;m.scale.setScalar(1-row*.18);}
 put(g,new T.SphereGeometry(.3,16,8),metal('#f4cf6e'),0,.35,0);return g;
}
function reflectingPool(root:T.Object3D,x:number,z:number,w:number,d:number){
 const shader={uniforms:{color:{value:new T.Color('#359db1')},tDiffuse:{value:null},textureMatrix:{value:null},time:{value:0}},vertexShader:`uniform mat4 textureMatrix;varying vec4 mirrorUv;varying vec3 world;void main(){mirrorUv=textureMatrix*vec4(position,1.);world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform sampler2D tDiffuse;uniform float time;varying vec4 mirrorUv;varying vec3 world;void main(){vec2 uv=mirrorUv.xy/mirrorUv.w;float wave=sin(world.x*.4+world.z*.28+time*.35)+sin(world.x*.16-world.z*.37-time*.18);uv+=vec2(sin(world.z*.18+time*.2),wave)*.0013;vec3 reflection=texture2D(tDiffuse,uv).rgb;float fresnel=pow(1.-abs(normalize(cameraPosition-world).y),2.);vec3 c=mix(vec3(.018,.24,.34),reflection,.2+fresnel*.54);float glint=pow(max(0.,wave*.5),18.);c+=vec3(.23,.25,.21)*glint;gl_FragColor=vec4(c,.86);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`};
 const m=new Reflector(new T.PlaneGeometry(w,d),{textureWidth:matchMedia('(max-width:620px)').matches?512:1024,textureHeight:512,clipBias:.003,shader});m.rotation.x=-Math.PI/2;m.position.set(x,-.52,z);const material=m.material as T.ShaderMaterial;material.transparent=true;material.depthWrite=false;root.add(m);root.userData.disposables??=[];root.userData.disposables.push(m);
 const original=m.onBeforeRender.bind(m),position=new T.Vector3(1e6,0,0),orientation=new T.Quaternion();let frame=0;
 m.onBeforeRender=(renderer,scene,camera,geometry,material,group)=>{const moved=position.distanceToSquared(camera.position)>.0001||orientation.angleTo(camera.quaternion)>.0001;if(moved||frame++%3===0){original(renderer,scene,camera,geometry,material,group);position.copy(camera.position);orientation.copy(camera.quaternion);}};
 return material;
}
function jewelPool(root:T.Object3D,cx:number,cz:number,w:number,d:number,gold:T.Material,gem:T.Material,waters:T.ShaderMaterial[],fourColors=false,reflection:boolean|{bridgeZ:number;bridgeWidth:number}=false){
 const bed=new T.MeshStandardMaterial({color:'#e9c263',roughness:.75,metalness:.2});block(root,bed,cx,-2.6,cz,w,.3,d,.08);
 // Four banks and stairs descend into clear water; floor remains visible below it.
 for(const [x,z,ww,dd] of [[cx-w/2-3,cz,6,d+12],[cx+w/2+3,cz,6,d+12],[cx,cz-d/2-3,w,6],[cx,cz+d/2+3,w,6]])block(root,gold,x,-.3,z,ww,.8,dd,.12);
 const stepMats=[gold,metal('#dbe5e9'),metal('#4e7fb0'),gem];
 for(let side=0;side<4;side++)for(let j=0;j<8;j++){
  const g=new T.Group();g.position.set(cx,0,cz);g.rotation.y=side*Math.PI/2;root.add(g);const half=side%2?w/2:d/2;block(g,stepMats[side],0,-.15-j*.3,half+3-j*.9,12,.32,1.0,.08);
 }
 if(typeof reflection==='boolean')waters.push(reflection?reflectingPool(root,cx,cz,w,d):water(root,w,d,cx,-.55,cz,'#198ea9',true));
 for(const side of [-1,1]){
  const x=cx+side*(w/2+5);
  const rail=(from:number,to:number)=>ornamentRail(root,V(x,.1,from),V(x,.1,to),gold,gem,true,6);
  if(typeof reflection==='object'){
   rail(cz-d/2,reflection.bridgeZ-reflection.bridgeWidth/2-1);
   rail(reflection.bridgeZ+reflection.bridgeWidth/2+1,cz+d/2);
  }else rail(cz-d/2,cz+d/2);
  for(const dir of [-1,1])ornamentRail(root,V(cx+dir*8,.1,cz+side*(d/2+5)),V(cx+dir*w/2,.1,cz+side*(d/2+5)),gold,gem,true,6);
 }
 if(typeof reflection==='object')return;
 const colors=['#508cff','#ffe17a','#ed5478','#f7faff'];for(let i=0;i<(fourColors?12:8);i++){const x=cx+(i%4-1.5)*w*.20+Math.sin(i*2)*4,z=cz+(Math.floor(i/4)-1)*d*.27+Math.cos(i*2)*5;lotus(root,x,-.35,z,fourColors?(i>=8?5:3.4):1.8,colors[i%4]);}
}
function jewelPavilion(root:T.Object3D,x:number,y:number,z:number,scale=1,roofColor='#4268a5',levels=2){
 const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(scale);root.add(g);const gold=metal('#dabb7b'),lapis=new T.MeshPhysicalMaterial({color:roofColor,metalness:.32,roughness:.25,clearcoat:.65}),floor=surface('stone_floor','#e4d7ae',.3),pearl=metal('#deedf0');
 for(let i=0;i<4;i++)block(g,gold,0,.18+i*.3,0,26-i*.7,.3,19-i*.6,.08);block(g,floor,0,1.3,0,23,.2,16,.08);
 for(const xx of [-10,-5,0,5,10])for(const zz of [-7,7]){
  put(g,new T.CylinderGeometry(.36,.49,10,24),gold,xx,6.3,zz);
  for(const yy of [1.8,2.4,10.5,11.1]){const r=put(g,new T.TorusGeometry(.58,.1,8,24),gold,xx,yy,zz);r.rotation.x=Math.PI/2;}
  for(let k=0;k<8;k++){const a=k*TAU/8;ellipsoid(g,pearl,[xx+Math.cos(a)*.47,2.2,zz+Math.sin(a)*.47],[.12,.38,.12],8);}
 }

 const goldenRoof=roofColor!=='#4268a5';
 const wall=new T.MeshStandardMaterial({color:goldenRoof?'#c98c2c':'#bdcbd4',metalness:.45,roughness:.3,emissive:'#b98c32',emissiveIntensity:goldenRoof?.04:.02});
 for(const x of [-10,10])block(g,wall,x,6.2,-1,.4,9.5,11,.07);
 block(g,wall,0,6.2,-7,20,9.5,.4,.07);
 for(const z of [-7,7]){block(g,gold,0,11.2,z,22,.8,1,.08);block(g,pearl,0,11.6,z,22,.15,1.2,.03);}
 for(const xx of [-10,-5,0,5,10])for(const zz of [-7,7])for(let k=0;k<12;k++){const a=k*TAU/12;put(g,new T.CylinderGeometry(.035,.035,7.6,5),gold,xx+Math.cos(a)*.4,6.3,zz+Math.sin(a)*.4);}
 for(let i=0;i<9;i++){const x=-8+i*2;const ring=put(g,new T.TorusGeometry(.7,.06,6,32),gold,x,7,-6.72);for(let j=0;j<6;j++){const a=j*TAU/6;ellipsoid(g,pearl,[x+Math.cos(a)*.42,7+Math.sin(a)*.42,-6.65],[.18,.28,.05],8).rotation.z=a;}ring.scale.y=1.7;}
 for(const xx of [-10,10])for(const zz of [-7,7]){const vine=[];for(let k=0;k<=40;k++){const a=k/40*TAU*3;vine.push(V(xx+Math.cos(a)*.58,2.6+k/40*7.5,zz+Math.sin(a)*.58));}tube(g,vine,.04,.04,pearl,5,50);}
 // Four sloping, curved roof panels with a gold edge and a visible soffit.
 for(let level=0;level<(goldenRoof?3:levels);level++){
  const width=30-level*8,depth=23-level*6,base=11.4+level*4.5,height=5-level;
  if(level>0){block(g,wall,0,base-.8,0,width-3,3.5,depth-3,.08);for(let i=0;i<5;i++){const x=(i-2)*(width-5)/5;block(g,lapis,x,base-.5,(depth-3)/2+.03,1.1,1.8,.08,.04);for(const sign of [-1,1])block(g,gold,x+sign*.65,base-.5,(depth-3)/2+.12,.12,2.1,.1,.02);}}

  for(let side=0;side<4;side++){
   const sideGroup=new T.Group();sideGroup.rotation.y=side*Math.PI/2;g.add(sideGroup);const w=side%2?depth:width,d=side%2?width:depth,pts:number[]=[],ids:number[]=[],uv:number[]=[];
   for(let j=0;j<=12;j++)for(let k=0;k<=20;k++){const t=j/12,u=k/20*2-1;pts.push(u*w/2*(1-t),base+height*(t*.9+t*t*.1)+Math.pow(1-t,6)*.7,d/2*(1-t));uv.push(k/20*10,t*5);}
   for(let j=0;j<12;j++)for(let k=0;k<20;k++){const a=j*21+k;ids.push(a,a+1,a+21,a+1,a+22,a+21);}const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(ids);geom.computeVertexNormals();lapis.side=T.DoubleSide;put(sideGroup,geom,lapis);
   for(const sign of [-1,1])tube(sideGroup,[V(sign*w*.42,base+.68,d/2),V(sign*w*.5,base+1.1,d*.52),V(sign*w*.55,base+2.4,d*.54)],.13,.025,gold,7,12);
   tube(sideGroup,[V(-w/2,base+.7,d/2),V(0,base+.7,d/2),V(w/2,base+.7,d/2)],.14,.14,gold,7,12);
   for(let k=0;k<=16;k++){const u=k/16*2-1;tube(sideGroup,[V(u*w/2,base+.74,d/2),V(u*w*.25,base+height*.52,d*.25),V(0,base+height,0)],.045,.04,gold,5,8);}
  }
 }
 put(g,new T.CylinderGeometry(.18,.4,3,12),gold,0,(goldenRoof||levels===3)?25:21,0);ellipsoid(g,gold,[0,(goldenRoof||levels===3)?26.8:22.8,0],[.6,.9,.6]);
 // Pearl festoons under the open front eave.
 for(let bay=0;bay<4;bay++)for(let tier=0;tier<3;tier++)for(let k=0;k<=18;k++){const t=k/18;ellipsoid(g,pearl,[-10+bay*5+t*5,10.9-Math.sin(t*Math.PI)*(1.3+tier*.42),7.05],[.08,.1,.08],6);}
 for(let i=0;i<5;i++)block(g,floor,0,.15+i*.23,12-i*.9,9,.25,1.1,.05);return g;
}
function north(b:Atelier):BuiltScene{
 const root=b.root,h=(x:number,z:number)=>{const inPool=Math.abs(x+43)<46&&Math.abs(z+40)<33.5;return inPool?-3:1+Math.min(.4,fbm(x*.012,z*.012)*.4);};
 terrain(root,4400,4600,-1300,h,['#608b64','#8aaa73','#839f6f'],false);distantHills(root,true);const gold=metal('#d9c98c'),crystal=new T.MeshPhysicalMaterial({color:'#a9dce4',metalness:.28,roughness:.18,clearcoat:1});
 jewelPool(root,-43,-40,90,65,gold,crystal,b.waters);const tree=blossomTree(root,-68,1,-150,1.7);tree.name='菴婆罗树的艺术形态';blossomTree(root,-60,1,75,.8);const gifts=blossomTree(root,80,1,-30,1.15);
 const silk=matte('#f6ead8');for(let i=0;i<7;i++){const a=i*2.399,x=Math.cos(a)*20,z=Math.sin(a)*16;const c=cloth(gifts,x,24+i%3,z,2,7,silk);c.rotation.z=.9;const pod=ellipsoid(gifts,metal('#b9c681'),[x,26+i%3,z],[1.2,2.6,.9]);pod.rotation.z=.2;}
 const rnd=seeded(42),points=[];for(let i=0;i<1500;i++){const x=(rnd()-.5)*2100,z=300-rnd()*2300;if(Math.abs(x)<140&&z>-250)continue;points.push({x,y:1.2,z,s:2+rnd()*3});}woodland(root,points);
 grasses(root,[-170,200,-230,180],h,(x,z)=>Math.abs(x+43)<56&&Math.abs(z+40)<45);flowerBed(root,2300,[-170,200,-230,180],h,(x,z)=>Math.abs(x+43)<56&&Math.abs(z+40)<45);for(let j=0;j<3;j++)blossomTree(root,(j%3-1)*175,1,-310-Math.floor(j/3)*200,.35+j%3*.12);dawnClouds(root);
 return gardenResult(b,V(4,13,45),V(-35,8,-75),h,1700,'#bccfd1',1.07,12);
}
function grove(b:Atelier):BuiltScene{
 const root=b.root,h=(x:number,z:number)=>.15+fbm(x*.022,z*.022)*.4,stone=surface('stone_floor','#d2c6a3',.8),wood=surface('bark_brown_02','#b29a70',1),terracotta=matte('#a06d4b');
 terrain(root,2600,2900,-700,h,['#85875b','#a5a77e','#a4a083']);pathway(root,stone,h,170,-420,9,z=>Math.sin(z*.012)*7-4);
 ancientTree(root,-26,.3,20).scale.setScalar(.95);ancientTree(root,-65,.3,-93).scale.setScalar(.85);const rnd=seeded(731),trees=[];
 for(let i=0;i<1400;i++){const x=(rnd()-.5)*1600,z=350-rnd()*1900;if(Math.abs(x)<42||x>10&&x<105&&z>-130&&z<90)continue;trees.push({x,y:h(x,z),z,s:2.3+rnd()*3.2});}woodland(root,trees);
 // A low, open timber hall with worn steps, rafters and individually shaped tiles.
 const hall=new T.Group();hall.position.set(40,.3,0);root.add(hall);block(hall,stone,0,.6,0,42,1.2,34,.15);block(hall,stone,0,1.28,0,41,.18,33,.08);
 for(const x of [-18,-9,0,9,18])for(const z of [-14,14]){put(hall,new T.CylinderGeometry(.5,.7,12,16),wood,x,7.3,z);put(hall,new T.CylinderGeometry(.9,1,1.1,16),stone,x,1.9,z);block(hall,wood,x,12.7,0,.7,.8,32,.05);}
 for(const z of [-14,14])block(hall,wood,0,13,z,42,.75,.6,.05);
 const tile=new T.CylinderGeometry(.45,.45,1.7,10,1,true,0,Math.PI),roof=terracotta;roof.side=T.DoubleSide;
 for(const sign of [-1,1])for(let row=0;row<14;row++)for(let col=0;col<49;col++){const z=sign*(row*1.28+.4),y=19-row*.4,o=put(hall,tile.clone(),roof,(col-24)*.88,y,z);o.rotation.set(Math.PI/2+sign*.28,0,0);}
 for(let j=0;j<5;j++)block(hall,stone,0,.13+j*.24,22-j*.9,15,.25,1.0,.08);
 const mat=new T.MeshStandardMaterial({color:'#c0ab74',roughness:1});block(hall,mat,0,1.46,5,6,.1,4,.02);
 for(let k=0;k<60;k++)block(hall,wood,-2.9+k*.1,1.52,5,.018,.018,3.9,0);
 const bowl=new T.LatheGeometry([new T.Vector2(.0,0),new T.Vector2(.6,.05),new T.Vector2(.95,.4),new T.Vector2(1,.9),new T.Vector2(.9,.93),new T.Vector2(.82,.44),new T.Vector2(.45,.2),new T.Vector2(0,.2)],40);put(hall,bowl,metal('#514c37'),13,1.43,12);
 const robe=cloth(hall,12,1.6,10,5,3,matte('#a76e21'));robe.rotation.z=.04;
 const basin=new T.LatheGeometry([new T.Vector2(0,0),new T.Vector2(1.4,0),new T.Vector2(2,1.5),new T.Vector2(1.75,1.5),new T.Vector2(1.3,.4),new T.Vector2(0,.4)],48);put(root,basin,stone,47,.3,31);b.waters.push(water(root,2.4,2.4,47,1.35,31,'#677d72',true));
 for(let i=0;i<4;i++){const x=45+i%2*55,z=-80-Math.floor(i/2)*60;settlement(b,x,z,h,.85,false);}
 grasses(root,[-70,100,-120,170],h,(x,z)=>Math.abs(x-(Math.sin(z*.012)*7-4))<7||x>15&&x<68&&Math.abs(z)<30);
 flowerBed(root,900,[-70,100,-120,170],h,(x,z)=>Math.abs(x-(Math.sin(z*.012)*7-4))<8||x>15&&x<68&&Math.abs(z)<30);dawnClouds(root);
 const ground=(x:number,z:number)=>x>19&&x<61&&Math.abs(z)<17?1.7:x>32.5&&x<47.5&&z>=17&&z<=22.6?.3+Math.max(0,Math.floor((22.6-z)/.9))*.24:h(x,z);
 return gardenResult(b,V(0,5.2,72),V(18,6,-15),ground,1200,'#bacbd0',1.02,8);
}
function gardenResult(b:Atelier,eye:T.Vector3,target:T.Vector3,ground:(x:number,z:number)=>number,extent:number,sky:string,exposure:number,speed:number):BuiltScene{
 const portrait=matchMedia('(max-width:620px)').matches;if(portrait){eye.z+=60;eye.y+=5;}
 return{root:b.finish(),anchors:[],eye,target,extent,sky,exposure,stars:false,water:b.waters,fogDensity:.00017,groundHeight:ground,walkStart:V(eye.x,ground(eye.x,eye.z)+2.1,eye.z),walkHeading:0,travelSpeed:speed,ready:landscapeMaterialsReady(),lighting:{sun:[-550,750,-400],target:[0,10,0],color:'#ffedcf',intensity:3.1,ambient:.95,shadowSpan:190,environment:'/atlas-materials/clouded-dawn.hdr',rotation:3.4}};
}
function celestial(b:Atelier,pure:boolean):BuiltScene{
 const root=b.root,gold=metal(pure?'#d5b96e':'#d8bd83'),gem=new T.MeshPhysicalMaterial({color:'#b5dce9',metalness:.38,roughness:.18,clearcoat:.8}),floor=surface('stone_floor',pure?'#d1b670':'#d1d0bd',.22);floor.map=null;floor.roughnessMap=null;floor.color.set(pure?'#e3b748':'#e8d5a2');floor.metalness=pure?.78:.5;floor.roughness=.23;floor.normalScale.set(.14,.14);floor.emissive.set('#e1b646');floor.emissiveIntensity=pure?.08:.03;gold.color.set(pure?'#e6ad37':'#dfbf72');gold.roughness=.2;
 // Continuous ground surrounds the pools: there are no disconnected floating bases.
 const cx=pure?0:85,cz=pure?-35:-20,w=pure?125:85,d=pure?115:75;
 const extraPools=pure?[[-330,-520,100,140],[330,-520,100,140],[-600,-1050,125,160],[600,-1050,125,160]]:[];
 const shape=new T.Shape();shape.moveTo(-5000,-2000);shape.lineTo(5000,-2000);shape.lineTo(5000,6500);shape.lineTo(-5000,6500);shape.closePath();
 for(const [px,pz,pw,pd] of [[cx,cz,w,d],...extraPools]){const hole=new T.Path();hole.moveTo(px-pw/2,-pz-pd/2);hole.lineTo(px-pw/2,-pz+pd/2);hole.lineTo(px+pw/2,-pz+pd/2);hole.lineTo(px+pw/2,-pz-pd/2);hole.closePath();shape.holes.push(hole);}const land=new T.ShapeGeometry(shape);land.rotateX(-Math.PI/2);put(root,land,floor);
 for(const [px,pz,pw,pd] of extraPools)jewelPool(root,px,pz,pw,pd,gold,gem,b.waters,false);
 if(pure)buildPurelandCity(root);
 jewelPool(root,cx,cz,w,d,gold,gem,b.waters,true,pure);
 if(pure){jewelPavilion(root,-115,0,20,1.9,'#e6b640');jewelPavilion(root,125,0,-125,2.5,'#edbf4d');jewelPavilion(root,-180,0,-350,4.8,'#e6b640');}
 else{
  jewelPavilion(root,-20,0,-150,4.4);blossomTree(root,-155,0,-180,2.8);for(let i=0;i<32;i++){const side=i<16?-1:1,j=i%16;block(root,gold,-20+side*(7+j%4*9),6.4,-150+(Math.floor(j/4)-1.5)*12,5,.8,4,.2);}
 }

 if(pure){
  const blue=metal('#5d98bc');for(const [x,z,r] of [[0,92,13],[-100,70,10],[95,72,12],[0,-175,21]]){
   for(const radius of [r,r*.83,r*.55]){const ring=put(root,new T.TorusGeometry(radius,.07,6,100),blue,x,.035,z);ring.rotation.x=Math.PI/2;}
   for(let j=0;j<16;j++){const a=j*TAU/16;const petal=put(root,new T.TorusGeometry(r*.21,.06,5,36),gold,x+Math.cos(a)*r*.55,.055,z+Math.sin(a)*r*.55);petal.rotation.set(Math.PI/2,0,-a);petal.scale.y=.45;}
  }
  for(const [x,z] of [[-78,20],[76,26],[-78,-100],[76,-105]]){const base=new T.Group();base.position.set(x,0,z);root.add(base);for(let j=0;j<4;j++)put(base,new T.CylinderGeometry(2-j*.23,2.2-j*.23,.45,48),gold,0,.2+j*.45,0);put(base,new T.CylinderGeometry(.7,1.3,4,20),gold,0,3.5,0);lotus(base,0,5.5,0,1.5,'#ffe7a1');}
 }
 // Seven successive rows, with gates aligned along the central avenue.

 for(let row=0;row<7;row++){
  const z=-240-row*100;
  for(const sign of [-1,1])ornamentRail(root,V(sign*25,.1,z),V(sign*900,.1,z),gold,gem,true,18);
  const trees=[];for(let i=0;i<24;i++){const x=(i-11.5)*62;if(Math.abs(x)<45)continue;trees.push({x,y:.1,z:z-22,s:4.3+row*.12});}woodland(root,trees,pure);
  // Jewel fruits and blossoms above distant rows, in restrained colors.
  const fruits=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),gem,trees.length*16),o=new T.Object3D();let n=0;for(const t of trees)for(let k=0;k<16;k++){const a=k*2.399;o.position.set(t.x+Math.cos(a)*7,13+k%4*1.5,t.z+Math.sin(a)*7);o.scale.setScalar(.6+k%3*.3);o.updateMatrix();fruits.setMatrixAt(n,o.matrix);fruits.setColorAt(n++,new T.Color(['#b9ddeb','#e4cd7c','#dfb2c1'][row%3]));}root.add(fruits);
  for(const sign of [-1,1])jewelPavilion(root,sign*(200+row%2*130),0,z-48,1.5+row*.08,pure?'#e7bb4d':'#4268a5');
 }
 for(const [x,z,size] of [[-130,70,1.0],[170,20,.85],[-180,-130,1.1]])blossomTree(root,x,0,z,size,pure?['#b9dcf2','#edca7f','#fff4df']:undefined);
 for(let j=0;j<(pure?3:7);j++)for(const side of [-1,1]){const z=110-j*18;ornamentRail(root,V(side*14,.1,z),V(side*14,.1,z-15),gold,gem,true,5);}
 if(pure){const rnd=seeded(86),o=new T.Object3D(),flowers=new T.InstancedMesh(new T.SphereGeometry(.16,5,3),matte('#fff2d4'),450);for(let i=0;i<450;i++){o.position.set((rnd()-.5)*350,7+rnd()*65,150-rnd()*400);o.scale.set(.9,.35,.6);o.updateMatrix();flowers.setMatrixAt(i,o.matrix);}root.add(flowers);}
 dawnClouds(root);
 const buildings=pure?[[-115,20,1.9],[125,-125,2.5],[-180,-350,4.8]]:[[-20,-150,4.4]];
 const ground=(x:number,z:number)=>{for(const [bx,bz,scale] of buildings){const xx=(x-bx)/scale,zz=(z-bz)/scale;if(Math.abs(xx)<11.5&&Math.abs(zz)<8)return 1.4*scale;if(Math.abs(xx)<4.5&&zz>8&&zz<12.6)return (.27+Math.max(0,Math.floor((12.6-zz)/.9))*.23)*scale;}return Math.abs(x-cx)<w/2&&Math.abs(z-cz)<d/2?-.45:0;};
 const result=gardenResult(b,pure?V(-33,28,105):V(-8,30,160),pure?V(0,26,-280):V(-12,28,-160),ground,2100,pure?'#c2d7e4':'#becfdc',pure?1.03:1.03,16);
 if(pure){result.stars=false;result.lighting={...result.lighting!,sun:[-450,1100,280],target:[0,5,-45],color:'#fff0ce',intensity:4.1,ambient:.9,shadowSpan:260,clearGoldSky:true,bloom:.34};result.sky='#a8cde5';result.fogDensity=.000085;result.extent=3000;result.eye.set(0,60,400);result.target.set(0,40,-280);if(matchMedia('(max-width:620px)').matches){result.eye.set(0,110,500);result.target.set(0,100,-280);}return populatePureland(result);}return result;
}
export function buildDetailedWorld(s:AtlasScene,b:Atelier):BuiltScene|undefined{
 if(s.id==='apara'||s.id==='purva')return mainland(b,s.id);
 if(s.id==='uttara')return north(b);
 if(s.id==='jetavana')return grove(b);
 if(s.id==='trayastrimsa')return buildReferenceHeaven(b,{pavilion:jewelPavilion,rail:ornamentRail,pool:jewelPool});
 if(s.id==='sukhavati')return celestial(b,true);
 return undefined;
}
