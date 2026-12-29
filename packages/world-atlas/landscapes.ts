import * as T from 'three';
import type {Atelier,Anchor,BuiltScene} from './models';
import type {AtlasScene} from './data';
import {TAU,fbm,noise,heightField,mountainGeometry,mineralMaterial,forest,sky,cloudBanks,waterSurface} from './scenery';
import {buildJambudvipa} from './jambudvipa';

function terrain(b:Atelier,w:number,d:number,n:number,h:(x:number,z:number)=>number,palette:[string,string,string]){
 const g=heightField(w,d,n,h,palette),m=mineralMaterial('#ffffff',.02,.55);m.vertexColors=true;const mesh=b.mesh(g,m);mesh.receiveShadow=true;return mesh;
}
function ridge(b:Atelier,x:number,z:number,r:number,h:number,color:string,seed=0){const mesh=b.mesh(mountainGeometry(r,h,seed,48),mineralMaterial(color,.08,.5),[x,-5,z]);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;}

function stoneTerrace(b:Atelier,x:number,z:number,y:number,scale=1){
 const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(scale);b.root.add(g);
 for(let i=0;i<4;i++)b.box('#9f8b6b',[0,-.9-i*.65,0],[32+i*1.8,1.1,24+i*1.8],g);
 // Stone joints, stair treads and open balustrades give nearby objects human scale.
 for(let i=0;i<14;i++)b.box(i%2?'#aa9678':'#b5a080',[0,-i*.36,13+i*.52],[6,.42,.58],g);
 for(const x0 of [-15,15])for(let i=0;i<9;i++){
  const z0=-11+i*2.75;b.box('#b8a385',[x0,1.3,z0],[.7,2.6,.7],g);b.box('#d2b991',[x0,2.72,z0],[1.1,.28,1.1],g);
  for(const y0 of [.75,1.75])b.box('#a58c6a',[x0,y0,z0+1.2],[.28,.28,2.5],g);
  b.sphere('#9b8262',[x0,1.25,z0],[.5,.46,.52],g,2);
 }
 return g;
}
function ornateStupa(b:Atelier,x:number,z:number,y:number,scale=1){
 const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(scale);b.root.add(g);
 for(let i=0;i<4;i++)b.cylinder(i%2?'#c1ad87':'#9c8869',[0,i*.37,0],8-i*.6,.48,8-i*.6,g,64);
 const dome=b.mesh(new T.SphereGeometry(5.6,64,32,0,TAU,0,Math.PI/2),mineralMaterial('#bba57b',.06,2),[0,1.5,0],undefined,g);dome.castShadow=true;
 for(let i=0;i<7;i++)b.ring('#9b855e',[0,1.5+i*.38,0],Math.sqrt(Math.max(0,5.6**2-(i*.38)**2)),.055,g);
 b.box('#bca37c',[0,7.4,0],[2.1,.8,2.1],g);b.cylinder('#9c895f',[0,9.5,0],.16,4.3,.12,g,12);
 for(let i=0;i<3;i++){const r=2.1-i*.48;b.cylinder('#bca777',[0,8.5+i*1.15,0],r,.18,r*.93,g,48);b.cylinder('#aa8e5b',[0,8.65+i*1.15,0],r*.9,.32,r*.55,g,48);}
 b.sphere('#d1b77c',[0,12,0],[.38,.55,.38],g,2);
 for(let j=0;j<32;j++){const a=j*TAU/32;b.box('#a18d6c',[Math.cos(a)*7.5,2.1,Math.sin(a)*7.5],[.3,1.5,.3],g);}
 for(const yy of [1.8,2.5])b.ring('#ad9876',[0,yy,0],7.5,.12,g);
 return g;
}
function village(b:Atelier,x:number,z:number,h:(x:number,z:number)=>number,count=16){
 for(let i=0;i<count;i++){
  const xx=x+(i%4-1.5)*8+(b.random()-.5)*2,zz=z+(Math.floor(i/4)-1.5)*9,yy=h(xx,zz),g=new T.Group();g.position.set(xx,yy,zz);g.rotation.y=(b.random()-.5)*.2;b.root.add(g);
  const tall=2+b.random()*2;b.box('#a58f6e',[0,tall/2,0],[5,tall,5],g);b.box('#d0b793',[0,tall+.2,0],[5.4,.4,5.4],g);
  b.box('#4a5145',[0,1.05,2.52],[.9,2.1,.04],g);for(const xx0 of [-1.6,1.6])b.box('#51584c',[xx0,tall*.6,2.53],[.65,.8,.04],g);
  for(const xx0 of [-2.4,2.4])b.box('#b49c74',[xx0,tall+.45,0],[.2,.5,5],g);
 }
}

