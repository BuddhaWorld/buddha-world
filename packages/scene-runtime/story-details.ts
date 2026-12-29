import * as T from 'three';
import {Craft,seeded} from './geometry.ts';
import {storyMaterial,storyTexture} from './story-materials.ts';

const tau=Math.PI*2;
const sides=[-1,1];

// Batches of bent blades and petals share a low-poly surface with a raised rib.
function flowerBeds(root:T.Group,beds:{x:number,z:number,y:number,r:number,count:number}[]){
 const random=seeded(143);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.34,.14,.27,-.29,.26,.67,0,.14,1,.29,.26,.67,.34,.14,.27,0,.28,.47],3));
 geometry.setIndex([0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0]);geometry.computeVertexNormals();
 const capacity=beds.reduce((n,b)=>n+b.count*18,0);
 const leaves=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.69}),capacity);
 const dummy=new T.Object3D(),color=new T.Color();
 let n=0;
 function petal(x:number,y:number,z:number,yaw:number,pitch:number,size:number,width:number,tint:string){
  dummy.position.set(x,y,z);dummy.scale.set(size*width,size,size);
  dummy.rotation.set(pitch,yaw,0,'YXZ');dummy.updateMatrix();
  leaves.setMatrixAt(n,dummy.matrix);leaves.setColorAt(n++,color.set(tint).multiplyScalar(.72+random()*.42));
 }
 for(const b of beds)for(let k=0;k<b.count;k++){
  const a=random()*tau,d=b.r*Math.sqrt(random()),x=b.x+Math.cos(a)*d,z=b.z+Math.sin(a)*d;
  const size=.42+random()*.55;
  for(let j=0;j<7;j++)petal(x,b.y,z,a+j*2.4,-.18-random()*1.13,size*(.68+random()*.45),.68,j%2?'#43825c':'#90a64d');
  const tint=['#ffe7b0','#e88479','#ffcad8','#f1c588'][k%4];
  for(let j=0;j<11;j++)petal(x,b.y+size*.62,z,a+j*2.4,-.05-j*.104,size*(.31-j*.012),1.28,j===10?'#ffc248':tint);
 }
 leaves.name='flower-beds';leaves.count=n;root.add(leaves);
}

