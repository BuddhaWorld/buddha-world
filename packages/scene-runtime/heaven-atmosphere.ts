import * as T from 'three';
import type {FigureAssets} from './painted-figures.ts';
import {seeded} from './geometry.ts';

/** 在原有天宫建筑外叠加云海与云天，保留建筑、台阶、园苑的真实网格。 */
export function heavenAtmosphere(assets:FigureAssets,cloud:T.Texture){
 const root=new T.Group();root.name='heaven-atmosphere';
 const panorama=assets.textures.get('prerendered-heaven-panorama')!;
 const domeMaterial=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{map:{value:panorama}},
  vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  // Sample the cloud-only upper part with a continuous planar projection. Longitude
  // UVs collapse all columns at the zenith and produced the visible pinwheel seam.
  fragmentShader:`uniform sampler2D map;varying vec3 direction;void main(){vec3 d=normalize(direction);vec2 uv=vec2(.5+d.x*.17,.83+d.z*.13);vec3 clouds=texture2D(map,uv).rgb;float horizon=1.-smoothstep(-.05,.38,d.y);vec3 color=mix(clouds,vec3(.72,.84,.91),horizon*.24);gl_FragColor=vec4(color,1.);\n#include <colorspace_fragment>\n}`});
 const dome=new T.Mesh(new T.SphereGeometry(850,64,32),domeMaterial);dome.name='cloud-palace-sky';root.add(dome);
 // The observer starts on the raised landing. Keep this bank on the approach
 // to the seat and part it with the actual seating motion, even if audio pauses.
 const arrival=new T.Group();arrival.name='arrival-clouds';root.add(arrival);
 const banks=[
  [-.65,6.35,20.8,46,15,.44],
  [6.1,4.35,21.2,35,12,.38],
  [0,2.75,22,32,9,.34]
 ].map(([x,y,z,width,height,opacity])=>{
  const layer=new T.Sprite(new T.SpriteMaterial({map:cloud,color:'#fffaf0',transparent:true,depthWrite:false,toneMapped:false,fog:false}));
  layer.scale.set(width,height,1);layer.position.set(x,y,z);layer.renderOrder=100;
  arrival.add(layer);return {layer,x,opacity};
 });
 const rng=seeded(1026),mist=new T.Group();mist.name='layered-cloud-banks';root.add(mist);
 for(let i=0;i<30;i++){
  const far=i<18,a=rng()*Math.PI*2,r=far?105+rng()*95:35+rng()*25;
  const sprite=new T.Sprite(new T.SpriteMaterial({map:cloud,color:i%3?'#edf3ff':'#fff2dc',opacity:far?.82:.54,transparent:true,depthWrite:false,toneMapped:false}));
  sprite.position.set(Math.sin(a)*r,far?2+rng()*12:-1+rng()*4,Math.cos(a)*r-25);sprite.userData.anchor=sprite.position.clone();sprite.userData.phase=rng()*6.28;
  sprite.scale.set(far?90:42,far?32:14,1);mist.add(sprite);
 }
 root.userData={style:'原有建筑与分层云海',artistic:'原天宫建筑网格保留，云天和云海为艺术演绎。',tick:(time:number,strength=0)=>{
  arrival.visible=strength>.001;
  if(arrival.visible)for(const {layer,x,opacity} of banks){
   layer.material.opacity=opacity*strength;
   layer.position.x=x+Math.sin(time*.08+x)*.43+x*(1-strength);
  }
  for(const cloud of mist.children){const anchor=cloud.userData.anchor as T.Vector3;cloud.position.x=anchor.x+Math.sin(time*.023+cloud.userData.phase)*1.8;cloud.position.y=anchor.y+Math.sin(time*.04+cloud.userData.phase)*.18;}}};
 return root;
}