export function buildLandscape(s:AtlasScene,b:Atelier):BuiltScene|undefined{
 if(s.id==='jambudvipa')return buildJambudvipa(b);
 const isLand=s.model==='continent';
 const isDark=['iron','hell','ice','wilderness'].includes(s.model);
 if(!isLand&&!isDark)return undefined;
 return isLand?humanWorld(s,b):ironWorld(s,b);
}

function humanWorld(s:AtlasScene,b:Atelier):BuiltScene{
 const seed=s.seed*.0001;
 const river=(z:number)=>Math.sin(z*.004+seed)*82+Math.sin(z*.009)*25;
 const height=(x:number,z:number)=>{
  const distance=Math.abs(x-river(z));const bank=T.MathUtils.smoothstep(distance,19,68);
  const hills=(fbm(x*.004+seed,z*.004)*42+fbm(x*.016,z*.016)*12)*bank-3;
  const far=Math.max(0,Math.abs(x)-630)*.2+Math.max(0,-z-510)*.24;
  return hills+far*(.55+fbm(x*.012,z*.009))*bank;
 };
 terrain(b,2400,2400,190,height,['#344a2c','#71804b','#8d8772']);waterSurface(b.root,1700,0,'#497d82');
 for(let i=0;i<14;i++){
  const x=(i-6.5)*168,z=-880-b.random()*240,r=150+b.random()*90,h=220+b.random()*210;
  const mesh=ridge(b,x,z,r,h,i%3?'#637b85':'#788a91',s.seed+i*37);
  const p=mesh.geometry.getAttribute('position'),colors=[];for(let j=0;j<p.count;j++){const c=new T.Color('#6c7b80').lerp(new T.Color('#e0e6e3'),T.MathUtils.smoothstep(p.getY(j),h*.42,h*.65));colors.push(c.r,c.g,c.b);}mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));(mesh.material as T.MeshStandardMaterial).color.set('#ffffff');(mesh.material as T.MeshStandardMaterial).vertexColors=true;
 }
 const trees=[];for(let i=0;i<2850;i++){
  const x=(b.random()-.5)*1700,z=(b.random()-.5)*1600,y=height(x,z);if(y<2||Math.abs(x-river(z))<45||Math.hypot(x+91,z-190)<40||Math.hypot(x-83,z-135)<38)continue;
  trees.push({x,y,z,size:1.3+b.random()*2.8});
 }forest(b.root,trees,s.seed);
 for(const [x,z] of [[-140,-170],[160,-320],[-270,170],[290,30],[-340,-430],[90,-600]])village(b,x,z,height,12);
 const terrace=stoneTerrace(b,83,135,height(83,135)+4,1.45);ornateStupa(b,84,126,height(83,135)+4,1.15);
 b.tree(-91,190,6,false).position.y=height(-91,190);
 for(let i=0;i<7;i++){let x=-145+i*13,z=88-i*8;const g=stoneTerrace(b,x,z,height(x,z),.19);g.rotation.y=.3;}
 const atmosphere=sky(b.root,'day');cloudBanks(b.root,22,900,150,'#dfdfd3',s.seed);
 // Distant summit clouds remain behind the accessible terrain.
 cloudBanks(b.root,12,1100,340,'#e8ded1',s.seed+2);
 return{root:b.finish(),anchors:[],target:new T.Vector3(0,30,-250),eye:new T.Vector3(0,78,300),extent:1050,sky:'#8ba0a5',water:[atmosphere],stars:false,fogDensity:.00062,exposure:1.08,groundHeight:(x,z)=>Math.max(.4,height(x,z)),walkStart:new T.Vector3(-52,Math.max(.4,height(-52,175))+2.1,175),walkHeading:.1,travelSpeed:22};
}

