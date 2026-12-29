import * as T from 'three';
import {Craft,seeded,batchStatic} from './geometry.ts';
const vertex='varying vec3 p;varying vec2 v;uniform float time;void main(){p=position;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function earth(c:Craft,root:T.Group,sea=false){
 const mat=new T.ShaderMaterial({uniforms:{time:{value:0},base:{value:new T.Color(sea?'#51463d':'#ac8056')}},vertexShader:vertex,fragmentShader:'varying vec3 p;uniform vec3 base;void main(){float grit=sin(p.x*13.1+p.z*7.2)*sin(p.x*4.3-p.z*9.7)*.035;float sand=sin(p.x*.27+sin(p.z*.19)*2.)*.055;gl_FragColor=vec4(base*(.93+sand+grit),1.);\n#include <colorspace_fragment>\n}'});
 c.mesh(root,new T.CylinderGeometry(sea?13:130,sea?15:130,sea?1.5:.5,sea?24:96),mat,[0,sea?-.55:-.25,sea?2:0]);
}
function pot(c:Craft,root:T.Group,x:number,z:number,scale=1){const points=[[.1,0],[.4,.08],[.52,.4],[.5,.7],[.23,.96],[.22,1.08],[.28,1.1]].map(([r,y])=>new T.Vector2(r,y));const m=c.mesh(root,new T.LatheGeometry(points,20),c.mat('#a26d4d',0,.92),[x,0,z]);m.scale.setScalar(scale);}
function lamp(c:Craft,root:T.Group,x:number,z:number,y=0){const brass=c.mat('#916133',.45,.42);c.cylinder(root,brass,[x,y+.23,z],.35,.14,.18);c.cylinder(root,brass,[x,y+.1,z],.08,.16,.2);c.sphere(root,new T.MeshBasicMaterial({color:'#ffe9af'}),[x,y+.43,z],[.045,.16,.045],10);}
function stupa(c:Craft,root:T.Group,x:number,z:number,size=1){
 const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(size);root.add(g);const wall=c.mat('#bd916c',0,.9),edge=c.mat('#d3ad83',0,.8);
 for(let i=0;i<3;i++)c.cylinder(g,edge,[0,.2+i*.28,0],3.9-i*.18,4.05-i*.18,.28,64);
 c.mesh(g,new T.SphereGeometry(3.65,48,24,0,Math.PI*2,0,Math.PI/2),wall,[0,.76,0]);
 c.mesh(g,new T.BoxGeometry(1.15,.7,1.15),edge,[0,4.5,0]);c.cylinder(g,wall,[0,5.1,0],.08,.09,1.3);
 for(let i=0;i<3;i++)c.cylinder(g,edge,[0,4.9+i*.36,0],.85-i*.18,.92-i*.18,.13,32);
 for(let i=0;i<32;i++){const a=i/32*Math.PI*2;c.mesh(g,new T.BoxGeometry(.14,1,.22),edge,[Math.sin(a)*4.8,.5,Math.cos(a)*4.8]);}
 for(const y of [.35,.75]){const ring=c.ring(g,edge,[0,y,0],4.8,.06);ring.rotation.x=Math.PI/2;}
}
function tree(c:Craft,root:T.Group,x:number,z:number,size=1){
 const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(size);root.add(g);const rng=seeded(Math.round((x+100)*70+z)),wood=c.mat('#5b4937',0,.95);
 c.tube(g,wood,[[0,0,0],[-.3,2,.1],[.2,4,0],[.1,6,0]],.35);
 const shape=new T.Shape();shape.moveTo(0,0);shape.bezierCurveTo(-.2,.22,-.22,.6,0,.85);shape.bezierCurveTo(.22,.6,.2,.22,0,0);const leafGeo=new T.ShapeGeometry(shape,4),leafMat=c.mat('#788352',0,.9);leafMat.side=T.DoubleSide;
 for(let b=0;b<12;b++){const a=b*2.4,len=2.3+rng()*1.8,y=2.5+rng()*3.5,xx=Math.cos(a)*len,zz=Math.sin(a)*len;c.tube(g,wood,[[0,y-1,0],[xx*.5,y,zz*.5],[xx,y+.5,zz]],.07);
  for(let j=0;j<24;j++){const angle=rng()*Math.PI*2,r=rng()*1.5;const leaf=c.mesh(g,leafGeo,leafMat,[xx+Math.cos(angle)*r,y+.5+rng()*.8,zz+Math.sin(angle)*r]);leaf.rotation.set(rng()*Math.PI,rng()*Math.PI*2,rng()*Math.PI*2);leaf.scale.setScalar(.8+rng()*.5);}
 }
}
function columns(c:Craft,root:T.Group){const plaster=c.mat('#c6a77e',0,.9),brick=c.mat('#9a7153',0,.94);for(const x of [-7,7])for(const z of [-9,-2,5]){c.cylinder(root,plaster,[x,3,z],.42,.58,6,20);for(const y of [.25,5.75])c.cylinder(root,brick,[x,y,z],.72,.72,.35,20);}for(const x of [-7,7])c.mesh(root,new T.BoxGeometry(1, .7,17),brick,[x,6.2,-2]);c.mesh(root,new T.BoxGeometry(15,.7,1),brick,[0,6.2,-9]);}
function steam(root:T.Group){
 const uniforms={time:{value:0}};const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:vertex,fragmentShader:`varying vec2 v;uniform float time;void main(){float waves=sin(v.x*21.+time*.12+sin(v.y*7.))*sin(v.x*8.-v.y*9.-time*.08);float a=(.3+waves*.13)*sin(v.y*3.14159)*smoothstep(0.,.1,v.x)*(1.-smoothstep(.9,1.,v.x));gl_FragColor=vec4(.55,.63,.59,a);}`});
 for(let i=0;i<4;i++){const m=new T.Mesh(new T.PlaneGeometry(190,14),mat);m.position.set(0,3+i*1.5,-25-i*18);root.add(m);}
 return uniforms;
}
export function storyEnvironment(c:Craft,kind:string){
 const root=new T.Group();root.name=kind;earth(c,root,(kind==='sea'||kind==='hell'));const rng=seeded(291),wall=c.mat('#b79470',0,.95),brick=c.mat('#916b50',0,.93);
 const update:{time:{value:number}}[]=[];
 if((kind==='sea'||kind==='hell')){
  const rockMat=c.mat('#3b3c3b',.12,.94);
  for(let i=0;i<62;i++){const a=i/62*Math.PI*2,r=47+rng()*47,h=9+rng()*28;const geo=new T.ConeGeometry(5+rng()*9,h,5,3),pos=geo.getAttribute('position');for(let k=0;k<pos.count;k++)pos.setX(k,pos.getX(k)+Math.sin(pos.getY(k)*.8)*1.2);geo.computeVertexNormals();const rock=c.mesh(root,geo,rockMat,[Math.sin(a)*r,h*.5-2,Math.cos(a)*r]);rock.rotation.y=a;}
  for(let i=0;i<18;i++){const a=i*2.4;const rock=c.mesh(root,new T.IcosahedronGeometry(1,1),rockMat,[Math.sin(a)*(9+rng()*4),-.3,Math.cos(a)*(8+rng()*3)+2],[2+rng()*2,.6+rng(),1+rng()]);rock.rotation.y=a;}
  const water=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:'varying vec3 p;uniform float time;void main(){p=position;vec3 q=position;q.z+=sin(p.x*.45-time*.7)*.2+cos(p.y*.32+time*.4)*.18;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',fragmentShader:'varying vec3 p;uniform float time;void main(){float w=sin(p.y*.75+sin(p.x*.24+time*.4)*2.-time*.9);float heat=pow(max(0.,w),14.);float ripples=sin(p.x*.3-time*.32)*sin(p.y*1.2+time*.5)*.04;vec3 c=mix(vec3(.12,.16,.16),vec3(.83,.28,.11),heat*.6);c+=ripples;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'});
  const plane=c.mesh(root,new T.PlaneGeometry(320,320,100,100),water,[0,-.8,-20]);plane.rotation.x=-Math.PI/2;plane.name='water';
  batchStatic(root);update.push(steam(root));
  const embersGeo=new T.BufferGeometry(),positions=new Float32Array(100*3);for(let i=0;i<100;i++){positions[i*3]=(rng()-.5)*85;positions[i*3+1]=rng()*18;positions[i*3+2]=(rng()-.5)*90;}embersGeo.setAttribute('position',new T.BufferAttribute(positions,3));const emberMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},vertexShader:'uniform float time;void main(){vec3 p=position;p.y=mod(p.y+time*.5,22.);p.x+=sin(p.y+time*.2);vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;gl_PointSize=clamp(35./-view.z,1.,3.);}',fragmentShader:'void main(){float a=1.-smoothstep(.05,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.6,.2,a*.65);}'});root.add(new T.Points(embersGeo,emberMat));update.push(emberMat.uniforms as {time:{value:number}});
 }else{
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2,r=85+rng()*20;c.mesh(root,new T.SphereGeometry(1,12,8),c.mat(i%2?'#8d9274':'#929a85',0,1),[Math.sin(a)*r,-3,Math.cos(a)*r],[18+rng()*17,6+rng()*12,20+rng()*13]);}
  if(kind==='courtyard'){
   tree(c,root,5,-7,1.8);tree(c,root,-13,-10,1.8);tree(c,root,17,-25,2);stupa(c,root,-13,-25,1.4);stupa(c,root,18,-35,1.9);
   c.mesh(root,new T.BoxGeometry(7,.7,5),wall,[1,.2,-4]);
   for(let i=0;i<26;i++){const x=(rng()-.5)*22,z=(rng()-.5)*26;const slab=c.mesh(root,new T.CylinderGeometry(1,1,.07,5),c.mat(i%2?'#c1a47d':'#ac906f',0,.95),[x,.02,z],[1.4,1,.9]);slab.rotation.y=rng()*6;}
  }else if(kind==='temple'){
   columns(c,root);stupa(c,root,-18,-24,1.7);stupa(c,root,18,-30,1.3);tree(c,root,-14,-8,1.5);tree(c,root,20,-14,1.6);
   c.mesh(root,new T.BoxGeometry(10,8,.6),wall,[0,4,-5.4]);for(const x of [-5.1,5.1])c.mesh(root,new T.BoxGeometry(.4,8.5,.9),brick,[x,4.2,-5.4]);
   c.mesh(root,new T.BoxGeometry(6.8,.55,2),brick,[0,.6,-2.8]);for(const x of [-2.3,2.3])lamp(c,root,x,-2.8,.9);pot(c,root,4,-1,1.4);pot(c,root,-5,3,1);
   for(let i=0;i<18;i++){const flower=c.sphere(root,c.mat(i%2?'#d6a640':'#e6ba8c',0,.8),[(rng()-.5)*4,1,-2.8+(rng()-.5)*.7],[.12,.07,.12],8);flower.rotation.y=rng()*6;}
  }else{
   c.mesh(root,new T.BoxGeometry(17,.25,15),wall,[0,-.05,-2.5]);c.mesh(root,new T.BoxGeometry(17,6.8,.4),wall,[0,3.3,-8]);
   c.mesh(root,new T.BoxGeometry(.4,6.8,13),wall,[-8.4,3.3,-1.7]);c.mesh(root,new T.BoxGeometry(.4,6.8,7),wall,[8.4,3.3,-4.5]);
   const wood=c.mat('#614d3a',0,.95);for(const x of [-8,-4,0,4,8])c.mesh(root,new T.BoxGeometry(.22,.28,14),wood,[x,6.8,-1.8]);
   for(let i=0;i<7;i++)c.mesh(root,new T.BoxGeometry(17,.12,.12),wood,[0,6.9,-7+i*2]);
   const rug=c.mesh(root,new T.BoxGeometry(5,.07,4),c.mat('#9b7c4c',0,1),[0,.13,-1]);rug.rotation.y=.12;
   for(let i=0;i<35;i++)c.mesh(root,new T.BoxGeometry(4.9,.025,.023),c.mat(i%2?'#b29a6c':'#766347',0,1),[0,.18,-3+i*.11]);
   pot(c,root,-5,-6,1.6);pot(c,root,6,-4,1.2);c.mesh(root,new T.BoxGeometry(2,.8,1.2),wood,[-4,.4,-.5]);lamp(c,root,-4,-.5,.9);
   const lampLight=new T.PointLight('#ffc171',25,18,1.6);lampLight.position.set(-4,2,-.5);root.add(lampLight);
  }
  batchStatic(root);
 }
 root.userData.tick=(time:number)=>update.forEach(u=>u.time.value=time);return root;
}
