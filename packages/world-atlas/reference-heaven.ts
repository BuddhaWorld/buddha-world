import * as T from 'three';
import {ViewCulling} from '../scene-runtime/view-culling.ts';
import {Atelier,type BuiltScene} from './models';
import {sceneTexture,textureReady} from '../scene-runtime/texture-resources.ts';
import {block,landscapeMaterialsReady} from './jambudvipa';
import {Enamel,frame,part} from './heaven-ornament';
import {cloudVault,polishedCourt,courtHighlights} from './heaven-surfaces';
import {lotusPond,plantGardens} from './heaven-garden';
import {distantGalleries,jadeBridge} from './heaven-gallery';
import {avenueRail,bridge,bridgeApproach,floweringTree,mainHall,mainStairs,pavilionFloor,pool,terraces,treeCourt,walkingHeight} from './heaven-layout.ts';

type Builders={
 pavilion:(root:T.Object3D,x:number,y:number,z:number,scale?:number,color?:string,levels?:number)=>T.Group;
 rail:(root:T.Object3D,a:T.Vector3,b:T.Vector3,gold:T.Material,gem:T.Material,net?:boolean,spacing?:number)=>T.Group;
 pool:(root:T.Object3D,x:number,z:number,w:number,d:number,gold:T.Material,gem:T.Material,waters:T.ShaderMaterial[],four?:boolean,reflection?:boolean|{bridgeZ:number;bridgeWidth:number})=>void;
};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

// Bake the local meshes only once; all 42 supporting pavilions share the
// same original model, including the gold hip ribs and three upturned roofs.
function repeatTemple(root:T.Group,template:T.Group,placements:T.Matrix4[]){
 const local=new Atelier(),parts:T.InstancedMesh[]=[];local.root.add(template);
 local.finish().traverse(node=>{
  if(!(node instanceof T.Mesh))return;
  const instances=new T.InstancedMesh(node.geometry,node.material,placements.length);
  instances.name='重檐配殿';instances.castShadow=instances.receiveShadow=true;
  // All material batches must agree on the same visible set, including
  // the roof and the foundations. Frustum tests are per building below.
  instances.frustumCulled=false;
  parts.push(instances);root.add(instances);
 });
 const view=new ViewCulling(),selected:T.Matrix4[]=[];
 const nearby=new Set<T.Matrix4>();
 return (camera:T.Camera)=>{
  if(!view.update(camera))return;
  let count=0,changed=false;
  for(const matrix of placements){
   const m=matrix.elements,x=m[12],y=m[13],z=m[14],scale=m[0];
   const range=nearby.has(matrix)?445:420;
   if((x-camera.position.x)**2+(z-camera.position.z)**2>range*range){
    nearby.delete(matrix);continue;
   }
   nearby.add(matrix);
   if(!view.includes(x,y+14*scale,z,30*scale))continue;
   if(selected[count]!==matrix){selected[count]=matrix;changed=true;}
   count++;
  }
  if(!changed&&count===selected.length&&root.userData.referenceHeaven.drawnPavilions!==undefined)return;
  selected.length=count;
  for(const part of parts){
   part.count=count;part.visible=count>0;
   selected.forEach((matrix,i)=>part.setMatrixAt(i,matrix));
   part.instanceMatrix.needsUpdate=true;
  }
  root.userData.referenceHeaven.drawnPavilions=count+1;
 };
}

