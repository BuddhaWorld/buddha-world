import * as T from 'three';

export const TAU=Math.PI*2;
export const seeded=(seed:number)=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const smooth=(t:number)=>t*t*(3-2*t);
function hash(x:number,z:number){const v=Math.sin(x*127.1+z*311.7)*43758.5453123;return v-Math.floor(v);}
export function noise(x:number,z:number){const i=Math.floor(x),j=Math.floor(z),a=smooth(x-i),b=smooth(z-j);return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j),hash(i+1,j),a),T.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),a),b);}
export function fbm(x:number,z:number,octaves=5){let value=0,amp=.5;for(let i=0;i<octaves;i++){value+=noise(x,z)*amp;x=x*2.03+13.4;z=z*2.01-7.8;amp*=.5;}return value;}

const rockNoise=`
float atlasHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float atlasNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(atlasHash(i),atlasHash(i+vec3(1,0,0)),f.x),mix(atlasHash(i+vec3(0,1,0)),atlasHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(atlasHash(i+vec3(0,0,1)),atlasHash(i+vec3(1,0,1)),f.x),mix(atlasHash(i+vec3(0,1,1)),atlasHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
export function mineralMaterial(color:string,metalness=.08,grain=1){
 const mat=new T.MeshStandardMaterial({color,roughness:.94,metalness});
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vAtlasPosition;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAtlasPosition=position;');
  shader.fragmentShader='varying vec3 vAtlasPosition;\n'+rockNoise+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float rockBump=atlasNoise(vAtlasPosition*${(grain*.8).toFixed(3)})*.45+atlasNoise(vAtlasPosition*${(grain*3.4).toFixed(3)})*.12;
   normal=normalize(normal-vec3(dFdx(rockBump),dFdy(rockBump),0.)*.55);
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 p=vAtlasPosition*${grain.toFixed(3)};float a=atlasNoise(p*.36)*.5+atlasNoise(p*1.7)*.29+atlasNoise(p*6.)*.14+atlasNoise(p*21.)*.07;
   float stratum=pow(abs(sin(p.y*2.3+atlasNoise(p*.13)*7.)),12.);
   diffuseColor.rgb*=.69+a*.49+stratum*.08;
  `);
 };
 mat.customProgramCacheKey=()=>`atlas-mineral-${grain}`;
 return mat;
}

export function mountainGeometry(radius:number,height:number,seed=2,segments=44){
 const rnd=seeded(seed);const peaks=Array.from({length:6},(_,i)=>({x:(rnd()-.5)*radius*.95,z:(rnd()-.5)*radius*.95,h:height*(i?(.3+rnd()*.5):.92),r:radius*(.68+rnd()*.3)}));
 const geom=new T.PlaneGeometry(radius*2.6,radius*2.6,segments,segments);geom.rotateX(-Math.PI/2);const p=geom.getAttribute('position');
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),distance=Math.hypot(x,z)/radius;
  let y=0;for(const q of peaks){const d=Math.hypot(x-q.x,z-q.z)/q.r;y=Math.max(y,q.h*Math.exp(-d*d*1.7));}
  const ridge=1-Math.abs(2*fbm(x/radius*4+seed,z/radius*4)-1);
  y=(y+height*.19*ridge)*Math.pow(Math.max(0,1-distance/1.3),.45);
  y*=.74+.32*fbm(x/radius*11,z/radius*11+seed);
  p.setY(i,y);
 }
 geom.computeVertexNormals();return geom;
}

export function heightField(width:number,depth:number,segments:number,height:(x:number,z:number)=>number,palette:[string,string,string],offset:[number,number]=[0,0]){
 const g=new T.PlaneGeometry(width,depth,segments,segments);g.rotateX(-Math.PI/2);const p=g.getAttribute('position'),colors=[];
 const c0=new T.Color(palette[0]),c1=new T.Color(palette[1]),c2=new T.Color(palette[2]);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)+offset[0],z=p.getZ(i)+offset[1],h=height(x,z);p.setY(i,h);
  const slope=Math.abs(height(x+2,z)-height(x-2,z))+Math.abs(height(x,z+2)-height(x,z-2));
  const c=c0.clone().lerp(c1,T.MathUtils.clamp(fbm(x*.035,z*.035)*1.2,0,1)).lerp(c2,T.MathUtils.clamp((slope-2)*.08,0,.8));colors.push(c.r,c.g,c.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}

