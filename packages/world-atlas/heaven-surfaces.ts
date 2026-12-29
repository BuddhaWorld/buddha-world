import * as T from 'three';
import {pool} from './heaven-layout.ts';
import {ReflectionSchedule} from '../scene-runtime/reflection-schedule.ts';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Keep the horizon fixed while walking. A full panorama stretched around a sphere
// made each cloud occupy half of the viewport. Mirror the long edges at the back.
export function cloudVault(root:T.Group, map:T.Texture) {
 const dome=new T.Mesh(new T.SphereGeometry(6400,64,32), new T.ShaderMaterial({
  uniforms:{clouds:{value:map}},side:T.BackSide,depthWrite:false,depthTest:false,
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
   }`,
  fragmentShader:`
   uniform sampler2D clouds;
   varying vec3 ray;
   void main(){
    vec3 d=normalize(ray);
    float lon=atan(d.x,-d.z)/6.2831853;
    float u=1.-abs(2.*fract(lon*2.+.064*sin(lon*6.2831853)+.247)-1.);
    float elevation=asin(d.y);
    float v=clamp(.262+elevation*.83,.02,.985);
    vec3 c=texture2D(clouds,vec2(u,v)).rgb;
    vec3 sky=c*vec3(.5,.78,1.31)+vec3(.019,.044,.09);
    float cumulus=smoothstep(.25,.88,c.r);
    sky=mix(sky,c*vec3(1.29,1.1,1.21),cumulus);
    sky=mix(sky,vec3(.018,.163,.61),smoothstep(.46,.73,elevation));
    float sun=pow(max(dot(d,normalize(vec3(-.465,.156,-1.))),0.),24.);
    sky+=sun*vec3(.16,.15,.095);
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 dome.name='reference-cloud-sky';dome.frustumCulled=false;dome.renderOrder=-19;root.add(dome);
}

const vertexShader=`
 #include <common>
 #include <shadowmap_pars_vertex>
 uniform mat4 textureMatrix;
 varying vec4 mirrorUv;
 varying vec3 world;
 void main(){
  vec4 worldPosition=modelMatrix*vec4(position,1.);
  world=worldPosition.xyz;
  mirrorUv=textureMatrix*vec4(position,1.);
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
 uniform float time;
 varying vec4 mirrorUv;
 varying vec3 world;
 float hash2(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
 }
 float noise2(vec2 p) {
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),
             mix(hash2(i+vec2(0.,1.)),hash2(i+1.),f.x),f.y);
 }
 vec3 pond(vec2 p, vec2 uv, float fresnel) {
  float t=time*.42;
  float a=noise2(p*vec2(.48,2.45)+vec2(t,-t));
  float b=noise2(p*vec2(1.5,5.6)+vec2(-t*.74,t*.62));
  float c=noise2(p*.24+vec2(t*.29,0.));
  vec2 ripple=vec2(b-.5,(a-.5)*1.9+(b-.5)*1.4+(c-.5))*.016;
  vec3 image=texture2D(tDiffuse,clamp(uv+ripple,0.,1.)).rgb;
  vec3 deep=mix(vec3(.006,.112,.21),vec3(.013,.375,.485),.15+a*.34+c*.5);
  float lightLines=pow(1.-abs(sin((c*.8+a*.2)*17.)),4.);
  float glint=smoothstep(.79,.94,a*.55+b*.45);
  vec3 col=deep*(.69+.26*b+.29*lightLines);
  col+=min(image,vec3(2.3))*vec3(.33,.49,.58)*(.26+.58*fresnel);
  col+=vec3(2.9,2.46,2.11)*glint;
  return col;
 }
 vec3 pavement(vec2 p,vec2 uv,float fresnel){
  // Keep the scalloped border legible at a grazing angle. The inset paving
  // stones have fine joints independent of the much larger lotus medallions.
  vec2 raw=vec2(p.x/66.+.5,(p.y-68.)/64.);
  vec2 tile=fract(raw);
  vec3 stone=textureGrad(inlay,tile,dFdx(raw),dFdy(raw)).rgb;
  stone*=vec3(.89,.98,1.11);
  float relief=noise2(p*.26)+.36*noise2(p*1.24);
  vec2 coord=p/10.+.5;
  vec2 seam=abs(fract(coord)-.5)*10.;
  vec2 aa=max(fwidth(p),vec2(.025));
  vec2 joint=(1.-smoothstep(vec2(.012),.05+aa,seam))*min(vec2(1.),.14/aa);
  float plain=smoothstep(.26,.44,length(tile-.5));
  stone*=1.-.31*max(joint.x,joint.y)*(.24+.76*plain);
  vec2 shift=vec2(noise2(p*.67)-.5,relief-.68)*.002;
  vec3 reflected=texture2D(tDiffuse,clamp(uv+shift,0.,1.)).rgb;
  float contact=smoothstep(29.,43.,abs(p.x));
  float shine=clamp(.09+.44*fresnel+(.073*relief-.04),.1,.59);
  vec3 col=mix(stone*(.82+.18*relief),min(reflected,vec3(3.6)),shine);
  float shinePath=exp(-pow(abs((p.x-4.+.085*(104.-p.y))/4.),2.));
  col+=vec3(1.,.64,.35)*shinePath*(.11+.55*relief)*(.5+fresnel);
  return col*(1.-contact*.25);
 }
 void main(){
  vec2 uv=mirrorUv.xy/mirrorUv.w;
  float f=pow(1.-abs(normalize(cameraPosition-world).y),3.);
  vec3 result=world.x>50.?pond(world.xz,uv,f):pavement(world.xz,uv,f);
  result*=mix(vec3(.56,.61,.77),vec3(1.),getShadowMask());
  gl_FragColor=vec4(result,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

// The pond sits just half a unit below the paving. Sharing one reflected view
// avoids a second traversal and prevents one reflector from seeing the other.
export function polishedCourt(root:T.Group, small:boolean, inlay:T.Texture, ready:Promise<void>){
 const path=new T.PlaneGeometry(80,256).translate(0,-14,0);
 const water=new T.PlaneGeometry(pool.right-pool.left,pool.near-pool.far);
 water.translate((pool.left+pool.right)/2,29-(pool.far+pool.near)/2,pool.y-.036);
 const combined=mergeGeometries([path,water]);path.dispose();water.dispose();
 const uniforms={color:{value:new T.Color()},time:{value:0},tDiffuse:{value:null},textureMatrix:{value:null},inlay:{value:null}};
 const mirror=new Reflector(combined,{
  textureWidth:small?512:1280,textureHeight:small?768:800,clipBias:.0001,multisample:0,
  shader:{uniforms,vertexShader,fragmentShader}
 });
 mirror.name='polished-plaza';mirror.rotation.x=-Math.PI/2;mirror.position.set(0,.036,29);
 const shader=mirror.material as T.ShaderMaterial;
 Object.assign(shader.uniforms,T.UniformsUtils.clone(T.UniformsLib.lights));
 shader.uniforms.inlay.value=inlay;shader.lights=true;mirror.receiveShadow=true;
 root.add(mirror);root.userData.disposables=[mirror];
 const reflect=mirror.onBeforeRender.bind(mirror);
 const schedule=new ReflectionSchedule();
 let environment:T.Texture|null=null;
 ready.then(()=>schedule.invalidate());
 mirror.onBeforeRender=(renderer,scene,camera,geometry,material,group)=>{
  if(environment!==scene.environment){environment=scene.environment;schedule.invalidate();}
  if(schedule.shouldCapture(camera,performance.now()))reflect(renderer,scene,camera,geometry,material,group);
 };
 return shader;
}

// Small halos stay pinned to the corresponding lamp or gilded surface in world
// space. Their occlusion and reflections are handled by the same depth buffer.
export function courtHighlights(root:T.Group){
 const lights=[
  [-165,100,-156,105,.36],[-185,87,-144,66,.55],[-168,62,-146,42,.64],
  [-197,99,-148,29,.76],[-156,105,-137,21,.39],[-168,99,-140,36,.51],
  [112,53,-171,52,.92],[112,63,-174,27,.86],[112,157,-169,12,1.21],
  [0,42,-78,15,.51],[0,10,-153,48,.75],
  [-41,14.2,103.34,10.2,.65],[41,10.5,121.72,10.7,.79]
 ];
 for(const side of [-1,1])for(let j=0;j<=24;j+=3){
  if((j===3&&side>0)||(j===21&&side>0))continue;
  lights.push([side*42.7,8.3,144-8.75*j,7.8,.85]);
 }
 for(let i=0;i<7;i++)lights.push([54+i*19.35,45,-125,15,.62]);
 const plane=new T.InstancedBufferGeometry();
 plane.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3));
 plane.setIndex([0,1,2,2,3,0]);
 plane.instanceCount=lights.length;
 plane.setAttribute('centerSize',new T.InstancedBufferAttribute(new Float32Array(lights.flatMap(a=>a.slice(0,4))),4));
 plane.setAttribute('intensity',new T.InstancedBufferAttribute(new Float32Array(lights.map(a=>a[4])),1));
 const glow=new T.Mesh(plane,new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   attribute vec4 centerSize;
   attribute float intensity;
   varying vec2 st;
   varying float strength;
   void main(){
    st=position.xy*2.;
    vec4 p=modelViewMatrix*vec4(centerSize.xyz,1.);
    strength=intensity*smoothstep(.45,1.25,-p.z/centerSize.w);
    p.xy+=position.xy*centerSize.w;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float strength;
   void main(){
    float r=dot(st,st);
    float a=(.31*exp(-4.*r)+.85*exp(-21.*r)+1.54*exp(-110.*r))*strength;
    gl_FragColor=vec4(vec3(1.,.59,.25)*a,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }));
 glow.name='琉璃灯晕';glow.frustumCulled=false;root.add(glow);
}