export function buildReferenceHeaven(b:Atelier,build:Builders):BuiltScene{
 const root=b.root;root.name='reference-trayastrimsa';
 const small=matchMedia('(max-width:620px)').matches;
 const texture=(name:string)=>sceneTexture('atlas-materials/heaven-'+name+'.png');
 const floorMap=texture('marquetry'),tree=texture('blossom-tree'),grove=texture('grove'),flowers=texture('peonies');
 const facadeMap=texture('facade'),roofMap=texture('roof'),skyMap=texture('cloud-sky'),trim=texture('trim');
 const art=new Enamel(trim),{gold,stone:white}=art;
 // The marble field continues beyond the reflective path and up the steps.
 // Sample a plain strip of the same stone between the frame and the mosaic.
 white.onBeforeCompile=shader=>{
  shader.uniforms.marble={value:floorMap};
  shader.vertexShader='varying vec3 masonry;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n masonry=position;');
  shader.fragmentShader='uniform sampler2D marble;varying vec3 masonry;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=masonry.xz+vec2(.42,.79)*masonry.y;
   vec2 tile=abs(2.*fract(p/vec2(15.,5.))-1.);
   vec3 vein=texture2D(marble,vec2(.32,.056)+tile*vec2(.36,.072)).rgb;
   diffuseColor.rgb*=vec3(.6)+vein*vec3(.45,.58,.56);
  `);
 };
 const crystal=new T.MeshPhysicalMaterial({color:'#adbde9',metalness:.17,roughness:.23,clearcoat:.7});
 const blue=new T.MeshStandardMaterial({map:roofMap,color:'#4276fa',metalness:.26,roughness:.25,emissiveMap:roofMap,emissive:'#143bc6',emissiveIntensity:.24,side:T.DoubleSide});
 blue.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 glaze=texture2D(map,vMapUv).rgb;
   float glass=.24+glaze.r*.55+glaze.b*.66;
   diffuseColor.rgb*=glass;
   diffuseColor.rgb+=vec3(.31,.41,.68)*pow(glaze.r,5.);
  `);
 };

 // Continuous white marble; the lotus pond has a real opening down to its bed.
 const shape=new T.Shape();shape.moveTo(-1400,-650);shape.lineTo(1400,-650);shape.lineTo(1400,1600);shape.lineTo(-1400,1600);shape.closePath();
 const hole=new T.Path();hole.moveTo(pool.left,-pool.near);hole.lineTo(pool.left,-pool.far);hole.lineTo(pool.right,-pool.far);hole.lineTo(pool.right,-pool.near);hole.closePath();shape.holes.push(hole);
 const land=new T.ShapeGeometry(shape);land.rotateX(-Math.PI/2);part(root,land,white,0,0,0);

 for(const x of [-40,40])block(root,gold,x,.04,43,.14,.05,256,.01);
 // Fine floor jointing makes scale legible without crowding the open centre.
 for(let x=-280;x<=280;x+=18){
  if(Math.abs(x)<=40)continue;
  if(x>pool.left&&x<pool.right){
   block(root,crystal,x,.014,(pool.far-130)/2,.055,.02,pool.far+130,0);
   block(root,crystal,x,.014,(pool.near+160)/2,.055,.02,160-pool.near,0);
  }else block(root,crystal,x,.014,15,.055,.02,290,0);
 }
 for(let z=-130;z<=160;z+=18){
  block(root,crystal,-160,.014,z,240,.02,.055,0);
  if(z>pool.far&&z<pool.near){
   block(root,crystal,(40+pool.left)/2,.014,z,pool.left-40,.02,.055,0);
   block(root,crystal,(pool.right+280)/2,.014,z,280-pool.right,.02,.055,0);
  }else block(root,crystal,160,.014,z,240,.02,.055,0);
 }

 // Layered, traversable terraces and aligned steps beyond the central gate.
 for(const t of terraces){
  block(root,white,0,t.y/2,t.z,t.width,t.y,t.depth,.2);
  for(const y of [t.y-.7,t.y-3.2])block(root,gold,0,y,t.z+t.depth/2+.1,t.width,.22,.35,.03);
  const front=t.z+t.depth/2;
  for(const side of [-1,1])build.rail(root,V(side*24,t.y+.05,front-1),V(side*(t.width/2-3),t.y+.05,front-1),gold,crystal,false,12);
  const rise=t.y-(terraces[terraces.indexOf(t)-1]?.y??0),stepCount=Math.ceil(rise/.42),frontY=t.y-rise;
  for(let i=0;i<stepCount;i++)block(root,white,0,frontY+(i+1)*rise/stepCount/2,front+stepCount*.9-i*.9,42,(i+1)*rise/stepCount,1,.02);
 }


 // The upper terraces, bases and staircases keep the existing footprints.
 function frieze(x:number,y:number,z:number,width:number,h:number,pattern=1){
  const n=Math.max(1,Math.ceil(width/Math.max(9,h*3.4)));
  for(let j=0;j<n;j++)art.panel(root,pattern,x+((j+.5)/n-.5)*width,y,z,width/n,h,.5);
  for(const sign of [-1,1])art.box(root,gold,x,y+sign*h*.5,z,width,.2,.7);
 }
 for(const t of terraces){
  const front=t.z+t.depth/2;
  for(const side of [-1,1]){
   const width=t.width/2-22;
   frieze(side*(22+width/2),t.y-3.25,front+.38,width,5.2);
   frieze(side*(22+width/2),t.y-6.39,front+.38,width,1.25,0);
  }
 }
 const court=treeCourt;
 for(const [y,w,d,base] of [[31,court.w+21,court.d+26,7],[court.y,court.w,court.d,31]]){
  block(root,white,court.x,(base+y)/2,court.z,w,y-base,d,.22);
  const front=court.z+d/2;
  frieze(court.x,y-6,front+.32,w,9.8);
  frieze(court.x,y-1,front+.54,w,1.88,0);
  for(const s of [-1,1]){
   const side=frame(root,court.x+s*(w/2+.17),y,court.z,s*Math.PI/2);
   for(let j=0;j<4;j++){
    art.panel(side,1,(j-1.5)*d/4,-10,0,d/4,17,.54);
    art.panel(side,0,(j-1.5)*d/4,-1.5,0,d/4,2.85,.78);
   }
  }
  build.rail(root,V(court.x-w/2,y,front-1),V(court.x+w/2,y,front-1),gold,crystal,false,8);
 }

 // One detailed pavilion template reused at different depths, instead of repeated materials.
 const temple=build.pavilion(root,0,0,0,1,'#4268a5',3);temple.removeFromParent();
 const upperWalls:T.Mesh[]=[];temple.traverse(o=>{if(o instanceof T.Mesh&&o.position.y>12.5&&['BoxGeometry','RoundedBoxGeometry'].includes(o.geometry.type))upperWalls.push(o);});upperWalls.forEach(o=>{o.removeFromParent();o.geometry.dispose();});
 temple.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&o.material instanceof T.MeshStandardMaterial){const material=o.material;
  if(material.color.getHexString()==='dabb7b')o.material=gold;
  if(material.color.getHexString()==='4268a5'){material.color.set('#ffffff');material.roughness=.31;material.metalness=.21;material.envMapIntensity=.16;if(material instanceof T.MeshPhysicalMaterial)material.clearcoat=.12;material.emissiveMap=roofMap;material.emissive.set('#ffffff');material.emissiveIntensity=.12;material.map=roofMap;}
  if(material.map===roofMap&&o.geometry.type==='BufferGeometry'){const uv=o.geometry.getAttribute('uv');if(uv)for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/10,uv.getY(i)/5);}
  if(material.map&&material.map!==roofMap){
   // The original marble dais is one mesh. Lay six aligned panels across its
   // existing surface so the same lotus paving remains visible inside the hall.
   material.map=floorMap;material.normalMap=null;material.roughnessMap=null;
   material.color.set('#fff7f1');material.roughness=.24;material.metalness=.16;
   material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
     'diffuseColor *= textureGrad(map,fract(vMapUv),dFdx(vMapUv),dFdy(vMapUv));');
   };
   const p=o.geometry.getAttribute('position'),uv=o.geometry.getAttribute('uv');
   for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)*3/23+1.5,p.getZ(i)/8+1);
  }
 }});
 const facade=new T.MeshStandardMaterial({map:facadeMap,roughness:.3,metalness:.2,emissiveMap:facadeMap,emissive:'#ffffff',emissiveIntensity:.25});
 part(temple,new T.PlaneGeometry(20,9.5),facade,0,6.2,-6.74);
 for(const sign of [-1,1]){const side=part(temple,new T.PlaneGeometry(11,9.5),facade,sign*10.25,6.2,-1);side.rotation.y=sign*Math.PI/2;}

 for(const sign of [-1,1]){
  const inside=part(temple,new T.PlaneGeometry(11,9.5),facade,sign*9.78,6.2,-1);
  inside.rotation.y=-sign*Math.PI/2;
 }
 const distantTemple=temple.clone(true),fineDetails:T.Object3D[]=[];distantTemple.traverse(o=>{if(o instanceof T.Mesh&&((o.geometry.type==='SphereGeometry'&&o.position.y<20)||o.geometry.type==='TorusGeometry'))fineDetails.push(o);});fineDetails.forEach(o=>o.removeFromParent());

 art.tiles(distantTemple,blue,false);
 const placements:T.Matrix4[]=[];
 const palace=(x:number,y:number,z:number,scale:number)=>placements.push(new T.Matrix4().makeScale(scale,scale,scale).setPosition(x,y,z));
 // Preserve the original large palace as the support for the new outer gallery.
 block(root,white,112,21,-169,178,28,100,.25);block(root,gold,112,35.1,-169,179,.35,101,.05);
 temple.position.set(mainHall.x,mainHall.y,mainHall.z);temple.scale.setScalar(mainHall.scale);root.add(temple);
 art.palace(temple,blue);
 for(const s of [-1,1]){
  const x=112+56.9*s;
  frieze(x,18.4,-118.5,64.2,17.5);
  frieze(x,30.4,-118.48,64.2,5.4,0);
  build.rail(root,V(x-32,35.4,-119.8),V(x+32,35.4,-119.8),gold,crystal,false,6);
  for(let k=0;k<5;k++)art.shaft(root,x+(k-2)*15.9,8,-118.1,27.4,1.42,false);
 }
 palace(40,29,-189,1.9);palace(184,29,-189,1.9);
 for(let i=0;i<mainStairs.steps;i++){
  const s=mainStairs,y=(i+1)*s.top/s.steps,z=s.front-i*s.depth;
  block(root,white,s.x,y/2,z-(s.depth+.06)/2,s.width,y,s.depth+.06,.055);
  art.box(root,gold,s.x,y-.14,z+.02,s.width,.085,.094);
 }
 const {front,landing,top}=mainStairs,run=front-landing,length=Math.hypot(top,run);
 art.box(root,white,112,top/2,(landing-119)/2,mainStairs.width,top,landing+119);
 for(const side of [-1,1]){
  const stairRail=build.rail(root,V(112+side*23.4,1,front),V(112+side*23.4,top+1,landing),gold,crystal,true,5);
  stairRail.rotation.order='YXZ';stairRail.rotation.x=-Math.atan2(top,run);
  const parapet=frame(root,112+side*23.4,top/2+.33,(front+landing)/2);
  parapet.rotation.x=Math.atan2(top,run);
  art.box(parapet,white,0,0,0,2.4,1.37,length);
  art.box(parapet,gold,0,.76,0,2.52,.2,length);
  for(let k=0;k<6;k++){
   const trim=art.panel(parapet,0,0,.88,(k-2.5)*length/6,length/6,1.71,.098);
   trim.rotation.set(-Math.PI/2,0,Math.PI/2);
  }
  // Cover the exposed triangular ends of the stair flight in graduated relief.
  for(let j=0;j<10;j++){
   const h=top*(j+.42)/10,z=front-run*(j+.5)/10;
   const bay=frame(root,112+side*23.63,0,z,side*Math.PI/2);
   art.panel(bay,1,0,h/2,0,h,run/10-.08,.43).rotation.z=Math.PI/2;
   art.box(bay,gold,-run/20,h/2,0,.15,h,.62);
   if(j%3===0)art.shaft(bay,0,0,0,h,.52,false);
  }
 }
 
 for(const [row,t] of terraces.entries())for(let j=0;j<7+row*2;j++){
  const x=(j-(6+row*2)/2)*76+(row%2)*22,z=t.z-12;
  if(row===0&&x>10||row===0&&x< -80&&x> -210)continue;
  palace(x,t.y,z,1.05+row*.11);
 }
 for(const [x,y,z,s] of [[-94,0,4,1.2],[174,0,0,1.15],[-95,7,-121,1.0],[210,7,-120,1.1]]){palace(x,y,z,s);}


 const updateTemples=repeatTemple(root,distantTemple,placements);
 art.gate(frame(root,0,0,-83),blue,true);
 art.canopy(root);
 build.pool(root,(pool.left+pool.right)/2,(pool.far+pool.near)/2,pool.right-pool.left,pool.near-pool.far,gold,crystal,b.waters,false,{bridgeZ:bridge.z,bridgeWidth:bridge.width});
 jadeBridge(root,art);
 distantGalleries(root,art,blue);
 lotusPond(root);
 for(const side of [-1,1]){
  const {start,step,bays}=avenueRail;
  const rail=(from:number,to:number)=>build.rail(root,V(side*44,.08,start-step*from),V(side*44,.08,start-step*to),gold,crystal,true,9);
  if(side<0)rail(0,bays);
  else {rail(0,bridgeApproach.from);rail(bridgeApproach.to,bays);}
  art.balustrade(root,side);
 }
 art.beads.finish(root);
 const garden=plantGardens(root,terraces,{tree,grove,flowers});
 const textures=[floorMap,tree,grove,flowers,trim,facadeMap,roofMap,skyMap];
 const ready=Promise.all([...textures.map(textureReady),landscapeMaterialsReady()]).then(()=>{});
 b.waters.push(polishedCourt(root,small,floorMap,ready));
 root.userData.referenceHeaven={
  reference:'content/art-reference/manifestations-avici-heaven-20261213/heaven-reference.png',
  openPlaza:{x:[-38,38],z:[-70,140],groundY:0},pavilions:placements.length+1,terraces:terraces.length,
  mainPalace:temple.position.toArray(),blossomTree:floweringTree,reflectiveMarble:true,reflectivePond:true,
  gardenPlants:garden.count,artistic:'保留原有宫阙模型，晶柱、斗栱、珠帘与池莲为立体构件。花树、牡丹和云天使用贴图，侧背面与尺度根据单幅参考图补全。'
 };
 const groundHeight=(x:number,z:number)=>{
  let y=walkingHeight(x,z);
  for(const m of placements){
   const e=m.elements,scale=e[0],dx=x-e[12],dz=z-e[14];
   if(Math.abs(dx)>13*scale||Math.abs(dz)>13*scale)continue;
   const height=pavilionFloor(dx/scale,dz/scale);
   if(height>0)y=Math.max(y,e[13]+scale*height);
  }
  return y;
 };
 const eye=small?V(16,32,222):V(11,21,184);
 const target=small?V(48,37,-150):V(-13.6,38,-160);
 const result:BuiltScene={
  root:b.finish(),anchors:[],eye,target,extent:1150,sky:'#bccff1',water:b.waters,
  fogDensity:.00087,exposure:.91,stars:false,orbitPolarMax:Math.PI*.61,fov:small?72:Math.min(69,42.45*Math.max(1,1.76*innerHeight/innerWidth)),
  groundHeight,walkStart:V(0,2.1,126),walkHeading:0,travelSpeed:15,ready,
  update:camera=>{garden.faceCamera(camera);updateTemples(camera);},
  lighting:{sun:[-545,640,150],target:[0,8,-55],color:'#ffe7c9',intensity:3.95,ambient:.62,fill:.47,fxaa:true,shadowSpan:253,
   environment:'/atlas-materials/clouded-dawn.hdr',rotation:3.4,clearGoldSky:true,bloom:.149}
 };
 cloudVault(root,skyMap);courtHighlights(root);
 return result;
}
