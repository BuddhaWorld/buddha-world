import * as T from 'three';
import {tube} from './jambudvipa';
import {TAU} from './scenery';
import {avenueRail,bridgeApproach} from './heaven-layout.ts';

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const up=V(0,1,0);
const unitBox=new T.BoxGeometry();
const round=new T.CylinderGeometry(1,1,1,16);
const cut=new T.OctahedronGeometry();
function cutGlass(){
 const rings=[[-1,.01],[-.52,.57],[.04,1],[.64,.64],[1,.01]];
 const positions:number[]=[],uv:number[]=[],indices:number[]=[];
 for(let i=0;i<rings.length;i++)for(let j=0;j<=7;j++){
  const a=TAU*j/7+(i%2)*.27,[y,w]=rings[i];
  positions.push(Math.cos(a)*w,y,Math.sin(a)*w);
  uv.push(.26+j*.039,.009+(y+1)*.115);
  if(i*j>0){const k=i*8+j;indices.push(k-9,k-1,k,k-9,k,k-8);}
 }
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 shape.setIndex(indices);shape.computeVertexNormals();return shape;
}
const dropShape=cutGlass();
const rosette=new T.SphereGeometry(1,8,5);

export function part(root:T.Object3D,geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,w=1,h=1,d=1){
 const object=new T.Mesh(geo,mat);
 object.position.set(x,y,z);object.scale.set(w,h,d);
 root.add(object);
 return object;
}

function bandUV(geo:T.BufferGeometry,row:number) {
 const uv=geo.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setXY(i,.006+.988*uv.getX(i),.75-.25*row+.005+.24*uv.getY(i));
 return geo;
}
export function frame(root:T.Object3D,x:number,y:number,z:number,rotation=0,scale=1){
 const g=new T.Group();g.position.set(x,y,z);g.rotation.y=rotation;g.scale.setScalar(scale);root.add(g);return g;
}

// Batch small facets and beads separately. The position is local to a moulding,
// which can itself be on any rotated face of a pavilion.
class Beads {
 private batches=new Map<T.Material,{geo:T.BufferGeometry,transforms:T.Matrix4[]}>();
 add(root:T.Object3D,mat:T.Material,x:number,y:number,z:number,r:number,h:number,d:number,geo:T.BufferGeometry=dropShape,lean=0){
  let batch=this.batches.get(mat);
  if(!batch){batch={geo,transforms:[]};this.batches.set(mat,batch);}
  root.updateWorldMatrix(true,false);
  const local=new T.Matrix4().makeRotationZ(lean).scale(V(r,h,d)).setPosition(x,y,z);
  batch.transforms.push(local.premultiply(root.matrixWorld));
 }
 finish(root:T.Group){
  for(const [m,b] of this.batches){
   const gems=new T.InstancedMesh(b.geo,m,b.transforms.length);
   b.transforms.forEach((matrix,i)=>gems.setMatrixAt(i,matrix));
   gems.name='宝石与璎珞';gems.receiveShadow=true;root.add(gems);
  }
  this.batches.clear();
 }
}

export class Enamel {
 readonly gold=new T.MeshStandardMaterial({color:'#e58b23',metalness:.84,roughness:.21,emissive:'#954004',emissiveIntensity:.09});
 readonly stone=new T.MeshStandardMaterial({color:'#d4cfde',metalness:.06,roughness:.31});
 readonly pearl=new T.MeshStandardMaterial({color:'#fff4e4',roughness:.21,metalness:.23,emissive:'#ffece4',emissiveIntensity:.4});
 readonly jewels=['#15b7c0','#ff7999','#206bd9','#f5ecfe'].map(color=>new T.MeshPhysicalMaterial({
  color,metalness:.24,roughness:.14,clearcoat:.92,emissive:color,emissiveIntensity:.24,flatShading:true
 }));
 readonly lamp=new T.MeshStandardMaterial({color:'#fff4bf',emissive:'#ffc573',emissiveIntensity:2.8,roughness:.17});
 readonly trim:T.MeshStandardMaterial;
 readonly enamel:T.BoxGeometry[]=[];
 readonly column: T.BufferGeometry;
 readonly band:T.BufferGeometry;
 readonly beads=new Beads();

