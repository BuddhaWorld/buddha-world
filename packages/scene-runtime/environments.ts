import * as T from 'three';
import {manageOuterHalls} from './palace-distance.ts';
import {palaceBalconies} from './palace-ornament.ts';
import {hellEnvironment} from './hell-environments.ts';
import type {SceneSpec} from '../content-schema/index.ts';
import {storyEnvironment} from './story-v2.ts';
import {Craft,seeded,batchStatic} from './geometry.ts';
import {celestialGarden,ceremonialCanopy} from './celestial-palace.ts';
import {heavenLandscape,heavenCourtRail} from './heaven-landscape.ts';
import {finishHeaven,heavenStone} from './heaven-finishes.ts';

function roof(c:Craft,parent:T.Group,y:number,width:number,depth:number){
  const material=c.mat('#234fa7',.44,.26),gold=c.mat('#ffdc7d',0.65,0.3),positions:number[]=[],indices:number[]=[];
  const n=12;
  for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){
    const u=x/n*2-1,v=z/n*2-1,edge=Math.max(Math.abs(u),Math.abs(v));
    positions.push(u*width/2,y+(1-edge)*1.8+Math.pow(edge,7)*0.5,v*depth/2);
  }
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){const a=z*(n+1)+x,b=a+n+1;indices.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();material.side=T.DoubleSide;c.mesh(parent,g,material);
  for(const side of [-1,1]){
    c.tube(parent,gold,Array.from({length:25},(_,i)=>{const u=i/24*2-1;return[u*width/2,y+0.5+Math.pow(Math.abs(u),8)*0.25,side*depth/2];}),0.075);
    c.tube(parent,gold,Array.from({length:25},(_,i)=>{const v=i/24*2-1;return[side*width/2,y+0.5+Math.pow(Math.abs(v),8)*0.25,v*depth/2];}),0.075);
  }
  for(let i=1;i<12;i++){const u=i/12*2-1;c.tube(parent,gold,Array.from({length:13},(_,j)=>{const v=j/12*2-1,e=Math.max(Math.abs(u),Math.abs(v));return[u*width/2,y+(1-e)*1.8+Math.pow(e,7)*0.5+0.025,v*depth/2];}),0.014);}
  c.sphere(parent,gold,[0,y+2,0],[0.2,0.3,0.2]);
}

export function pavilion(c:Craft,parent:T.Group,at:number[],scale=1,levels=1,openFront=false){
  const p=new T.Group();p.position.fromArray(at);p.scale.setScalar(scale);parent.add(p);
  const stone=c.mat('#fff2d8',0.15),wood=c.mat('#e2b24d',0.55),gold=c.mat('#f8cc6a',0.65);
  c.cylinder(p,stone,[0,0.25,0],4.3,4.6,0.5,8);
  for(let level=0;level<levels;level++){
    const width=7-level*1.6,y=0.5+level*5;
    c.mesh(p,new T.BoxGeometry(width*.80,.20,width*.75),stone,[0,y-.02,0]);
    c.mesh(p,new T.BoxGeometry(width*.73,2.8,.12),stone,[0,y+1.8,-width*.34]);
    for(const side of [-1,1])c.mesh(p,new T.BoxGeometry(.12,.9,width*.67),stone,[side*width*.36,y+.45,0]);
    for(const x of [-1,1])for(const z of [-1,1]){
      c.cylinder(p,wood,[x*width*0.36,y+2,z*width*0.33],0.17,0.22,4);
      c.cylinder(p,gold,[x*width*0.36,y+0.3,z*width*0.33],0.25,0.29,0.15);
      c.cylinder(p,gold,[x*width*0.36,y+3.75,z*width*0.33],0.26,0.26,0.15);
    }
    for(const z of [-1,1]){c.mesh(p,new T.BoxGeometry(width*0.9,0.3,0.3),wood,[0,y+3.85,z*width*0.33]);
      if(openFront&&z===1)continue;
      c.mesh(p,new T.BoxGeometry(width*.72,.08,.12),gold,[0,y+.95,z*width*.33]);
      for(let k=-5;k<=5;k++){const x=k*width*.065;c.mesh(p,new T.BoxGeometry(.055,.9,.055),gold,[x,y+.48,z*width*.33]);const bracket=c.mesh(p,new T.BoxGeometry(.10,.47,.13),gold,[x,y+3.45,z*width*.33]);bracket.rotation.z=k%2?.55:-.55;}}
    for(let k=-3;k<=3;k++)c.mesh(p,new T.BoxGeometry(.045,2.7,.045),gold,[k*width*.09,y+2.05,-width*.33]);
    for(const yy of [y+.9,y+3.2])c.mesh(p,new T.BoxGeometry(width*.72,.07,.07),gold,[0,yy,-width*.33]);
    for(const side of [-1,1])for(let k=-2;k<=2;k++)c.mesh(p,new T.BoxGeometry(.045,1.5,.045),gold,[side*width*.36,y+1.6,k*width*.10]);
    roof(c,p,y+4,width+1,width+0.4);if(scale<=6.5)palaceBalconies(c,p,level,width);
  }
  return p;
}

