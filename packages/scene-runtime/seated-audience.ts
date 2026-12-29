import * as T from 'three';
import {Craft,batchStatic} from './geometry.ts';
import {sceneTexture} from './texture-resources.ts';
import {listenerPosition,visibleListeners,type Listener} from '../dialogue-runtime/presence.ts';

const SOURCE='cast/seated-listeners.png';
function seatPetal(angle:number){
 const points:number[]=[],indices:number[]=[],rows=12,cols=8;
 for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
  const u=i/rows,v=j/cols*2-1,width=Math.pow(Math.sin(Math.PI*u),.7)*.24,r=.18+u*.62;
  points.push(Math.cos(angle)*r-Math.sin(angle)*v*width,.035+.23*Math.sin(u*Math.PI*.75)-.055*v*v*Math.sin(Math.PI*u),Math.sin(angle)*r+Math.cos(angle)*v*width);
 }
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;indices.push(a,b,a+1,a+1,b,b+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export type AudienceMember={id:string;label:string;companion:boolean;cell:number;position:[number,number,number];support:'蒲团'|'莲台'};
export function seatedAudience(environment:string,labels:readonly string[],seed:number,listeners:Listener[],self:string){
 const root=new T.Group(),supports=new T.Group(),figures=new T.Group(),c=new Craft();root.name='seated-listening-assembly';root.add(supports,figures);
 const count=labels.length,visible=visibleListeners(listeners,self,count,environment==='heaven'?63:20);
 const members:AudienceMember[]=[...labels.map((label,i)=>({id:`companion-${i}`,label,companion:true})),...visible.map(p=>({id:p.id,label:p.label,companion:false}))].map((p,i)=>{
  const position=listenerPosition(i+1,environment);return {...p,cell:(seed+i)%4,position,support:position[1]>1||i%3===0?'莲台':'蒲团'};
 });
 const cloth=c.mat('#ddd6bd',.03,.89),trim=c.mat('#c8b88b',.18,.6),lotus=c.mat('#f1dce5',.08,.55),inner=c.mat('#fff6eb',.07,.57);lotus.side=T.DoubleSide;
 const map=sceneTexture(SOURCE),material=new T.MeshBasicMaterial({map,alphaTest:.16,side:T.DoubleSide,toneMapped:false});
 function support(at:[number,number,number],kind:string){
  const base=new T.Group();base.position.fromArray(at);supports.add(base);
  const profile=[new T.Vector2(0,0),new T.Vector2(.48,0),new T.Vector2(.61,.055),new T.Vector2(.64,.13),new T.Vector2(.59,.23),new T.Vector2(.43,.26),new T.Vector2(0,.26)];
  const pad=c.mesh(base,new T.LatheGeometry(profile,40),kind==='莲台'?inner:cloth);pad.scale.z=.8;
  if(kind==='莲台')for(let j=0;j<12;j++)c.mesh(base,seatPetal(j/12*Math.PI*2),lotus);
  else for(const r of[.40,.46,.52,.58]){const ring=c.ring(base,trim,[0,.245,0],r,.006);ring.rotation.x=-Math.PI/2;ring.scale.y=.8;}
 }
 for(const member of members){
  const [x,y,z]=member.position;support(member.position,member.support);
  // UVs remove transparent padding only; preserve the original generated image.
  const height=1.38,width=height*520/674,g=new T.PlaneGeometry(width,height),uv=g.getAttribute('uv');
  for(let j=0;j<uv.count;j++)uv.setXY(j,(member.cell*543+8+uv.getX(j)*520)/2172,(724-689+uv.getY(j)*674)/724);
  g.translate(0,height/2,0);const person=new T.Mesh(g,material);person.position.set(x,y+.255,z);person.rotation.y=Math.atan2(x,z+(environment==='heaven'?18:5))*.5;
  person.userData={...member,anonymous:true,source:SOURCE,nearParticipant:true,height};figures.add(person);
 }
 // The viewer is the camera, with a cushion below the seated eye position.
 support(listenerPosition(0,environment),'蒲团');batchStatic(supports);
 root.userData.members=members;root.userData.visitors=figures;root.userData.onlineVisible=visible.length;root.userData.companions=count;root.userData.supportCount=members.length+1;
 root.userData.artistic='匿名坐姿背面立绘与独立蒲团、莲台；陪伴会众不计入真实在线人数。';return root;
}