 constructor(map:T.Texture) {
  this.trim=new T.MeshStandardMaterial({map,metalness:.25,roughness:.34,emissiveMap:map,emissive:'#fffcff',emissiveIntensity:.12});
  // Silversmithing catches thin highlights along polished profiles. Darker
  // lower facets and a warm reflected rim keep gold legible in full daylight.
  this.gold.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 R=reflect(-normalize(vViewPosition),normal);
    float band=.5+.5*sin(9.*R.y+2.5*R.x);
    float highlight=pow(band,10.);
    outgoingLight=outgoingLight*vec3(.85,.62,.45)*(.46+.55*band)
      +vec3(.97,.52,.108)*(.12+.16*band+highlight*1.16);
    #include <opaque_fragment>
   `);
  };
  for(const glass of this.jewels){
   glass.map=map;glass.side=T.DoubleSide;
   glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 R=reflect(-normalize(vViewPosition),normal);
     float glint=pow(abs(sin(6.4*R.z+3.2*R.x-2.*R.y)),12.);
     float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
     outgoingLight=outgoingLight*(.64+.7*abs(R.y))+
       (vec3(1.3,1.12,.96)*glint+vec3(1.21,.92,.76)*rim)*(.32+diffuseColor.rgb);
     #include <opaque_fragment>
    `);
   };
  }
  for(let i=0;i<4;i++)this.enamel.push(bandUV(new T.BoxGeometry(),i) as T.BoxGeometry);
  this.column=bandUV(new T.CylinderGeometry(.92,1,1,24,1,true),3);
  const uv=this.column.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.35+.23);
  this.band=bandUV(new T.CylinderGeometry(1,1,1,20,1,true),2);
 }
 box(g:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
  return part(g,unitBox,m,x,y,z,w,h,d);
 }
 panel(g:T.Object3D,row:number,x:number,y:number,z:number,w:number,h:number,d=.35){
  return part(g,this.enamel[row],this.trim,x,y,z,w,h,d);
 }
 ring(g:T.Object3D,x:number,y:number,z:number,r:number,h:number){
  return part(g,round,this.gold,x,y,z,r,h,r);
 }
 jewel(g:T.Object3D,x:number,y:number,z:number,r:number,index=0){
  this.beads.add(g,this.jewels[index%4],x,y,z,r,r*1.62,r);
 }
 strand(g:T.Object3D,start:T.Vector3,end:T.Vector3,sag:number,count:number,radius:number,drop=0){
  const point=(t:number)=>start.clone().lerp(end,t).addScaledVector(up,-4*t*(1-t)*sag);
  tube(g,[start,point(.25),point(.5),point(.75),end],radius*.33,radius*.33,this.gold,4,12);
  for(let i=1;i<count;i++){
   const {x,y,z}=point(i/count);
   this.beads.add(g,this.pearl,x,y,z,radius,radius,radius,rosette);
  }
  if(drop>0){
   const {x,y,z}=point(.5);
   this.ring(g,x,y-drop*.38,z,drop*.044,drop*.76);
   this.ring(g,x,y-drop*.68,z,drop*.18,drop*.11);
   this.jewel(g,x,y-drop,z,drop*.227,2);
  }
 }
 shaft(g:T.Object3D,x:number,y:number,z:number,h:number,r:number,ornate=true){
  part(g,this.column,this.trim,x,y+h/2,z,r,h,r);
  if(ornate){
   for(let k=0;k<8;k++){
    const a=k*TAU/8;
    const seam=this.ring(g,x+Math.sin(a)*r*.96,y+h/2,z+Math.cos(a)*r*.96,r*.014,h-r*3.5);
    seam.quaternion.setFromUnitVectors(up,V(-.08*r*Math.sin(a),h,-.08*r*Math.cos(a)).normalize());
   }
  }
  for(const sign of [-1,1]){
   const end=sign>0?y:y+h;
   const at=(t:number)=>end+t*sign*r;
   for(const [offset,w,depth] of [[.15,1.38,.3],[.48,1.25,.2],[1.49,1.18,.22],[1.74,1.1,.09]]){
    this.ring(g,x,at(offset),z,r*w,r*depth);
   }
   part(g,this.band,this.trim,x,at(1),z,r*1.16,r*.92,r*1.16);
   if(!ornate)continue;
   for(let j=0;j<12;j++){
    const a=TAU*j/12;
    this.jewel(g,x+Math.sin(a)*1.17*r,at(1.8),z+Math.cos(a)*1.17*r,r*.235,j);
   }
  }
 }
 // Curved blue drip course. The old three hip roofs and their ribs stay in place.
 eave(g:T.Object3D,width:number,depth:number,base:number,roof:T.Material,scale=1){
  const fascia=frame(g,0,base,depth,0,scale);
  const w=width/scale;
  const bays=Math.max(2,Math.round(w/4.7));
  const lift=(u:number)=>Math.pow(Math.abs(u),5)*1.46;
  const edge=(u:number)=>V(u*w*.5,lift(u),.28+.36*Math.pow(u,4));
  for(let k=0;k<bays;k++){
   const a=edge(k*2/bays-1),b=edge((k+1)*2/bays-1),m=a.clone().lerp(b,.5);
   const bar=frame(fascia,m.x,m.y,m.z);
   bar.rotation.z=Math.atan2(b.y-a.y,b.x-a.x);
   this.panel(bar,0,0,-.54,0,a.distanceTo(b)+.035,1.02,.64);
   this.box(bar,this.gold,0,-1.09,0,a.distanceTo(b)+.05,.112,.72);
   this.box(bar,roof,0,.11,-.5,a.distanceTo(b)+.08,.23,1.68);
   this.box(bar,this.gold,0,.13,.37,a.distanceTo(b)+.08,.2,.18);
   if(k){
    this.ring(fascia,a.x,a.y-.58,a.z+.28,.155,1.27);
    this.jewel(fascia,a.x,a.y-.84,a.z+.45,.19,0);
   }
  }
  for(const side of [-1,1]){
   const x=side*w*.5;
   tube(fascia,[edge(.67*side),edge(.85*side),V(x,1.4,.61),V(x+side*.92,2.53,.95)],.19,.025,this.gold,7,14);
   this.jewel(fascia,x,1.63,.7,.21,1);
  }
 }
 // An additional glazed skin connects the retained hip roofs to the next
 // tier. Build every side from the same corner profile to avoid cracks.
 tiles(g:T.Group,roof:T.Material,detail:boolean){
  for(let i=0;i<4;i++)for(let k=0;k<3;k++){
   const side=frame(g,0,0,0,i*Math.PI/2);
   const w=(i%2?23-6*k:30-8*k)/2,d=(i%2?30-8*k:23-6*k)/2,base=12.22+k*4.5;
   const w1=k===2?1.55:w-(i%2?3:4)-.84,d1=k===2?1.55:d-(i%2?4:3)-.84;
   const cols=detail?32:12,rows=detail?8:4;
   const geo=new T.PlaneGeometry(1,1,cols,rows);
   const p=geo.getAttribute('position'),uv=geo.getAttribute('uv');
   const at=(u:number,t:number)=>V(
    u*T.MathUtils.lerp(w+.12,w1,t),
    base+(k===2?4.12:3.85)*(.72*t+.28*t*t)+Math.pow(Math.abs(u),5)*1.32*(1.-t),
    T.MathUtils.lerp(d+.18,d1,t));
   for(let j=0;j<=rows;j++)for(let a=0;a<=cols;a++){
    const u=a*2/cols-1,t=1-j/rows,point=at(u,t),ix=j*(cols+1)+a;
    p.setXYZ(ix,point.x,point.y,point.z);
    uv.setXY(ix,(u+1)*.5,.16+t*.27);
   }
   geo.computeVertexNormals();part(side,geo,roof,0,0,0);
   if(detail){
    const n=16-4*k;
    for(let j=0;j<=n;j++){
     const u=j*2/n-1,r=(j===0||j===n)?.105:.038;
     tube(side,[0,.24,.56,.83,1].map(t=>at(u,t).addScaledVector(up,.053)),r,r*.73,this.gold,5,8);
    }
   }
   if(!detail){
    // Thin ridge profiles keep the yellow edging visible on the small roofs.
    for(const u of [-1,-.5,0,.5]){
     const a=at(u,0),b=at(u+.5,0);
     const trim=this.box(side,this.gold,(a.x+b.x)/2,(a.y+b.y)/2-.11,a.z,a.distanceTo(b)+.09,.23,.32);
     trim.rotation.z=Math.atan2(b.y-a.y,b.x-a.x);
     const p=a.clone().lerp(at(u,1),.5),delta=at(u,1).sub(a);
     const rib=this.box(side,this.gold,p.x,p.y+.12,p.z,.097,delta.length(),.108);
     rib.quaternion.setFromUnitVectors(up,delta.normalize());
    }
   }
   if(k<2)this.panel(side,0,0,base+3.68,d1,(w1+.05)*2,.52,.14);
  }
 }
 palace(g:T.Group,roof:T.Material){
  this.tiles(g,roof,true);
  const {gold}=this;
  for(let i=0;i<4;i++){
   const side=frame(g,0,0,0,i*Math.PI/2);
   for(let level=0;level<3;level++){
    const width=30-8*level,depth=23-6*level;
    const w=i%2?depth:width,d=i%2?width:depth,y=12.13+level*4.5;
    this.eave(side,w,d/2,y,roof,.91-level*.14);

   }
   const bays=i%2?4:6, span=i%2?20:27,z=i%2?13.5:10;
   for(let j=0;j<=bays;j++){
    const x=(j/bays-.5)*span;
    if(j<bays){
     this.shaft(side,x,.17,z,10.98,.49);
     for(let tier=0;tier<4;tier++){
      const y=10.87-tier*.12;
      this.strand(side,V(x,y,z+.25),V(x+span/bays,y,z+.25),1.06+tier*.49,22,.074,tier===3?.75:0);
     }
    }
    // Gilded arms, brackets and beam ends above the capitals.
    for(let k=0;k<3;k++){
     this.box(side,gold,x,10.12+k*.27,z+k*.11,1.07+k*.45,.21,.82+k*.32);
    }
    this.jewel(side,x,10.42,z+.9,.32);
   }
   this.box(side,gold,0,.2,z,span+1.25,.39,1.34);
  }
  // Keep the original finial in a lotus crown.
  for(const [y,r,h] of [[23.45,2.12,.25],[23.77,1.79,.4],[24.15,1.54,.21],[24.8,1.04,.26],[25.35,.74,.16]]){
   this.ring(g,0,y,0,r,h);
  }
  for(let j=0;j<16;j++){
   const a=TAU*j/16;
   const bud=part(g,cut,gold,Math.cos(a)*1.5,24.47,Math.sin(a)*1.5,.41,1.18,.4);
   bud.rotation.order='YXZ';bud.rotation.y=Math.PI/2-a;bud.rotation.x=.54;
  }
  part(g,new T.CylinderGeometry(.012,.36,2.1,10),gold,0,28.02,0);
  this.jewel(g,0,27,0,.49);
 }

 // The arched spandrels leave the full passage open, including from behind.
 gate(g:T.Group,roof:T.Material,main:boolean){
  const {gold}=this;
  for(const side of [-1,1]){
   const x=20*side;
   this.shaft(g,x,0,0,32,1.56,main);
   this.panel(g,3,x+side*3.25,14,0,3.8,28,3.6);
   for(const sign of [-1,1])this.box(g,gold,x+side*3.25+sign*1.86,14,0,.21,28,3.94);
   this.shaft(g,x+side*5.4,0,0,29,1.03,false);
   for(const y of [.63,3.2,26.5,28.4]){
    this.box(g,gold,x+side*3,y,0,7.9,1.05,5.15);
    this.panel(g,0,x+side*3,y,0,8.1,.84,5.32);
   }
   this.panel(g,1,x+side*3.25,14,1.95,20.5,2.86,.37).rotation.z=Math.PI/2;
   this.panel(g,0,x+side*3.25,24.9,2,3.6,1.02,.53);
   this.jewel(g,x+side*3.25,24.94,2.39,.67,0);
   if(main){
    const wing=frame(g,side*30.5,.1,-1);
    this.panel(wing,3,0,11.2,0,6.6,22.5,3.8);
    for(const y of [1,20.5,22.55])this.panel(wing,0,0,y,0,7.2,1.84,4.5);
    this.shaft(wing,side*3.5,0,0,24,1,false);
    this.eave(wing,13,2,24.3,roof,1.2);
    this.ring(wing,0,25.58,0,1.25,2.3);
    this.jewel(wing,0,27.18,0,.92,2);
   }
  }
  const arch=Array.from({length:37},(_,k)=>{
   const angle=Math.PI*k/36;return V(17.85*Math.cos(angle),15+13.9*Math.sin(angle),0);
  });
  const shape=new T.Shape();shape.moveTo(-18.6,31);shape.lineTo(18.6,31);shape.lineTo(18.6,15);
  for(const p of arch)shape.lineTo(p.x,p.y);
  shape.closePath();
  const carving=new T.ExtrudeGeometry(shape,{depth:2,bevelSize:.18,bevelThickness:.16,bevelSegments:1});
  const archUV=carving.getAttribute('uv'),pos=carving.getAttribute('position');
  for(let i=0;i<pos.count;i++)archUV.setXY(i,(pos.getX(i)+19)/38,.754+(pos.getY(i)-14)*.0133);
  part(g,carving,this.trim,0,0,-1);
  for(const sign of [-1,1]){
   tube(g,arch.map(p=>V(p.x,p.y,sign*1.2)),.48,.48,gold,8,38);
   if(main)for(let j=1;j<36;j++){
    const p=arch[j];
    this.jewel(g,p.x*1.033,p.y+.48,1.51*sign,.34,j);
   }
  }
  this.box(g,gold,0,30,0,49,1.4,5);
  this.box(g,roof,0,32,0,52,1.1,5.2);
  for(let j=0;j<4;j++)this.panel(g,0,(j-1.5)*12.4,32,0,12.4,3.55,5.7);
  for(const s of [-1,1]){
   const roofFace=frame(g,0,33.95,0,s<0?Math.PI:0);
   const tiles=part(roofFace,new T.PlaneGeometry(49,6.55),roof,0,1.46,2.7);
   tiles.rotation.x=-.97;
   this.eave(roofFace,51,5.3,0,roof,1.4);
   for(let j=-20;j<=20;j+=2){
    tube(roofFace,[V(j,.02,5.56),V(j,1.25,2.7),V(j,3.43,0)],.093,.068,gold,5,5);
   }
   tube(g,[V(16*s,37.27,0),V(23*s,37.6,0),V(26*s,41,0)],.45,.1,gold,8,14);
  }
  this.box(g,gold,0,37.21,0,45,.48,1.22);
  for(let i=-3;i<=3;i++){
   const petal=part(g,dropShape,i%2?this.jewels[1]:gold,i*1.64,39.6-Math.abs(i)*.44,3,1.46,3.8,1);
   petal.rotation.z=-i*.32;
  }
  this.ring(g,0,43,0,.64,4.4);
  this.jewel(g,0,45.4,0,1.43,0);
  if(!main)return;
  for(const s of [-1,1]){
   for(let j=0;j<4;j++)this.strand(g,V(0,28.6,1),V(s*16,21.4,1),2.7+j*1.12,28,.19,j===3?2:0);
   for(let j=1;j<=4;j++){
    const x=3.32*j*s,y=28.6-j*1.52;
    this.ring(g,x,y-3.3,1,.06,6.6);
    this.jewel(g,x,y-7,1,.48,2);
   }
  }
  this.ring(g,0,25.28,1,.09,6.5);this.jewel(g,0,21.56,1,.85,2);
 }
 canopy(root:T.Group){
  const g=frame(root,-44,0,112);
  this.shaft(g,0,0,0,72,3.1);
  for(const height of [11.4,26.4,44.8]){
   this.ring(g,0,height,0,3.99,.72);
   this.ring(g,0,height+1.16,0,3.49,.32);
   part(g,this.band,this.trim,0,height+3.12,0,3.48,3.66,3.48);
   this.ring(g,0,height+5.06,0,3.82,.52);
   for(let i=0;i<12;i++){
    const a=TAU*i/12;
    this.jewel(g,Math.cos(a)*3.6,height+5.95,Math.sin(a)*3.6,.86,i+1);
   }
  }
  tube(g,[V(0,49,0),V(8,55,-1),V(25,57,-3),V(39,58,-4)],1.68,.27,this.gold,10,32);
  for(const x of [4,10,16,22,28,34]){
   this.panel(g,0,x,56.2,-x*.1,6.08,2.4,1.18);
   this.ring(g,x,54.55,-x*.1,.22,2.21);
  }
  for(let j=0;j<5;j++){
   const x=4+j*7;
   this.ring(g,x,55.25,-j*.72,.23,3.6);
   part(g,new T.TorusGeometry(2.17,.11,6,22),this.gold,x,54,-j*.72);
   for(let k=0;k<5;k++){
    const a=3.44+k*.62;
    this.jewel(g,x+2.58*Math.cos(a),54+2.58*Math.sin(a),-j*.72,.24,k);
   }
   const scroll=part(g,new T.TorusGeometry(3.18,.43,7,22,5.55),this.gold,x,54,-j*.72);
   scroll.rotation.z=.5;
   this.jewel(g,x,51,-j*.75,.65,j);
  }
  for(let i=0;i<5;i++){
   this.strand(g,V(2,50.3-i*.95,1),V(19+i*2.9,57,-i*.47),4+i*1.27,36,.161,i===4?2.26:0);
  }
  for(const [x,y,z] of [[7,39,1],[12,42.8,0],[25,49,-2]]){
   this.jewel(g,x,y,z,.47,2);this.ring(g,x,y+2.9,z,.059,4.55);
  }
 }
 lotusLamp(g:T.Group){
  const glass=[this.jewels[1],this.jewels[3]];
  for(let row=0;row<3;row++)for(let j=0;j<9;j++){
   const a=TAU*j/9+row*.37,s=frame(g,0,0,0,a);
   const leaf=part(s,dropShape,glass[(j+row)%2],0,.68+row*.51,1.65-.54*row,.82-.09*row,1.94-.25*row,.5);
   leaf.rotation.x=1.18-row*.43;leaf.rotation.y=.29;
  }
  part(g,rosette,this.lamp,0,.83,0,1.2,1.72,1.2);
 }
 lantern(g:T.Group){
  this.ring(g,0,.19,0,1.3,.38);
  part(g,rosette,this.lamp,0,1.74,0,.77,1.53,.77);
  for(let i=0;i<6;i++){
   const face=frame(g,0,0,0,TAU*i/6);
   this.ring(face,0,1.76,1.05,.09,2.95);
   tube(face,[V(0,4,0),V(0,3.42,1.2),V(0,3.82,1.94)],.11,.042,this.gold,5,8);
  }
  part(g,new T.CylinderGeometry(.38,1.66,1,6),this.gold,0,3.71,0);
  this.ring(g,0,4.32,0,.4,.32);this.jewel(g,0,4.92,0,.37,2);
 }
 balustrade(root:T.Group,side:number){
  // Keep the gold lattice on the outside of the coloured-glass balustrade.
  const {start,step:span,bays}=avenueRail;
  const line=frame(root,side*42.7,.04,start,Math.PI/2);
  const {from,to}=bridgeApproach;
  for(let j=0;j<=bays;j++){
   if(side>0&&j>from&&j<to)continue;
   const x=span*j;
   if(j<bays&&(side<0||j!==from)){
    const mid=x+span*.5;
    this.panel(line,1,mid,.48,0,span,.96,1.18);
    this.panel(line,2,mid,2.43,0,span,3,.57);
    for(let k=-2;k<=2;k++){
     const setting=frame(line,mid+k*1.68,2.39,-side*.32);
     part(setting,dropShape,this.jewels[(k+j+2)%4],0,0,0,.61,1.03,.114);
     for(const sign of [-1,1]){
      const bezel=this.box(setting,this.gold,.35*sign,.48,0,.06,1.33,.136);
      bezel.rotation.z=sign*.61;
     }
    }
    this.box(line,this.gold,mid,1,0,span,.21,.89);
    this.box(line,this.gold,mid,4.05,0,span,.23,1.08);
    this.box(line,this.stone,mid,4.37,0,span,.45,1.35);
   }
   const post=frame(line,x,0,0);
   const large=j%3===0||j===5||j===2;
   const front=(side===-1&&j===5)||(side===1&&j===3);
   const w=front?3.93:large?2.36:1.64;
   this.panel(post,3,0,2.47,0,w,4.95,w);
   for(const y of [.35,1,4.65,5.1])this.box(post,this.gold,0,y,0,w+.38,.25,w+.38);
   this.box(post,this.stone,0,4.88,0,w+.14,.24,w+.14);
   const elevation=front?(side===-1?6.1:2.8):large?1.13:0;
   if(elevation){
    this.panel(post,3,0,5.18+elevation/2,0,w-.13,elevation,w-.13);
    this.panel(post,0,0,5.03+elevation,0,w+.15,.81,w+.15);
    this.box(post,this.gold,0,5.62+elevation,0,w+.73,.29,w+.73);
   }
   const crown=frame(post,0,5.44+elevation,0,0,front?1.46:large?1.02:.56);
   this.ring(crown,0,.23,0,1.44,.34);
   if(j%6===0&&j>0)this.lantern(crown);
   else if(large)this.lotusLamp(crown);
   else this.jewel(crown,0,1.31,0,.94,j);
  }
 }
}
