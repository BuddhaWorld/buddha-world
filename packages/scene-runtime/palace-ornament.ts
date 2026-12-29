import * as T from 'three';
import {Craft} from './geometry.ts';
function jewel(c:Craft,root:T.Group,x:number,y:number,z:number,size=.17){
 const gold=c.mat('#bd8b32',.65,.38),jade=c.mat('#439b9b',.35,.28),g=new T.Group();g.position.set(x,y,z);root.add(g);
 c.mesh(g,new T.TorusGeometry(size,.019,5,20),gold);
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;const petal=c.sphere(g,gold,[Math.sin(a)*size*1.15,Math.cos(a)*size*1.15,0],[size*.22,size*.44,size*.13],10);petal.rotation.z=-a;}
 c.mesh(g,new T.OctahedronGeometry(size*.52),jade,[0,0,.04],[1,1.3,.5]);
}
export function ornateCanopy(c:Craft,root:T.Group){
 const gold=c.mat('#d5a03c',.66,.35),dark=c.mat('#986420',.48,.5),ivory=c.mat('#f9e4b7',.28,.4),rose=c.mat('#da9c91',.24,.45),jade=c.mat('#56a5a6',.25,.35);
 for(const x of [-9,9])for(const z of [-9,-16]){
  // 柱身缠枝与层叠柱头，细节依附结构，不占据人物的中央区域。
  for(const phase of [0,Math.PI]){
   const points=Array.from({length:49},(_,i)=>{const y=1.5+i/48*10.7,a=phase+i/48*Math.PI*7;return[x+Math.sin(a)*.45,y,z+Math.cos(a)*.45];});c.tube(root,gold,points,.028);
  }
  for(let i=0;i<9;i++){const y=2.4+i*1.02;for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const leaf=c.sphere(root,i%2?gold:dark,[x+Math.sin(a)*.47,y,z+Math.cos(a)*.47],[.075,.16,.035],10);leaf.rotation.y=a;leaf.rotation.z=.3;}}
  for(let tier=0;tier<4;tier++){const y=12.65+tier*.24;c.cylinder(root,tier%2?gold:dark,[x,y,z],.62+tier*.13,.58+tier*.13,.15,24);for(let i=0;i<8;i++){const a=i/8*Math.PI*2;c.sphere(root,ivory,[x+Math.sin(a)*(.69+tier*.10),y,z+Math.cos(a)*(.69+tier*.10)],[.055,.10,.055],8);}}
  for(const y of [2.1,5.8,9.5])jewel(c,root,x,y,z+.49,.21);
  // 柱梁相接处的卷草撑拱。
  for(const direction of [-1,1])c.tube(root,gold,[[x,11.6,z],[x+direction*.35,12.1,z],[x+direction*.9,12.4,z],[x+direction*1.1,12.9,z],[x+direction*.85,13.12,z]],.065);
 }
 for(const z of [-8.62,-15.62]){
  // 两层垂珠与宝石坠子。
  for(let i=0;i<20;i++){
   const x=-9.5+i,drop=.30+Math.sin(i*.9)**2*.55;
   c.tube(root,dark,[[x,13.3,z],[x,12.85-drop,z]],.009);
   for(let j=0;j<6;j++)c.sphere(root,j%2?ivory:gold,[x,13.25-j*drop/6,z],[.03,.04,.03],8);
   const tassel=c.mesh(root,new T.OctahedronGeometry(.09),i%3===0?jade:rose,[x,12.78-drop,z],[.6,1.8,.6]);tassel.rotation.z=.15;
   if(i%2===0)jewel(c,root,x,13.53,z+.02,.16);
  }
  for(let i=-8;i<=8;i+=2)c.tube(root,gold,[[i-1,13.18,z],[i-.5,12.98,z],[i,12.9,z],[i+.5,12.98,z],[i+1,13.18,z]],.016);
 }
 const cloths:{value:number}[]=[];
 for(const x of [-10.3,10.3])for(const z of [-8.5,-15.5]){
  const time={value:0};cloths.push(time);
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,uniforms:{time,base:{value:new T.Color(z<-10?'#db9ca4':'#69b8c3')}},vertexShader:'varying vec2 v;uniform float time;void main(){v=uv;vec3 p=position;float hem=1.-v.y;p.z+=sin(v.y*7.+time*.35)*.09*hem;p.x+=sin(v.y*5.+time*.22)*.04*hem;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'varying vec2 v;uniform vec3 base;void main(){vec2 p=vec2((v.x-.5)*2.,fract(v.y*3.)*2.-1.);float a=atan(p.y,p.x),r=length(p);float lotus=1.-smoothstep(.018,.055,abs(r-(.38+.17*cos(a*6.))));float border=step(.45,abs(v.x-.5));float seam=pow(.5+.5*sin(v.x*95.),5.)*.07;vec3 color=mix(base,vec3(.98,.82,.42),max(lotus*.9,border));color+=seam;float hem=step(abs(v.x-.5)*.20,.97-v.y+.84);gl_FragColor=vec4(color,.57*hem);\n#include <colorspace_fragment>\n}'});
  const cloth=c.mesh(root,new T.PlaneGeometry(1.3,6.8,8,24),material,[x,9.2,z]);cloth.renderOrder=3;
  for(const side of [-1,1])c.tube(root,gold,[[x+side*.68,12.6,z],[x+side*.68,5.85,z]],.013);
  for(let i=0;i<9;i++){const xx=x-.6+i*.15;c.tube(root,gold,[[xx,5.85,z],[xx,5.6-(i%2)*.12,z]],.008);c.sphere(root,ivory,[xx,5.55-(i%2)*.12,z],[.025,.055,.025],8);}
 }
 root.userData.cloths=cloths;
 // 藻井内缘、檐角小塔与重叠莲纹。
 for(let i=0;i<5;i++){const ring=c.ring(root,i%2?dark:gold,[0,13.35-i*.08,-12.5],4.3-i*.34,.055);ring.rotation.x=Math.PI/2;ring.scale.z=.7;}
 for(const x of [-10.4,10.4])for(const z of [-17.2,-7.8]){
  c.cylinder(root,dark,[x,14.8,z],.08,.3,.8,12);for(let j=0;j<3;j++)c.cylinder(root,gold,[x,14.5+j*.24,z],.26-j*.06,.32-j*.06,.13,16);c.sphere(root,ivory,[x,15.3,z],[.09,.16,.09],10);
 }
}
export function palaceBalconies(c:Craft,p:T.Group,level:number,width:number){
 const gold=c.mat('#d8a13c',.62,.38),jade=c.mat('#69a9ad',.2,.48),dark=c.mat('#a27329',.48,.48),y=.5+level*5;
 for(const z of [-1,1]){
  for(let i=-4;i<=4;i++){
   const x=i*width*.078;const diamond=c.mesh(p,new T.TorusGeometry(width*.04,.018,4,16),gold,[x,y+1.0,z*width*.36]);diamond.scale.y=1.6;
   const bracket=c.mesh(p,new T.BoxGeometry(.16,.25,.25),dark,[x,y+3.55,z*width*.34]);bracket.rotation.z=.35;
   if(i%2===0){c.tube(p,gold,[[x,y+4.42,z*(width+.4)/2],[x,y+3.95,z*(width+.4)/2]],.012);c.mesh(p,new T.OctahedronGeometry(.08),jade,[x,y+3.88,z*(width+.4)/2],[.6,1.5,.6]);}
  }
 }
 for(const x of [-1,1])for(const z of [-1,1]){for(let j=0;j<3;j++)c.cylinder(p,j%2?dark:gold,[x*width*.36,y+3.52+j*.12,z*width*.33],.24+j*.04,.25+j*.04,.1,16);}
}