let leafMap:T.CanvasTexture|undefined;
export function foliageTexture(){
 if(leafMap)return leafMap;
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const c=canvas.getContext('2d')!,r=seeded(211);
 c.clearRect(0,0,256,256);
 for(let i=0;i<160;i++){
  const a=r()*TAU,d=Math.sqrt(r()),x=128+Math.cos(a)*106*d,y=133+Math.sin(a)*94*d;
  c.save();c.translate(x,y);c.rotate(a+r());const v=80+Math.floor(r()*110);c.fillStyle=`rgb(${v},${Math.min(230,v+25)},${Math.max(40,v-35)})`;c.beginPath();c.ellipse(0,0,5+r()*6,2+r()*4,0,0,TAU);c.fill();c.restore();
 }
 leafMap=new T.CanvasTexture(canvas);leafMap.colorSpace=T.SRGBColorSpace;leafMap.anisotropy=4;return leafMap;
}

export function forest(root:T.Object3D,positions:{x:number;y:number;z:number;size:number}[],seed=22,jewel=false){
 if(!positions.length)return;
 const leaf=new T.PlaneGeometry(1,1);const leafMat=new T.MeshStandardMaterial({map:foliageTexture(),color:jewel?'#bedcd1':'#9aa663',alphaTest:.42,side:T.DoubleSide,roughness:.96,metalness:0});
 const crowns=new T.InstancedMesh(leaf,leafMat,positions.length*5);
 const trunks=new T.InstancedMesh(new T.CylinderGeometry(.12,.23,1,6),mineralMaterial('#65503d',0,3),positions.length);
 const dummy=new T.Object3D(),random=seeded(seed);let n=0;
 for(const p of positions){
  dummy.position.set(p.x,p.y+p.size*1.6,p.z);dummy.rotation.set(0,random()*TAU,0);dummy.scale.set(p.size,p.size*3.2,p.size);dummy.updateMatrix();trunks.setMatrixAt(n,dummy.matrix);
  for(let j=0;j<5;j++){
   const a=j*2.4;dummy.position.set(p.x+Math.cos(a)*p.size*.65,p.y+p.size*(3+j%2*.7),p.z+Math.sin(a)*p.size*.65);dummy.rotation.set(j===4?-Math.PI/2:0,a,0);dummy.scale.set(p.size*(4.6-random()*.7),p.size*3.5,1);dummy.updateMatrix();crowns.setMatrixAt(n*5+j,dummy.matrix);crowns.setColorAt(n*5+j,new T.Color().setHSL(jewel?.46:.22+random()*.06,.22+random()*.15,.44+random()*.2));
  }n++;
 }
 crowns.castShadow=true;crowns.receiveShadow=true;trunks.castShadow=true;root.add(trunks,crowns);return{trunks,crowns};
}

