import * as T from 'three';
import conversations from '../../content/world-atlas/sukhavati-conversations.json';
import type {BuiltScene,WorldInteraction} from './models';

export function addConversations(model:BuiltScene,art:(name:string)=>Promise<T.Texture>,figure:(map:T.Texture,cell:number,h:number)=>T.Mesh){
 const root=new T.Group();root.name='池畔十处会友';model.root.add(root);let alive=true,clock=0;
 model.root.userData.disposables.push({dispose:()=>{alive=false;}});
 const centers=conversations.groups.map((_,i)=>new T.Vector3((i%5-2)*(i<5?57:84),0,i<5?200:60));
 const interactions:WorldInteraction[]=conversations.groups.map((g,i)=>({id:'conversation-'+g.id,title:g.title,topic:'conversation',conversation:g.id,at:centers[i].clone().add(new T.Vector3(0,15,0)),turn:0,speaker:g.turns[0][0],line:g.turns[0][1]}));model.interactions!.push(...interactions);
 const actors:{mesh:T.Mesh;base:T.Vector3;group:number;member:number}[]=[],crowd:{batch:T.InstancedMesh;index:number;h:number;phase:number;fly:boolean;position:T.Vector3}[]=[],batches:T.InstancedMesh[]=[];
 const ready=Promise.all([art('sukhavati-visitors-v1'),art('sukhavati-sages-v1')]).then(([visitors,sages])=>{
  if(!alive)return;
  // A hundred additional passers-by share four instanced batches.
  for(const [cell,count,fly] of [[0,29,false],[1,29,false],[3,28,false],[4,14,true]] as const){
   const template=figure(visitors,cell,1),batch=new T.InstancedMesh(template.geometry,template.material,count);batch.instanceMatrix.setUsage(T.DynamicDrawUsage);batch.frustumCulled=false;root.add(batch);batches.push(batch);
   for(let j=0;j<count;j++)crowd.push({batch,index:j,h:fly?10+(j%4):7.5+(j%3)*.6,phase:crowd.length*2.399,fly,position:new T.Vector3()});
  }
  conversations.groups.forEach((group,index)=>{
   group.members.forEach((member,m)=>{
    const h=12+(m%2)*.8,mesh=figure(member.atlas==='sages'?sages:visitors,member.cell,h),angle=m*Math.PI/2+.35;
    const base=centers[index].clone().add(new T.Vector3(Math.cos(angle)*8,h/2,Math.sin(angle)*5));mesh.name=member.name;mesh.position.copy(base);root.add(mesh);actors.push({mesh,base,group:index,member:m});
   });
   const ring=new T.Mesh(new T.RingGeometry(10.7,10.9,64),new T.MeshStandardMaterial({color:'#c99c36',metalness:.85,roughness:.25,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.copy(centers[index]).add(new T.Vector3(0,.035,0));root.add(ring);
  });
 });
 const oldReady=model.ready;model.ready=Promise.all([oldReady,ready]).then(()=>{});const oldUpdate=model.update!,oldReview=model.root.userData.lifeReview,dummy=new T.Object3D();
 model.update=(camera,dt,reduced)=>{
  oldUpdate(camera,dt,reduced);if(!reduced)clock+=dt;
  conversations.groups.forEach((group,i)=>{const item=interactions[i],turn=Math.floor((clock+i*1.8)/6.5)%group.turns.length;item.turn=turn;item.speaker=group.turns[turn][0];item.line=group.turns[turn][1];});
  for(const {mesh,base,group,member} of actors){
   mesh.position.copy(base);const speaker=conversations.groups[group].members[member].name===interactions[group].speaker,phase=group*1.9+member;
   mesh.position.y+=Math.sin(clock*(speaker?1.6:.6)+phase)*(speaker?.08:.025);mesh.rotation.z=speaker?Math.sin(clock*1.4+phase)*.014:0;
   mesh.rotation.y=Math.atan2(camera.position.x-mesh.position.x,camera.position.z-mesh.position.z);(mesh.material as T.MeshBasicMaterial).opacity=speaker?1:.94;
  }
  for(const person of crowd){const {phase,h,fly,batch,index,position}=person,a=phase+clock*(fly?.012:.018),r=fly?220+(phase%9)*42:135+(phase%9)*26;
   position.set(Math.cos(a)*r,h/2+(fly?45+(phase%6)*15:0),fly?-260+Math.sin(a)*r*.65:85+Math.sin(a)*(145+r*.35));
   if(!fly){if(Math.abs(position.x)<76&&position.z<30&&position.z> -110)position.x=Math.sign(position.x||1)*78;for(const center of centers){const dx=position.x-center.x,dz=position.z-center.z,len=Math.hypot(dx,dz);if(len<17){position.x=center.x+(dx/(len||1))*17;position.z=center.z+(dz/(len||1))*17;}}position.y+=model.groundHeight?.(position.x,position.z)??0;}
   dummy.position.copy(position);dummy.scale.setScalar(h);dummy.rotation.set(0,Math.atan2(camera.position.x-position.x,camera.position.z-position.z),0);dummy.updateMatrix();batch.setMatrixAt(index,dummy.matrix);
  }
  batches.forEach(batch=>batch.instanceMatrix.needsUpdate=true);
 };
 model.root.userData.lifeReview=()=>{const previous=oldReview();return {...previous,count:previous.count+actors.length+crowd.length,walkers:previous.walkers+crowd.filter(p=>!p.fly).length,flying:previous.flying+crowd.filter(p=>p.fly).length,conversing:actors.length,conversationGroups:conversations.groups.length,groups:interactions.map(i=>({id:i.conversation,speaker:i.speaker,line:i.line,turn:i.turn,position:i.at.toArray()}))};};
}