export function storyDetails(c:Craft,root:T.Group,kind:string){
 const garden=kind==='courtyard',temple=kind==='temple';
 const wood=c.mat('#772f20',.02,.45),dark=c.mat('#371c19',.05,.56),bronze=c.mat('#bb7335',.44,.43);
 const gold=c.mat('#e5b256',.55,.37),cream=c.mat('#f3d9a6',.06,.79),jade=c.mat('#26635a',.21,.4);
 const silk=c.mat('#8d3832',.02,.86),cyan=c.mat('#317983',.28,.38),stone=c.mat('#d6af88',.1,.71);
 const light=new T.MeshBasicMaterial({color:'#ffd481',toneMapped:false});
 const rng=seeded(455);
 const carving=garden?gold:new T.MeshStandardMaterial({map:storyTexture(temple?'shrine':'home'),roughness:.58,metalness:.18});
 function trim(g:T.BufferGeometry,x:number,y:number,w:number,d:number){
  const uv=g.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+uv.getX(i)*w)/420,1-(y+(1-uv.getY(i))*d)/140);
  return g;
 }
 const box=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>
  c.mesh(root,new T.BoxGeometry(w,h,d),m,[x,y,z]);
 const post=(m:T.Material,x:number,y:number,z:number,r:number,h:number,rt=r,n=12)=>
  c.cylinder(root,m,[x,y,z],rt,r,h,n);
 function lantern(x:number,z:number,y:number,size=1,hang=0){
  const at=(offset:number)=>y+offset*size;
  if(hang>0)post(bronze,x,(hang+at(.63))/2,z,.028,hang-at(.63));
  else{
   box(stone,x,.15,z,1.14,.31,1.14);
   post(cream,x,(y-.45)/2,z,.33,y-.46,.22,8);
   post(gold,x,.48,z,.4,.14,.38,8);
  }
  post(light,x,y,z,.43*size,1.04*size,.43*size,8);
  for(const sign of sides)for(const band of [.32,.39])post(bronze,x,at(sign*band),z,.443*size,.026*size,.443*size,8);
  for(let i=0;i<8;i++)post(bronze,x+.43*size*Math.cos(i*tau/8),y,z+.43*size*Math.sin(i*tau/8),.026*size,1.1*size);
  for(const s of sides){
   post(gold,x,at(s*.51),z,.54*size,.07*size,.54*size,8);
   post(wood,x,at(s*.61),z,.55*size,.12*size,.48*size,8);
  }
  post(jade,x,at(.78),z,.76*size,.28*size,.26*size,8);
  post(gold,x,at(.99),z,.18*size,.26*size,.04*size);
  for(let j=0;j<8;j++){
   const dx=Math.sin(j*tau/8)*size,dz=Math.cos(j*tau/8)*size;
   const rim=c.mesh(root,new T.ConeGeometry(.052*size,.62*size,5),gold,[x+dx*.497,at(.79),z+dz*.497]);
   rim.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-dx,.46*size,-dz).normalize());
  }
  if(hang)post(silk,x,at(-.91),z,.098*size,.53*size,.032*size);
 }
 function medallion(x:number,z:number,y:number,r:number){
  for(const [w,m] of [[1,bronze],[.964,cream],[.93,jade],[.83,gold],[.79,silk]] as const){
   post(m,x,y,z,w*r,.004,w*r,48);y+=.005;
  }
  for(let j=0;j<16;j++){
   const a=j*tau/16;
   const petal=c.sphere(root,j%2?cream:gold,[x+Math.sin(a)*r*.51,y,z+Math.cos(a)*r*.51],[r*.102,.012,r*.25],7);
   petal.rotation.y=a;
  }
  post(gold,x,y,z,r*.31,.016,r*.31,24);post(cyan,x,y+.009,z,r*.24,.01,r*.24,16);
 }
 const beds:{x:number,z:number,y:number,r:number,count:number}[]=[];
 if(garden){
  const path=storyMaterial('stone','#fff1d6');
  // Preserve the platform and walking heights while breaking up the paving.
  for(let i=-4;i<=4;i++)for(let j=-7;j<=6;j++){
   const slab=box(path,i*2,.001,j*2+1,1.978,.012,1.973);
   const uv=slab.geometry.getAttribute('uv'),u=rng(),v=rng();
   for(let k=0;k<uv.count;k++)uv.setXY(k,u+uv.getX(k)*.24,v+uv.getY(k)*.24);
  }
  medallion(0,5,.014,1.64);
  for(let i=0;i<3;i++)box(gold,1,.19+i*.22,-1.5-i*.1,7-i*.3,.049,.055);
  const gardenRock=storyMaterial('rock','#ffeacc');
  for(const s of sides){
   for(const x of [5.4,5.62,8.88])box(x===5.62?jade:gold,s*x,.018,0,x===5.62?.28:.085,.014,28);
   for(let j=-6;j<=5;j++)box(cream,s*5.62,.031,j*2.3+.8,.21,.012,.21).rotation.y=Math.PI/4;
   for(const z of [-12,-5,3,11]){
    lantern(s*8.66,z,2.28,.94);
    for(const d of [-1,1])beds.push({x:s*(10.3+rng()),z:z+1.65*d,y:-.05,r:2.1,count:41});
   }
   for(let j=0;j<28;j++){
    const x=s*(10.5+rng()*5),z=rng()*33-18;
    c.mesh(root,new T.DodecahedronGeometry(1,1),gardenRock,[x,.08,z],[.4+rng(),.18+rng()*.53,.35+rng()]).rotation.y=rng()*tau;
   }
   for(let j=0;j<4;j++)beds.push({x:s*(3+j*3.9),y:-.02,z:-16-rng()*2,r:2.5,count:65});
  }
  // A low stone balustrade at the far edge of the grove.
  for(let i=-11;i<=11;i++){
   const x=i*2.67;
   box(stone,x,.73,-22,.43,1.61,.43);box(cream,x,1.55,-22,.56,.16,.56);
   post(gold,x,1.77,-22,.25,.34,.07,8);
   if(i===11)continue;
   for(const y of [.22,1.22])box(cream,x+1.335,y,-22,2.38,.18,.32);
   for(const j of [1,2,3])box(stone,x+j*.66,.73,-22,.15,.95,.19);
  }
  flowerBeds(root,beds);return;
 }
 const w=temple?13.3:11.74,h=temple?9.9:7.77;
 // Recessed window bays, projecting lintels, plinths and carved ceiling ribs.
 const windowLight=new T.MeshBasicMaterial({color:temple?'#ffd69d':'#ffdca2',toneMapped:false});
 const carvingPanel=(g:T.BufferGeometry)=>temple?trim(g,176,103,73,12):trim(g,138,98,122,8);
 for(const s of sides){
  const x=s*w;
  box(dark,x,1.01,0,.24,2,21);
  for(const y of [.26,1.88,2.06,h-1.52,h-.58])box(y<1?wood:bronze,x-s*.14,y,0,.24,.15,21);
  for(let i=0;i<4;i++){
   const z=-6+i*4.72,mid=h*.49;
   box(windowLight,x-s*.11,mid,z,.17,3.09,3.78);
   for(let k=-4;k<=4;k++)box(wood,x-s*.26,mid,z+k*.45,.18,.071,3.15).rotation.x=Math.PI/2;
   for(const y of [-1.58,-1.19,.02,1.19,1.58])box(wood,x-s*.26,mid+y,z,.22,.09,3.83);
   for(let k=-3;k<=3;k++)for(const d of sides)box(bronze,x-s*.29,mid+d*.61,z+k*.45,.16,.065,1.24).rotation.x=d*.36;
   box(wood,x-s*.19,h*.48,z-2.28,.57,h,.48);
   for(const y of [1.85,h-1.38])box(gold,x-s*.27,y,z-2.28,.6,.14,.57);
  }
  for(const z of [-6,1.2,8.4]){
   const px=s*(temple?8.39:8.15);
   post(wood,px,h/2,z,.28,h,.245,16);
   for(const y of [.21,.53,h-1.1,h-.72])post(gold,px,y,z,.374,.14,.374,12);
   for(const d of sides)box(wood,px+d*.7,h-1.29,z,.23,2.24,.3).rotation.z=-d*.8;
   c.mesh(root,carvingPanel(new T.BoxGeometry(2.96,.47,.63)),carving,[px,h-.52,z]);
   for(const y of [1.2,h-1.48])c.mesh(root,carvingPanel(new T.CylinderGeometry(.301,.302,.49,16)),carving,[px,y,z]);
   box(bronze,px,h-.71,z,2.8,.09,.52);
   if(z<6)lantern(px-s*1.39,z,h-2.58,1.05,h-.35);
  }
  box(wood,s*8.19,h-.4,0,.55,.49,22);
  box(gold,s*8.19,h-.71,0,.35,.094,22);
  for(const z of [-4.9,3.3]){
   const px=s*(temple?9.03:9.22);
   post(jade,px,.67,z,.51,1.26,.78,20);post(gold,px,1.26,z,.79,.12,.79,20);
   beds.push({x:px,y:1.28,z,r:.59,count:27});
  }
 }
 for(let i=0;i<8;i++){
  const z=-8.53+i*2.65;
  box(wood,0,h-.29,z,w*2,.47,.38);
  for(const side of sides)c.mesh(root,carvingPanel(new T.BoxGeometry(7.3,.273,.395)),carving,[side*3.7,h-.29,z]);
  box(bronze,0,h-.54,z,w*2,.06,.4);
  box(dark,(i-3.5)*2.1,h-.1,0,.24,.21,20);
 }
 if(temple){
  for(const s of sides){
   for(const z of [-5,3,11])for(const y of [1.02,1.34,7.78,8.25])post(gold,s*11,y,z,.704,.114,.704,24);
   post(wood,s*5.68,4.64,-9.58,.38,9.2,.34);
   for(const y of [.86,1.25,7.58,8.1])post(gold,s*5.68,y,-9.58,.467,.16,.467);
   for(const x of [3.94,4.15,4.36])box(x===4.15?jade:gold,s*x,.043,1.5,.119,.015,14.9);
   for(let i=0;i<4;i++){
    const z=-5.5+i*3.69;box(cream,s*4.15,.063,z,.26,.015,.26).rotation.y=Math.PI/4;
   }
   for(const z of [-7.73,-4.22]){
    const base=z< -6?.88:.02;
    post(bronze,s*4.36,(base+2.22)/2,z,.149,2.22-base,.113);
    post(gold,s*4.36,base+.09,z,.412,.18,.264);
    post(gold,s*4.36,2.22,z,.1,.25,.39);
    post(light,s*4.36,2.57,z,.109,.45,.019);
   }
  }
  for(const side of sides){
   c.mesh(root,trim(new T.CylinderGeometry(.55,.619,6.9,24),316,23,20,58),carving,[side*11,4.58,-5]);
   c.mesh(root,trim(new T.BoxGeometry(.52,6.6,.52),148,19,21,58),carving,[side*5.68,4.42,-9.395]);
  }
  for(let i=0;i<4;i++)box(gold,0,.17+i*.22,-5.98-i*.2,12-i*.45,.063,.066);
  for(const y of [7.87,8.29])box(y<8?bronze:wood,0,y,-9.54,12.96,.37,.71);
  medallion(0,-2.61,.038,2.12);medallion(0,3.92,.038,1.68);
 }else{
  const woven=trim(new T.BoxGeometry(9.38,.009,8.04),149,98,131,38);
  c.mesh(root,woven,carving,[0,.053,-1]);
  const planks=['#805037','#965738','#784332','#985f3b'].map(col=>{
   const wood=storyMaterial('bark','#fff5e2');
   wood.color.set(col).multiplyScalar(1.48);
   wood.normalScale.set(.026,.026);
   wood.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',
     'diffuseColor.rgb*=.57+texture2D(map,vMapUv).r*.88;');
   };
   return wood;
  });
  for(let i=-14;i<=14;i++)for(let j=0;j<4;j++)
  {
   const plank=box(planks[Math.floor(rng()*4)],i*.8,.022,-6.31+j*5.32,.793,.013,5.3);
   trim(plank.geometry,rng()*420,rng()*140,37,96);
  }
  for(const s of sides){
   for(const x of [4.19,4.34,4.53])box(x===4.34?dark:gold,s*x,.059,-1,.068,.006,7.82);
   if(s>0)for(const z of [-4.81,2.81])box(gold,0,.059,z,8.97,.006,.076);
   for(let j=0;j<15;j++)box(cream,s*4.55,.065,-4.63+j*.52,.135,.008,.135).rotation.y=Math.PI/4;
   for(const z of [-4.21,2.21])medallion(s*3.82,z,.06,.36);
   for(const z of [-2.41,-1.59])for(const x of [5.36,6.64])box(wood,s*x,.32,z,.16,.63,.16);
   box(bronze,s*6,.55,-2,1.83,.11,1.27);
   box(wood,s*6,.625,-2,1.85,.064,1.28);
   for(let j=0;j<20;j++)box(cream,s*(.16+j*.23),.057,3.56,.047,.016,.22);
  }
 }
 flowerBeds(root,beds);
}