export function sky(root:T.Object3D,kind:'day'|'cosmic'|'storm'|'gold'|'ice'='day'){
 const palettes={day:['#356784','#eed9b0','#fff2d4'],cosmic:['#040a19','#223e51','#9ba4b2'],storm:['#080e1a','#465263','#b9b6aa'],gold:['#233c63','#d9b983','#ffe6ac'],ice:['#18283d','#a6c0cb','#f0e5dc']};
 const colors=palettes[kind];
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new T.Color(colors[0])},horizon:{value:new T.Color(colors[1])},light:{value:new T.Color(colors[2])},time:{value:0},night:{value:kind==='cosmic'?1:kind==='storm'?.6:0}},vertexShader:'varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
  varying vec3 vDirection;uniform vec3 top,horizon,light;uniform float time,night;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float f(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=n(p)*a;p=p*2.03+vec2(13.7,-8.9);a*=.5;}return v;}
  void main(){vec3 d=normalize(vDirection);float elev=clamp(d.y,0.,1.);vec3 col=mix(horizon,top,pow(elev,.55));vec3 sun=normalize(vec3(-.65,.28,-.7));float mu=max(0.,dot(d,sun));col+=light*(pow(mu,12.)*.18+pow(mu,180.)*.22)*(1.-night);
   vec2 uv=d.xz/(max(.12,d.y+.24))*1.7+vec2(time*.001,0.);float vapor=f(uv+f(uv*.7));float cirrus=f(uv*vec2(.6,2.9)+31.);
   float cover=smoothstep(.43,.68,vapor)*smoothstep(.0,.09,d.y);float shade=f(uv+vec2(.1,.1));vec3 cloud=mix(horizon*.69,light,smoothstep(.38,.66,shade));col=mix(col,cloud,cover*(.84-night*.25));col+=light*smoothstep(.58,.81,cirrus)*.18*smoothstep(.1,.5,d.y);
   if(night>.8){vec2 angle=vec2(atan(d.z,d.x),asin(d.y));vec2 st=angle*950.;float star=step(.9987,h(floor(st)))*pow(max(0.,1.-length(fract(st)-.5)*2.),5.);col+=star*vec3(.6,.68,.83);float veil=f(angle*3.4+vec2(2.,4.))*f(angle*9.);col+=vec3(.025,.035,.045)*smoothstep(.17,.5,veil);}
   gl_FragColor=vec4(col,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>
  }`});
 // Shader chunks must begin on their own preprocessing lines.
 material.fragmentShader=material.fragmentShader.replace(';#include',';\n#include');
 const dome=new T.Mesh(new T.SphereGeometry(7000,48,24),material);dome.renderOrder=-10;root.add(dome);return material;
}

let cloudMap:T.Texture|undefined;
export function cloudBanks(root:T.Object3D,count:number,radius:number,height:number,color='#e3e0cb',seed=55){
 if(!cloudMap){cloudMap=new T.TextureLoader().load('/textures/celestial-cloud.png');cloudMap.colorSpace=T.SRGBColorSpace;}
 const random=seeded(seed),mat=new T.SpriteMaterial({map:cloudMap,color,transparent:true,opacity:.38,depthWrite:false,fog:true});
 for(let i=0;i<count;i++){
  const a=random()*TAU,r=radius*(.5+random()*.7),s=radius*(.15+random()*.35),sprite=new T.Sprite(mat);sprite.position.set(Math.cos(a)*r,height+(random()-.5)*radius*.12,Math.sin(a)*r);sprite.scale.set(s,s*.33,1);root.add(sprite);
 }
}

export function waterSurface(root:T.Object3D,radius:number,y:number,color='#386b74',roughness=.24){
 const mat=new T.MeshStandardMaterial({color,roughness,metalness:.42,transparent:true,opacity:.96});
 mat.onBeforeCompile=shader=>{
  shader.uniforms.atlasTime={value:0};mat.userData.shader=shader;
  shader.vertexShader='varying vec3 vAtlasWater;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAtlasWater=position;');
  shader.fragmentShader='varying vec3 vAtlasWater;uniform float atlasTime;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  float ripple=sin(vAtlasWater.x*.72+vAtlasWater.z*.29+atlasTime*.35)+sin(vAtlasWater.x*1.3-vAtlasWater.z*.9-atlasTime*.23)*.4;
  normal=normalize(normal+vec3(ripple*.025,sin(vAtlasWater.z*.9+atlasTime*.25)*.018,0.));
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float glint=pow(max(0.,sin(vAtlasWater.x*.43+vAtlasWater.z*.7+sin(vAtlasWater.z*.18)*2.)),28.);diffuseColor.rgb+=vec3(.025,.035,.03)*glint;
  `);
 };
 const g=new T.CircleGeometry(radius,160);g.rotateX(-Math.PI/2);const water=new T.Mesh(g,mat);water.position.y=y;root.add(water);return water;
}
