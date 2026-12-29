import * as T from 'three';
import {ReflectionSchedule} from './reflection-schedule.ts';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {ponds,waterHeight} from './court-layout.ts';

export const moduleSize=8.2;
// Reflector uses local XY, with local Z pointing up. Separate bevelled blocks
// have vertical returns into the grout, including along the edges of the path.
export function courtMasonry(){
 const positions:number[]=[],indices:number[]=[],basin:number[]=[];
 const pitch=moduleSize/4;
 let slabs=0;
 for(let j=-18;j<18;j++)for(let i=-18;i<18;i++){
  const x=(i+.5)*pitch,z=(j+.5)*pitch;
  if(Math.hypot(Math.abs(x)+pitch/2,Math.abs(z+1)+pitch/2)>37.8)continue;
  if(ponds.some(p=>((x-p.x)/(p.rx-1.6))**2+((z-p.z)/(p.rz-1.6))**2<1))continue;
  const start=positions.length/3;
  for(const [h,gap] of [[-.115,.005],[-.018,.005],[0,.022]]){
   const s=pitch/2-gap;
   for(const [u,v] of [[-s,-s],[s,-s],[s,s],[-s,s]]){positions.push(x+u,-z+v,h);basin.push(0);}
  }
  for(let k=0;k<8;k++){
   const a=start+k,b=start+k-k%4+(k+1)%4;
   indices.push(a,b,b+4,a,b+4,a+4);
  }
  indices.push(start+8,start+9,start+10,start+8,start+10,start+11);
  slabs++;
 }
 // Both mirrors lie just above the paving and share the same reflection pass.
 for(const p of ponds){
  const start=positions.length/3;
  positions.push(p.x,-p.z,waterHeight);basin.push(1);
  for(let i=0;i<128;i++){
   const a=i*Math.PI/64;
   positions.push(p.x+Math.cos(a)*p.rx,-p.z+Math.sin(a)*p.rz,waterHeight);basin.push(1);
   indices.push(start,start+1+i,start+1+(i+1)%128);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('basin',new T.Float32BufferAttribute(basin,1));geometry.setIndex(indices);
 geometry.computeVertexNormals();geometry.userData.slabs=slabs;
 return geometry;
}

const vertexShader=`
 #include <common>
 #include <shadowmap_pars_vertex>
 uniform mat4 textureMatrix;
 attribute float basin;
 varying vec4 mirrorUv;
 varying vec3 world;
 varying float water;
 void main(){
  vec4 worldPosition=modelMatrix*vec4(position,1.);
  world=worldPosition.xyz;water=basin;mirrorUv=textureMatrix*vec4(position,1.);
  vec4 mvPosition=viewMatrix*worldPosition;
  vec3 transformedNormal=normalMatrix*normal;
  #include <shadowmap_vertex>
  gl_Position=projectionMatrix*mvPosition;
 }`;
const fragmentShader=`
 #include <common>
 #include <bsdfs>
 #include <lights_pars_begin>
 #include <shadowmap_pars_fragment>
 #include <shadowmask_pars_fragment>
 uniform sampler2D tDiffuse;
 uniform sampler2D inlay;
 uniform float seconds;
 varying vec4 mirrorUv;
 varying vec3 world;
 varying float water;
 float hash(vec2 v){
  vec3 p=fract(v.xyx*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 vec3 pond(vec2 p,vec2 uv,float f){
  float a=noise(p*vec2(1.8,7.6)+vec2(seconds*.31,-seconds*.41));
  float b=noise(p*vec2(4.3,16.)+vec2(seconds*.45,seconds*.62)+a);
  float c=noise(p*.78+vec2(seconds*.03,a*.48));
  vec2 ripple=vec2((a-.5)*.014,(a+b-1.)*.045);
  vec3 image=texture2D(tDiffuse,clamp(uv+ripple,0.,1.)).rgb;
  float caustic=pow(1.-abs(sin(c*15.+a*1.1+b*.55)),4.);
  float shine=smoothstep(.79,.95,a*.52+b*.48);
  vec3 deep=mix(vec3(.004,.108,.26),vec3(.012,.53,.61),.14+a*.26+c*.57);
  vec3 col=deep*(.67+.45*b+.28*caustic);
  col+=min(image,vec3(2.7))*vec3(.26,.47,.61)*(.28+.65*f);
  return col+vec3(3.3,2.9,2.2)*shine;
 }
 vec3 floorStone(vec2 p,vec2 uv,float f){
  vec2 raw=p/${moduleSize}+.5;
  vec2 tile=fract(raw);
  vec3 stone=textureGrad(inlay,tile,dFdx(raw),dFdy(raw)).rgb;
  float relief=noise(p*1.36)+.26*noise(p*5.17);
  stone*=vec3(.95,1.,1.14)*(.82+relief*.27);
  vec2 shift=vec2(relief-.65,noise(p*2.)-.5)*.003;
  vec3 image=texture2D(tDiffuse,clamp(uv+shift,0.,1.)).rgb;
  vec3 col=mix(stone,min(image,vec3(2.)),.085+.36*f);
  col+=vec3(.34,.216,.116)*pow(max(0.,1.-abs(p.x+.86)*.60),2.)*relief;
  return col*mix(.58,1.,smoothstep(-.028,0.,world.y));
 }
 void main(){
  vec2 uv=mirrorUv.xy/mirrorUv.w;
  float f=pow(clamp(1.-abs(normalize(cameraPosition-world).y),0.,1.),3.);
  vec3 col=water>.5?pond(world.xz,uv,f):floorStone(world.xz,uv,f);
  col*=mix(vec3(.56,.62,.81),vec3(1.),getShadowMask());
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

export function courtMirror(inlay:T.Texture,compact:boolean){
 const geo=courtMasonry();
 const mirror=new Reflector(geo,{textureWidth:compact?480:1024,textureHeight:compact?688:640,clipBias:.00005,multisample:0,
  shader:{uniforms:{color:{value:new T.Color()},tDiffuse:{value:null},textureMatrix:{value:null},inlay:{value:null},seconds:{value:0}},vertexShader,fragmentShader}});
 mirror.name='inlaid-marble-and-twin-ponds';mirror.rotation.x=-Math.PI/2;
 const mat=mirror.material as T.ShaderMaterial;
 Object.assign(mat.uniforms,T.UniformsUtils.clone(T.UniformsLib.lights));
 mat.uniforms.inlay.value=inlay;mat.lights=true;mirror.receiveShadow=true;
 // A stationary listener only needs to sample the reflection again after an
 // asset, a seat or the view has changed. Ripples use the common scene clock.
 const capture=mirror.onBeforeRender.bind(mirror),schedule=new ReflectionSchedule();
 let lastHighView=-Infinity;
 mirror.userData.refresh=()=>schedule.invalidate();
 mirror.onBeforeRender=(renderer,scene,camera,geometry,material,group)=>{
  const now=performance.now();
  // The glazed paving and pools occupy very little of the aerial frame.
  if(camera.position.y>16&&now-lastHighView<245)return;
  if(schedule.shouldCapture(camera,now)){
   capture(renderer,scene,camera,geometry,material,group);
   if(camera.position.y>16)lastHighView=now;
  }
 };
 mirror.userData.tick=(time:number)=>{mat.uniforms.seconds.value=time;};
 mat.addEventListener('dispose',()=>mirror.getRenderTarget().dispose());
 return mirror;
}