function rail(c:Craft,root:T.Group,radius:number,start:number,end:number){
  const gold=c.mat('#dfbb6b',0.6),stone=c.mat('#e8d9b8',0.2);
  const count=Math.ceil((end-start)*radius/1.2);
  for(let i=0;i<=count;i++){const a=start+(end-start)*i/count,x=Math.cos(a)*radius,z=Math.sin(a)*radius;c.cylinder(root,stone,[x,0.65,z],0.1,0.14,1.3,12);c.sphere(root,gold,[x,1.35,z],[0.17,0.17,0.17],12);}
  for(const y of [0.5,1.1])c.tube(root,gold,Array.from({length:count+1},(_,i)=>{const a=start+(end-start)*i/count;return[Math.cos(a)*radius,y,Math.sin(a)*radius];}),0.055);
}

function lamp(c:Craft,parent:T.Group,x:number,z:number,y=0){
  const gold=c.mat('#b7965a',0.65),flame=new T.MeshBasicMaterial({color:'#f0cc86'});
  c.cylinder(parent,gold,[x,y+0.15,z],0.3,0.44,0.3);c.cylinder(parent,gold,[x,y+0.85,z],0.06,0.11,1.2);c.cylinder(parent,gold,[x,y+1.45,z],0.27,0.12,0.18);
  c.sphere(parent,flame,[x,y+1.67,z],[0.07,0.18,0.07],12);

}

function trees(c:Craft,root:T.Group,x:number,z:number,size=1){
  const p=new T.Group();p.position.set(x,0,z);p.scale.setScalar(size);root.add(p);
  const trunk=c.mat('#4b4836'),leaf=c.mat('#49685a');
  c.tube(p,trunk,[[0,0,0],[-0.3,2,0],[0.2,4,0],[-0.4,6,0]],0.27);
  for(let i=0;i<5;i++){const a=i*2.4,y=2+i*0.7;const xx=Math.cos(a)*(2-i*0.25),zz=Math.sin(a)*(1.7-i*0.2);c.tube(p,trunk,[[0,y-0.5,0],[xx*0.6,y,zz*0.6],[xx,y+0.3,zz]],0.08);c.sphere(p,leaf,[xx,y+0.5,zz],[1.6-i*0.1,0.48,1.05],12);}
  c.sphere(p,leaf,[-0.4,6,0],[1.2,0.55,1.2],12);
}

