import * as T from 'three';
import {seeded,TAU,mineralMaterial} from './scenery';
import {part} from './heaven-ornament';
import {bridge,floweringTree,galleryBay,pool} from './heaven-layout.ts';

type Plant=[number,number,number,number,number]; // x, ground, z, width, height
type Crop=[number,number,number,number];
type Tier={width:number;y:number;z:number;depth:number};


// Each species has a different silhouette. Only yaw changes on moving past
// a tree, so that the roots and the waterline stay fixed on uneven ground.
export function plantGardens(root:T.Group,tiers:Tier[],maps:{tree:T.Texture;grove:T.Texture;flowers:T.Texture}){
 const random=seeded(2806);
 const groups: {items:Plant[],mesh:T.InstancedMesh}[]=[];
 const pink:Plant[]=[],ivory:Plant[]=[],pine:Plant[]=[],cypress:Plant[]=[],peonies:Plant[]=[];
 const [tx,ty,tz,th]=floweringTree;
 const trees:Plant[]=[[tx,ty,tz,th*1.62,th],[-240,20,-245,81,59],[222,7,-130,57,39],
  [-268,34,-337,84,58],[296,34,-340,71,49],[-370,47,-475,93,62]];
 function plant(list:Plant[],x:number,y:number,z:number,h:number){
  list.push([x,y,z,h*(list===cypress?.5:list===peonies?2.18:1.12)*(.88+random()*.29),h]);
 }
 // Shrubs in several staggered depth planes leave the original walk clear.
 for(const side of [-1,1]){
  for(let i=0;i<42;i++){
   const z=129-i*5.6;
   if(side>0&&z>pool.far-12&&z<122)continue;
   plant(peonies,side*(52+random()*8),.02,z,5+random()*6);
   plant(peonies,side*(66+random()*15),.02,z,6+random()*9);
   if(i%3===0)plant([pine,ivory,pink,cypress][i%4],side*(72+random()*38),0,z,10+random()*13);
  }
 }
 for(const [x,z,h] of [[-65,34,20],[-85,-40,27],[-53,-48,19],[154,59,27],[175,-41,25]])plant(pink,x,0,z,h);
 for(const [x,z,h] of [[-64,-16,19],[-125,-38,28],[148,-21,20],[207,-31,23]])plant(ivory,x,0,z,h);
 for(const [x,z,h] of [[-45,123,15],[-52,102,10],[-52,81,8],[46,133,10.3],[54,137,10]])plant(peonies,x,0,z,h);
 for(let i=0;i<27;i++){
  const x=37+i*6.8;
  if(x<=84||x>140)plant(peonies,x,.02,pool.far-11-random()*3,3.2+random()*3);
  if(x<78||x>146){
   plant([pink,cypress,pine,ivory][i%4],x,0,-67-random()*21,8+random()*12);
   plant(peonies,x,0,-78,6+random()*7);
  }
  if(i%2===1)plant(peonies,158,.03,71-5*i,5+random()*4);
 }
 for(let i=0;i<25;i++){
  const x=-218+i*4.7;
  plant(peonies,x,51,-153-random()*8,3.5+random()*3);
  plant(peonies,x,31,-143-random()*3,4+random()*4);
  if(i%3===0)plant([ivory,pine,pink][i%7%3],x,31,-146,8+random()*9);
 }
 for(let j=0;j<15;j++){
  const x=-82+random()*6,z=-134-j*7.7;
  plant([cypress,pine,pink,ivory][j%4],x,7,z,20+random()*21);
 }
 for(const t of tiers){
  for(let x=-t.width*.49;x<t.width*.49;x+=8+random()*4){
   if(Math.abs(x)<23||(t===tiers[0]&&((x>20&&x<202)||(x< -87&&x> -222))))continue;
   const front=t.z+t.depth/2;
   plant(peonies,x,t.y,front-4-random()*4,4+random()*5);
   if(random()<.65)plant([pine,cypress,ivory,pink,pine][Math.floor(random()*5)],x,t.y,front-17-random()*8,8+random()*17);
  }
 }
 // Cover the terrace shoulders, without placing plants in the stair flights.
 for(let k=0;k<2;k++)for(let j=0;j<10;j++){
  const x=28+k*111+j*6.1;
  plant(peonies,x,35.3,-121-random()*6,3.2+random()*3);
 }
 for(let j=0;j<3;j++)for(let i=-8;i<=8;i++){
  const bay=galleryBay(i,j);
  for(let k=0;k<9;k++){
   const x=bay.x+(random()-.5)*bay.width;
   const z=bay.z-6-random()*65;
   plant([cypress,pink,pine,ivory,pine][k%5],x,bay.top,z,5+random()*16);
  }
 }
 const botanical=(items:Plant[],map:T.Texture,crop:Crop,brightness=1)=>{
  const [u0,v0,u1,v1]=crop;
  const geo=new T.PlaneGeometry(1,1);
  const uv=geo.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setXY(i,T.MathUtils.lerp(u0,u1,uv.getX(i)),1-T.MathUtils.lerp(v1,v0,uv.getY(i)));
  const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.4});
  mat.color.setScalar(brightness);
  if(map===maps.tree){
   mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec3 petal=diffuseColor.rgb;
     float warm=smoothstep(.23,.61,vMapUv.y)*smoothstep(.18,.72,petal.r);
     float sun=1.-smoothstep(.04,.48,length(vMapUv-vec2(.36,.67)));
     diffuseColor.rgb=pow(petal,vec3(1.4))*vec3(1.1,.97,1.);
     diffuseColor.rgb+=vec3(.64,.34,.21)*sun*(warm+.19);
    `);
   };
  }
  const mesh=new T.InstancedMesh(geo,mat,items.length);
  mesh.castShadow=true;mesh.frustumCulled=false;
  for(let i=0;i<items.length;i++){
   const value=.61+.43*random();
   mesh.setColorAt(i,new T.Color().setRGB(value,value*(.9+.2*random()),value*(.94+.18*random())));
  }
  root.add(mesh);groups.push({items,mesh});
 };
 botanical(trees,maps.tree,[0,0,1,.991],1.25);
 botanical(pink,maps.grove,[0,.001,.497,.447],.85);
 botanical(ivory,maps.grove,[.502,0,1,.449],.68);
 botanical(cypress,maps.grove,[.074,.451,.411,.997],.63);
 botanical(pine,maps.grove,[.418,.462,1,.993],.73);
 botanical(peonies,maps.flowers,[0,0,1,.99],.8);
 const pose=new T.Object3D(),last=new T.Vector3(Infinity,0,Infinity);
 const faceCamera=(camera:T.Camera)=>{
  const {x,z}=camera.position;
  if(Math.abs(x-last.x)+Math.abs(z-last.z)<.01)return;
  last.copy(camera.position);
  for(const {items,mesh} of groups){
   items.forEach(([px,y,pz,w,h],i)=>{
    pose.position.set(px,y+h*.482,pz);
    pose.rotation.y=Math.atan2(x-px,z-pz);
    pose.scale.set(w,h,1);pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
   });
   mesh.instanceMatrix.needsUpdate=true;
  }
 };
 return {faceCamera,count:groups.reduce((n,g)=>n+g.items.length,0)};
}

function leaf(){
 const geometry=new T.BufferGeometry(),xyz:number[]=[],colors:number[]=[],ids:number[]=[];
 for(let j=0;j<6;j++)for(let i=0;i<=48;i++){
  const a=TAU*.968*i/48,r=.014+j*.197;
  const wave=.054*Math.sin(7*a)+.031*Math.cos(11*a);
  xyz.push(r*Math.cos(a),.012+r*r*(.09+wave*.74),r*Math.sin(a));
  const tone=i%3===0?1.19:1;
  colors.push(.105*tone+.04*r,.23*tone+.11*r,.052*tone+.016*r);
  if(j>0&&i>0){
   const k=j*49+i;ids.push(k-50,k-1,k,k-50,k,k-49);
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(ids);geometry.computeVertexNormals();return geometry;
}

function petals(){
 const xyz:number[]=[],colors:number[]=[],ids:number[]=[];
 for(let row=0;row<3;row++)for(let petal=0;petal<9-row;petal++){
  const yaw=petal*TAU/(9-row)+row*.44;
  for(let j=0;j<=7;j++)for(let i=0;i<=4;i++){
   const t=j/7,u=i/2-1,arc=Math.sin(t*Math.PI);
   const w=u*.31*Math.pow(arc,.72)*(1-row*.13),d=.09+t*(1.07-row*.286);
   xyz.push(Math.cos(yaw)*d+Math.sin(yaw)*w,.03+row*.06+t*(.24+row*.17)+.25*t*t+.13*u*u*arc+.06*t*Math.cos(81*yaw),Math.sin(yaw)*d-Math.cos(yaw)*w);
   colors.push(1.16,.072+.76*arc*(1-.53*Math.abs(u)),.26+.7*arc);
   if(i*j>0){
    const n=xyz.length/3-1;ids.push(n-6,n-5,n,n-6,n,n-1);
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(ids);geo.computeVertexNormals();return geo;
}

export function lotusPond(root:T.Group){
 const rnd=seeded(217);
 const pads=new T.InstancedMesh(leaf(),new T.MeshStandardMaterial({vertexColors:true,roughness:.41,side:T.DoubleSide}),138);
 const blooms=new T.InstancedMesh(petals(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.52,emissive:'#761235',emissiveIntensity:.29}),38);
 const stems=new T.InstancedMesh(new T.CylinderGeometry(.041,.064,1,6),new T.MeshStandardMaterial({color:'#769230'}),38);
 const heart=new T.InstancedMesh(new T.SphereGeometry(1,9,5),new T.MeshStandardMaterial({color:'#ffbf44',emissive:'#ffa923',emissiveIntensity:.53}),38);
 const o=new T.Object3D();
 for(let i=0;i<pads.count;i++){
  const x=pool.left+5+((i%7)+rnd()*.81)*(pool.right-pool.left-10)/7;
  let z=pool.far+4+((i%5)+rnd()*.79)*(pool.near-pool.far-8)/5;
  if(Math.abs(z-bridge.z)<8)z=bridge.z+9+rnd()*3;
  const r=1.04+rnd()*1.76;
  o.position.set(x,-.515+rnd()*.08,z);
  o.rotation.set(0,rnd()*TAU,0);o.scale.set(r,r,r*(.79+.21*rnd()));o.updateMatrix();
  pads.setMatrixAt(i,o.matrix);pads.setColorAt(i,new T.Color().setScalar(.32+.77*rnd()));
  if(i>=blooms.count)continue;
  const size=1.08+1.28*rnd(),h=.48+rnd()*1.06;
  o.position.set(x+.44*r,-.52+h,z+.44*r);o.scale.setScalar(size);o.rotation.z=rnd()*.32-.16;o.updateMatrix();
  blooms.setMatrixAt(i,o.matrix);blooms.setColorAt(i,new T.Color(i%4===1?'#fff4ff':'#ff82af'));
  o.rotation.set(0,0,0);o.position.y=-.52+h+.21*size;
  o.scale.set(.31*size,.19*size,.31*size);o.updateMatrix();heart.setMatrixAt(i,o.matrix);
  o.scale.set(1,h+.2,1);o.position.y=-.59+h*.5;o.updateMatrix();stems.setMatrixAt(i,o.matrix);
 }
 for(const m of [pads,stems,blooms,heart]){m.castShadow=true;m.receiveShadow=true;root.add(m);}
 // Small crags at the two ends break up the straight stone waterline.
 const stone=mineralMaterial('#405264',.04,1.8);
 const geo=new T.IcosahedronGeometry(1,2);
 for(let j=0;j<18;j++){
  const r=1.02+rnd()*2.14;
  part(root,geo,stone,pool.left+rnd()*4,-.28,(j<9?-13:22)+rnd()*7,r,r*(.53+rnd()),r*.76).rotation.y=rnd()*TAU;
 }
}