function ironWorld(s:AtlasScene,b:Atelier):BuiltScene{
 const ice=s.model==='ice',wild=s.model==='wilderness';
 const height=(x:number,z:number)=>{
  const bend=Math.sin(z*.004)*47,dist=Math.abs(x-bend),rise=T.MathUtils.smoothstep(dist,55,340);
  return 3+fbm(x*.022,z*.022)*9+rise*(135+fbm(x*.006+4,z*.006)*210)+(1-Math.abs(fbm(x*.014,z*.014)*2-1))*rise*50;
 };
 terrain(b,2200,2600,180,height,ice?['#4e6b7a','#a3bbc0','#b9c7cc']:wild?['#615744','#8e7b58','#77715b']:['#1f2b31','#46525b','#70685f']);
 for(let i=0;i<12;i++){const z=-190-i*95,x=(i%2?1:-1)*(215+b.random()*150);ridge(b,x,z,180,150+b.random()*210,ice?'#9aaeb6':'#38414e',s.seed+i*7);}
 const gate=new T.Group();gate.position.set(0,height(0,-250),-250);b.root.add(gate);
 const stone=ice?'#829fa9':'#4d5054';
 for(const sign of [-1,1]){
  b.box(stone,[sign*25,21,0],[22,42,13],gate);b.box(stone,[sign*52,15,-3],[32,30,10],gate);
  for(let j=0;j<6;j++){b.box('#5b5a55',[sign*(16+j*6),40-j*2.5,0],[3,5,15],gate);}
  for(let j=0;j<8;j++)b.box('#555854',[sign*25,3+j*5,7],[22,.3,.35],gate);
 }
 b.box(stone,[0,40,0],[29,8,15],gate);b.box(ice?'#324c5d':'#141d25',[0,18,-1],[28,36,3],gate);
 for(let i=-6;i<=6;i++)b.box('#504b43',[i*2,18,1],[.35,35,.7],gate);
 for(let j=0;j<6;j++)b.box('#776a50',[0,4+j*6,1.4],[25,.45,.3],gate);
 b.box('#696050',[0,45,0],[32,2,16],gate);
 const path=new T.CatmullRomCurve3(Array.from({length:28},(_,i)=>{const z=180-i*16,x=Math.sin(z*.014)*21;return new T.Vector3(x,height(x,z)+.2,z);}));
 for(let i=0;i<125;i++){const p=path.getPoint(i/124);const slab=b.box(ice?'#acbbc0':'#74716a',p.toArray(),[6,.24,3.3]);slab.rotation.y=Math.sin(i*.07)*.25;}
 for(let i=0;i<24;i++){
  const z=140-i*18,x=Math.sin(z*.014)*21+(i%2?5:-5),y=height(x,z);b.cylinder('#6d6355',[x,y+1.4,z],.32,2.8,.25,b.root,8);
  b.box('#777164',[x,y+3,z],[1,.3,1]);const ember=b.sphere(ice?'#b6d2db':'#edb676',[x,y+2.7,z],[.28,.44,.28]);(ember.material as T.MeshStandardMaterial).emissive.set(ice?'#7cabbc':'#d67e32');(ember.material as T.MeshStandardMaterial).emissiveIntensity=.8;
 }
 if(!ice&&!wild){
  for(let i=0;i<16;i++){
   const z=-120-i*65,x=(i%2?1:-1)*(110+b.random()*160),y=height(x,z)+.15;
   const fissure=new T.Mesh(new T.PlaneGeometry(1.2+b.random()*2,18+b.random()*20),new T.MeshBasicMaterial({color:'#b2613e',transparent:true,opacity:.7}));fissure.rotation.x=-Math.PI/2;fissure.rotation.z=b.random();fissure.position.set(x,y,z);b.root.add(fissure);
  }
  const positions=[];for(let i=0;i<180;i++)positions.push((b.random()-.5)*600,25+b.random()*130,-b.random()*800);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));b.root.add(new T.Points(g,new T.PointsMaterial({color:'#c28763',size:1.2,transparent:true,opacity:.55})));
 }
 const atmosphere=sky(b.root,ice?'ice':'storm');cloudBanks(b.root,30,900,170,ice?'#c4d7d9':'#677a8b',s.seed);
 return{root:b.finish(),anchors:[],target:new T.Vector3(0,50,-290),eye:new T.Vector3(48,53,190),extent:1050,sky:ice?'#7d96a6':'#253343',water:[atmosphere],stars:false,fogDensity:ice?.0009:.0011,exposure:ice?1.12:1.22,groundHeight:height,walkStart:new T.Vector3(12,height(12,130)+2.1,130),walkHeading:0,travelSpeed:20};
}