export function environment(c:Craft,kind:string,spec?:SceneSpec){
  if(kind==='hell'&&spec?.artwork)return hellEnvironment(c,spec.artwork);
  if(kind!=='heaven')return storyEnvironment(c,kind);
  const root=new T.Group();root.name=kind;
  const stone=c.mat('#fff4d8',0.12,0.68),gold=c.mat('#f1bd45',0.65,0.3);
  if(kind==='heaven'||kind==='courtyard'){
    const heaven=kind==='heaven',platformRadius=heaven?38:17;
    c.cylinder(root,heaven?heavenStone('#f3ddd7'):stone,[0,heaven?-.48:-.4,-1],platformRadius,platformRadius+.7,0.8,64);
    c.cylinder(root,c.mat('#e6bc60',0.5),[0,-0.95,-1],platformRadius+.4,platformRadius-.4,0.3,64);
    for(const r of heaven?[36.5,37.0]:[4.8,5,10,10.15,16.4]){const ring=c.ring(root,gold,[0,0.015,-1],r,0.024);ring.rotation.x=-Math.PI/2;}
    if(kind!=='heaven')for(let i=0;i<24;i++){const a=i/24*Math.PI*2;c.tube(root,c.mat('#baa878',0.3),[[Math.cos(a)*5,0.012,Math.sin(a)*5-1],[Math.cos(a)*16.4,0.012,Math.sin(a)*16.4-1]],0.012);}
    c.cylinder(root,stone,[0,heaven?.8:.4,heaven?-18:-4.5],heaven?10.5:4.1,heaven?11.4:4.8,heaven?1.6:.8,48);c.cylinder(root,gold,[0,heaven?1.65:.85,heaven?-18:-4.5],heaven?10.5:4,heaven?10.6:4.15,0.1,48);
    if(heaven)heavenCourtRail(c,root);else rail(c,root,16.5,Math.PI*.92,Math.PI*2.08);
    if(kind==='heaven'){

      heavenLandscape(c,root);const canopy=new T.Group();root.add(canopy);ceremonialCanopy(c,canopy);canopy.scale.set(3.5,3.6,3.3);canopy.position.z=-1.5;root.userData.tick=(time:number)=>{for(const u of canopy.userData.cloths??[])u.value=time;};
      // Keep distant halls out of the court batches and out of its reflection.
      root.userData.prepareView=manageOuterHalls(root,site=>{
        const outside=new T.Group();outside.name='outer-hall';
        const hall=pavilion(new Craft(),outside,[site.x,site.y,site.z],site.scale,3,site.open);
        hall.rotation.y=site.rotation;
        batchStatic(outside);finishHeaven(outside);
        for(const part of outside.children)part.castShadow=false;
        return outside;
      });
      pavilion(c,root,[-62,0,-48],3.5,2);pavilion(c,root,[62,0,-51],3.5,2);
      for(const s of [-1,1]){for(let i=0;i<4;i++)lamp(c,root,s*(14+i*1.2),-2-i*4);}
      for(const s of [-1,1]){const banner=c.mesh(root,new T.PlaneGeometry(1.3,7),c.mat('#8ed4d5',0.1),[s*10,7,-10]);(banner.material as T.MeshStandardMaterial).side=T.DoubleSide;c.cylinder(root,gold,[s*10,5,-10],0.06,0.07,10);c.sphere(root,gold,[s*10,10.3,-10],[0.16,0.24,0.16]);}
    }else{
      pavilion(c,root,[1,0,-6],1.5,1,true);trees(c,root,-9,-6,1.5);trees(c,root,10,-12,1.7);trees(c,root,-16,-20,2);lamp(c,root,-5,-2);lamp(c,root,5,-2);
    }
  }else if(kind==='temple'||kind==='home'){
    const home=kind==='home';c.mesh(root,new T.BoxGeometry(home?15:22,0.6,home?14:23),stone,[0,-0.25,-3]);
    const hall=pavilion(c,root,[0,0,-4],home?1.3:2.0,1,true);
    for(const x of [-1,1])c.mesh(root,new T.BoxGeometry(0.16,3.3,5),c.mat(home?'#4e5a4a':'#514e3b'),[x*(home?4.3:6.5),2,-4]);
    c.mesh(root,new T.BoxGeometry(home?8.5:13,5,0.25),c.mat('#354d48'),[0,2.5,home?-8:-10.5]);
    for(let i=-4;i<=4;i++)c.mesh(root,new T.BoxGeometry(0.06,3.9,0.07),gold,[i*(home?0.9:1.4),2.8,home?-7.84:-10.32]);
    for(const x of [-1,1]){lamp(c,root,x*(home?2.5:4),home?-1:-2);trees(c,root,x*11,-11,1.2);}
    if(home){const rug=c.cylinder(root,c.mat('#8f725b'),[0,0.07,-1],2,2,0.08,64);rug.scale.z=0.75;hall.position.y=0;}
    else {
      c.mesh(root,new T.BoxGeometry(5,0.28,1.3),c.mat('#655440'),[0,1.1,-0.9]);
      for(const x of [-1.7,0,1.7]){c.cylinder(root,gold,[x,1.4,-0.9],0.35,0.22,0.3);for(let i=0;i<6;i++)c.petal(root,c.mat('#cda899'),i/6*Math.PI*2,0.1,1.6,0.38);}
    }
  }else{
    c.cylinder(root,stone,[0,-0.7,1],10,12,1.4,9);
    const rng=seeded(86);for(let i=0;i<38;i++){const x=(rng()-.5)*115,z=-24-rng()*62,h=4+rng()*15;
      const geometry=new T.IcosahedronGeometry(1,1),pos=geometry.getAttribute('position');for(let k=0;k<pos.count;k++){const d=1+Math.sin(pos.getX(k)*13+pos.getZ(k)*17)*.16;pos.setXYZ(k,pos.getX(k)*d,pos.getY(k),pos.getZ(k)*d);}geometry.computeVertexNormals();
      const rock=c.mesh(root,geometry,stone,[x,h*.5-3,z],[3+rng()*6,h*.65,3+rng()*4]);rock.rotation.y=rng()*6;}
    const water=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:'varying vec2 v; uniform float time; void main(){v=uv;vec3 p=position;p.z+=sin(p.x*.35+time*.25)*.17+cos(p.y*.3-time*.2)*.16;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'varying vec2 v;uniform float time;void main(){float w=sin(v.y*220.+sin(v.x*40.+time*.1)*2.+time*.3);vec3 col=mix(vec3(.06,.15,.17),vec3(.28,.24,.2),pow(max(0.,w),8.)*.6);gl_FragColor=vec4(col,1.);}'});
    const plane=c.mesh(root,new T.PlaneGeometry(250,250,90,90),water,[0,-1.2,-30]);plane.rotation.x=-Math.PI/2;plane.name='water';
    lamp(c,root,-6,2);lamp(c,root,6,2);
  }
  batchStatic(root);if(kind==='heaven'){finishHeaven(root);celestialGarden(root);}return root;
}
