import * as T from 'three';
import type {BuiltScene,WorldInteraction} from './models';
import {addConversations} from './conversation-crowds';

const cached=new Map<string,Promise<T.Texture>>();
function art(name:string){if(!cached.has(name))cached.set(name,new T.TextureLoader().loadAsync('/atlas-people/'+name+'.png').then(t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}));return cached.get(name)!;}
function figure(map:T.Texture,cell:number,h:number,columns=3,rows=2){
 const image=map.image as HTMLImageElement,aspect=(image.width/columns)/(image.height/rows),geo=new T.PlaneGeometry(h*aspect,h,4,8),uv=geo.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+cell%columns)/columns,(uv.getY(i)+rows-1-Math.floor(cell/columns))/rows);
 const mat=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.08,opacity:.94,side:T.DoubleSide,toneMapped:false});return new T.Mesh(geo,mat);
}
function aura(root:T.Group,height:number){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d')!,gr=ctx.createRadialGradient(128,128,15,128,128,128);gr.addColorStop(0,'rgba(255,222,117,.55)');gr.addColorStop(.42,'rgba(255,211,98,.24)');gr.addColorStop(1,'rgba(255,191,67,0)');ctx.fillStyle=gr;ctx.fillRect(0,0,256,256);const map=new T.CanvasTexture(c);root.userData.ownedTextures=[map];
 const halo=new T.Sprite(new T.SpriteMaterial({map,color:new T.Color('#ffe6a0').multiplyScalar(1.4),transparent:true,opacity:.6,depthWrite:false}));halo.position.set(0,height*.7,-6);halo.scale.set(height*1.25,height*1.25,1);root.add(halo);
}
export function populatePureland(model:BuiltScene){
 const root=new T.Group();root.name='极乐游众';model.root.add(root);let alive=true;model.root.userData.disposables??=[];model.root.userData.disposables.push({dispose:()=>{alive=false;for(const t of root.userData.ownedTextures??[])t.dispose();}});
 const interactions:WorldInteraction[]=[{id:'guide',title:'莲池引路人',topic:'lotus',at:new T.Vector3(-72,5,60)},{id:'walker',title:'宝林行者',topic:'groves',at:new T.Vector3(70,5,55)},{id:'sky-traveler',title:'乘莲游众',topic:'sky',at:new T.Vector3(105,18,-30)},{id:'amitabha',title:'阿弥陀佛 · 观佛身相',topic:'amitabha',at:new T.Vector3(0,480,-1900)}];model.interactions=interactions;
 const actors:{mesh:T.Mesh;kind:'guide'|'walker'|'fly'|'pilgrim'|'buddha';phase:number;h:number;interaction?:WorldInteraction}[]=[];let clock=0;
 const ready=Promise.all([art('sukhavati-visitors-v1'),art('amitabha-radiant-v1')]).then(([visitors,buddha])=>{
  if(!alive)return;
  const big=figure(buddha,0,720,1,1);big.position.set(0,360,-1900);big.name='阿弥陀佛彩绘法相';root.add(big);actors.push({mesh:big,kind:'buddha',h:720,phase:0,interaction:interactions[3]});
  const glow=new T.Group();glow.position.z=-1908;root.add(glow);aura(glow,720);root.userData.ownedTextures=glow.userData.ownedTextures;
  for(let i=0;i<52;i++){
   const fly=i>=34,h=i<2?6:fly?7.8+(i%3)*1.1:4.2+(i%3)*.25,cell=fly?4:[0,1,3][i%3],mesh=figure(visitors,cell,h);mesh.name=fly?'乘莲游众':'园中行者';root.add(mesh);
   const kind=i===0?'guide':i===1?'walker':fly?'fly':'pilgrim',interaction=i===0?interactions[0]:i===1?interactions[1]:i===34?interactions[2]:undefined;actors.push({mesh,kind,phase:i*2.399,h,interaction});
  }
 });
 const oldReady=model.ready;model.ready=Promise.all([oldReady,ready]).then(()=>{});
 model.update=(camera,dt,reduced)=>{
  if(!reduced)clock+=dt;
  for(const actor of actors){const {mesh,kind,h,phase,interaction}=actor;
   if(kind==='guide'){mesh.position.set(-75+Math.sin(clock*.1)*3,h/2,20+Math.cos(clock*.1)*3);}
   else if(kind==='walker'){mesh.position.set(77+Math.sin(clock*.08)*5,h/2,-70+Math.cos(clock*.08)*12);}
   else if(kind==='fly'){
    const close=Boolean(interaction),r=close?95:230+(phase%8)*50,a=phase+clock*(close?.015:.01);mesh.position.set(Math.cos(a)*r,h/2+(close?18:35+(phase%7)*12)+Math.sin(clock*.4+phase)*1.5,(close?-160:-80)+Math.sin(a)*r*.6);
   }else if(kind==='pilgrim'){
    const a=phase+clock*.014,r=105+Math.floor(phase/20)*42;mesh.position.set(Math.cos(a)*r,h/2+Math.abs(Math.sin(clock*2+phase))*.035,-30+Math.sin(a)*(110+r*.3));
   }
   mesh.rotation.y=Math.atan2(camera.position.x-mesh.position.x,camera.position.z-mesh.position.z);
   if(interaction)interaction.at.copy(mesh.position).add(new T.Vector3(0,kind==='buddha'?-h*.43:h*.55,0));
  }
 };
 model.root.userData.lifeReview=()=>({count:actors.length,walkers:actors.filter(a=>['guide','walker','pilgrim'].includes(a.kind)).length,flying:actors.filter(a=>a.kind==='fly').length,buddha:actors.some(a=>a.kind==='buddha'),positions:actors.filter(a=>a.interaction).map(a=>({kind:a.kind,position:a.mesh.position.toArray()})),time:clock});
 addConversations(model,art,figure);
 return model;
}