function mountainRing(b:Atelier,radius:number,width:number,height:number,seed:number,color:string){
 const segments=384,bands=14,vertices=[],colors=[],indices=[],c0=new T.Color(color),c1=new T.Color('#8a805d');
 for(let j=0;j<=segments;j++)for(let k=0;k<=bands;k++){
  const a=j/segments*TAU,t=k/bands*2-1;const r=radius+t*width+(noise(Math.cos(a)*6+seed,Math.sin(a)*6)-.5)*width*.4;
  const ridges=.3+fbm(Math.cos(a)*18+seed,Math.sin(a)*18)*1.15;
  const y=Math.pow(Math.max(0,1-Math.abs(t)),.65)*height*ridges*(.64+.45*noise(j*.18,k*.7));
  vertices.push(Math.cos(a)*r,y,Math.sin(a)*r);const c=c0.clone().lerp(c1,noise(j*.4,k*.4)*.35);colors.push(c.r,c.g,c.b);
 }
 for(let j=0;j<segments;j++)for(let k=0;k<bands;k++){const a=j*(bands+1)+k;indices.push(a,a+bands+1,a+1,a+1,a+bands+1,a+bands+2);}
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(indices);geom.computeVertexNormals();
 const mat=mineralMaterial('#ffffff',.28,.3);mat.vertexColors=true;const m=b.mesh(geom,mat);m.castShadow=true;m.receiveShadow=true;
}
function sumeruCliff(b:Atelier){
 const segments=192,levels=120,positions=[],colors=[],indices=[];
 const rock=[new T.Color('#b2a46d'),new T.Color('#8598a2'),new T.Color('#3d5c7e'),new T.Color('#758b85')];
 for(let j=0;j<=levels;j++)for(let i=0;i<=segments;i++){
  const t=j/levels,y=t*320,a=i/segments*TAU;
  const shape=72-27*Math.sin(t*Math.PI)+t*14;
  const square=1/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
  const ridges=(fbm(Math.cos(a)*13+y*.009,Math.sin(a)*13+t*3)-.5)*12;
  const stratum=Math.sin(y*.18+Math.sin(a*7))*1.5+Math.sin(a*39+t*5)*1.6;
  const r=(shape+ridges+stratum)*(.72+square*.28);
  positions.push(Math.cos(a)*r,y,Math.sin(a)*r);
  const side=Math.floor(((a+Math.PI/4)%TAU)/(Math.PI/2));const c=rock[side].clone().multiplyScalar(.64+.5*fbm(a*9,t*18));colors.push(c.r,c.g,c.b);
 }
 for(let j=0;j<levels;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i;indices.push(a,a+segments+1,a+1,a+1,a+segments+1,a+segments+2);}
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(indices);geom.computeVertexNormals();
 const mat=mineralMaterial('#ffffff',.25,.45);mat.vertexColors=true;const cliff=b.mesh(geom,mat);cliff.castShadow=true;cliff.receiveShadow=true;
 const summit=new T.Group();summit.position.y=320;b.root.add(summit);b.cylinder('#a69a75',[0,0,0],86,3,86,summit,96);
 b.palace(0,-12,4.5,4,'#dcc18b',summit);
 for(let j=0;j<3;j++)for(let i=0;i<20;i++){const a=i*TAU/20+j*.15,r=35+j*19;b.palace(Math.cos(a)*r,Math.sin(a)*r,.85+j*.15,2+(i%3===0?1:0),'#c7b88c',summit);}
 const trees=[];for(let i=0;i<140;i++){const a=b.random()*TAU,r=33+b.random()*45;trees.push({x:Math.cos(a)*r,y:320,z:Math.sin(a)*r,size:1+b.random()});}forest(b.root,trees,773,true);
 for(let j=0;j<4;j++){
  const g=new T.Group(),a=j*Math.PI/2;g.position.set(Math.cos(a)*73,130,Math.sin(a)*73);g.rotation.y=-a;b.root.add(g);b.cylinder('#8e9a86',[0,-1,0],13,3,13,g,32);b.palace(0,0,2,2,'#c6c5a0',g);
 }
 // Thin cascading veils, deliberately restrained so the cliff relief remains legible.
 for(let j=0;j<8;j++){
  const a=j*TAU/8+.2,r=76,g=new T.PlaneGeometry(1.8,110,1,30);const p=g.getAttribute('position');for(let k=0;k<p.count;k++)p.setZ(k,Math.sin(p.getY(k)*.06+j)*2);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:'#b8d3d8',transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false}));m.position.set(Math.cos(a)*r,243,Math.sin(a)*r);m.rotation.y=-a+Math.PI/2;b.root.add(m);
 }
}

