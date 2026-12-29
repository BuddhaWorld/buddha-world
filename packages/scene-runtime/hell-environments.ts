import * as T from 'three';
import {Craft} from './geometry.ts';
import {sceneTexture,textureReady,releaseTexture} from './texture-resources.ts';
const cache=new Map<string,{texture:T.Texture;ready:Promise<void>}>();
export function hellArtwork(file:string){
 const cached=cache.get(file);if(cached){cache.delete(file);cache.set(file,cached);return cached;}
 const texture=sceneTexture(file),ready=textureReady(texture);
 const entry={texture,ready};cache.set(file,entry);
 while(cache.size>5){const first=cache.keys().next().value!;releaseTexture(first);cache.delete(first);}
 return entry;
}
export function disposeHellArtwork(){cache.forEach((_,file)=>releaseTexture(file));cache.clear();}
export function hellEnvironment(c:Craft,file:string,tableau?:'cause'|'hell'){
 const root=new T.Group();root.name='hell';const {texture,ready}=hellArtwork(file);
 const panorama=new T.Mesh(new T.SphereGeometry(400,64,32),new T.MeshBasicMaterial({map:texture,side:T.BackSide,toneMapped:false,fog:false}));panorama.rotation.y=Math.PI*.5;root.add(panorama);
 // 主景按原画比例铺在弧面上，避免把整幅画环绕一周后只看见放大的中央小块。
 const span=tableau?1.54:Math.PI*2/3,arc=new T.CylinderGeometry(168,168,tableau?142:176,64,1,true,Math.PI-span/2,span),uv=arc.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
 const painted=new T.MeshBasicMaterial({map:texture,side:T.BackSide,toneMapped:false,fog:false,transparent:true,depthWrite:false});painted.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=smoothstep(0.,.10,vMapUv.x)*smoothstep(0.,.10,1.-vMapUv.x)*smoothstep(0.,.06,vMapUv.y)*smoothstep(0.,.06,1.-vMapUv.y);\n#include <opaque_fragment>');};
 const foreground=new T.Mesh(arc,painted);foreground.position.y=tableau?16:4;if(tableau)foreground.rotation.y=.14;foreground.renderOrder=-1;root.add(foreground);
 const ground=c.mat('#352f2b',0,.95);const island=c.mesh(root,new T.CylinderGeometry(11,12,1.2,36),ground,[0,-.5,2]);island.scale.z=.75;
 const rim=new T.PointLight('#f4ba7f',8,18,1.4);rim.position.set(-6,6,4);root.add(rim);
 if(tableau){
  // Foreground ironwork and drifting motes occupy real depth in front of the painting.
  const iron=c.mat('#24242a',.65,.62),positions:number[]=[];
  if(tableau==='hell')for(const side of [-1,1]){
   for(let i=0;i<3;i++){
    const x=side*(15+i*5),z=-12-i*10;
    c.mesh(root,new T.CylinderGeometry(.25,.38,4+i,12),iron,[x,1.5,z]);
    for(let j=0;j<14;j++){
     const t=j/13,link=c.mesh(root,new T.TorusGeometry(.28,.06,6,12),iron,[x+side*5*t,3+i-t*.5-Math.sin(t*Math.PI),z-10*t]);
     link.rotation.set(j%2*Math.PI/2,side*.4,side*.3);
    }
   }
  }
  for(let i=0;i<96;i++)positions.push(Math.sin(i*7.3)*35,1+(i%17)*1.7,-8-(i%29)*2);
  const particles=new T.BufferGeometry();particles.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{time:{value:0},hot:{value:tableau==='hell'?1:0}},vertexShader:'uniform float time;varying float a;void main(){vec3 p=position;p.y=mod(p.y+time*.4,30.);p.x+=sin(time*.3+position.z)*.4;vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;gl_PointSize=clamp(45./-eye.z,1.,3.);a=.35+.35*sin(position.x);}',fragmentShader:'varying float a;uniform float hot;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.72,.77,.86),vec3(1.,.36,.08),hot),a*(1.-smoothstep(.1,.5,r)));}'});
  root.add(new T.Points(particles,material));root.userData.tick=(time:number)=>material.uniforms.time.value=time;
 }
 root.userData.ready=ready;root.userData.artwork=file;return root;
}