export function buildGrandWorld(b:Atelier,withAnchors=true,foundation=false):BuiltScene{
 waterSurface(b.root,545,-1,'#285360');sumeruCliff(b);
 for(let i=0;i<7;i++)mountainRing(b,119+i*29,10-i*.42,27-i*2,17+i*19,i%2?'#b29d61':'#ae9d70');
 mountainRing(b,530,28,63,87,'#435461');
 const landCenters:[[number,number],[number,number],[number,number],[number,number]]=[[0,415],[-415,0],[0,-415],[415,0]];
 for(let j=0;j<4;j++){
  const [cx,cz]=landCenters[j];const localHeight=(x:number,z:number)=>{
   const d=Math.hypot(x/95,z/79);return Math.max(-2,(1-T.MathUtils.smoothstep(d,.58,1))*18*fbm(x*.032+j*17,z*.032)*2-2);
  };
  const g=heightField(210,180,64,localHeight,['#3d573c','#6f8059','#9c9275']);const mat=mineralMaterial('#ffffff',.03,.7);mat.vertexColors=true;b.mesh(g,mat,[cx,0,cz]);
  const trees=[];for(let i=0;i<150;i++){const x=(b.random()-.5)*170,z=(b.random()-.5)*140,y=localHeight(x,z);if(y>1)trees.push({x:cx+x,y,z:cz+z,size:.6+b.random()*.8});}forest(b.root,trees,j*27);
  ornateStupa(b,cx-16,cz+12,Math.max(1,localHeight(-16,12)),.55);
 }
 // These are navigational branches in the overview, not measured locations of other Buddha lands.
 const skyPalace=new T.Group();skyPalace.position.set(140,470,-150);b.root.add(skyPalace);b.palace(0,0,3,3,'#c6c3b0',skyPalace);cloudBanks(skyPalace,5,75,-4,'#b8c7d3');
 const gold=mineralMaterial('#8c7850',.35,.2);b.mesh(new T.CylinderGeometry(544,544,26,160,12),gold,[0,-16,0]);
 const blue=mineralMaterial('#214757',.28,.13);b.mesh(new T.CylinderGeometry(543,543,45,160,10),blue,[0,-51,0]);
 const wind=new T.MeshStandardMaterial({color:'#445968',roughness:.9,transparent:true,opacity:.45,depthWrite:false});b.mesh(new T.CylinderGeometry(543,550,85,160,10),wind,[0,-115,0]);
 for(let j=0;j<10;j++)b.ring('#69838b',[0,-78-j*8,0],545+Math.sin(j)*2,.16);
 const atmosphere=sky(b.root,'cosmic');cloudBanks(b.root,26,320,55,'#a5b9be',31);cloudBanks(b.root,14,170,225,'#c2c5bf',91);cloudBanks(b.root,18,700,-95,'#536b80',37);
 const anchors:Anchor[]=withAnchors?[
  {id:'sumeru',at:new T.Vector3(0,190,90)},{id:'trayastrimsa',at:new T.Vector3(0,365,0)},
  {id:'jambudvipa',at:new T.Vector3(0,32,412)},{id:'purva',at:new T.Vector3(412,25,0)},{id:'apara',at:new T.Vector3(-412,25,0)},{id:'uttara',at:new T.Vector3(0,28,-412)},
  {id:'jetavana',at:new T.Vector3(-51,28,442)},{id:'vulture-peak',at:new T.Vector3(50,30,390)},
  {id:'seven-ranges',at:new T.Vector3(-200,22,100)},{id:'iron-ring',at:new T.Vector3(394,50,365)},{id:'tushita',at:new T.Vector3(140,505,-150)},
  {id:'gold-wheel',at:new T.Vector3(370,-9,390)},{id:'water-wheel',at:new T.Vector3(390,-49,385)},{id:'wind-wheel',at:new T.Vector3(410,-110,375)}
 ]:[];
 return{root:b.finish(),anchors,target:new T.Vector3(0,foundation?30:110,0),eye:new T.Vector3(foundation?950:760,foundation?390:540,foundation?1150:1100),extent:1600,sky:'#132431',water:[atmosphere],stars:false,fogDensity:.00026,exposure:1.15,walkStart:new T.Vector3(0,18,440),travelSpeed:35,level:0};
}
