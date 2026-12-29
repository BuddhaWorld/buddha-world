import * as T from 'three';
import {createGhost} from './story-creatures.ts';
import catalog from '../../content/sutras/dizang-jing/cast.json';
import portraits from '../../content/art-reference/prerendered/portraits.json';
import visitors from '../../content/art-reference/prerendered/celestial-assembly.json';
import {Radiance} from './radiance.ts';
import {assemblyLayout} from './assembly-layout.ts';
import {sceneTexture} from './texture-resources.ts';
export type CastEntry=typeof catalog.entries[number];
export type FigureAssets={textures:Map<string,T.Texture>};
export const castById=new Map(catalog.entries.map(e=>[e.id,e]));
// 独立透明人物保持原图比例；头部坐标用于把光圈放在脑后而非冠顶。
export const prerenderedPortraits:Record<string,{file:string;aspect:number;headY:number;headX?:number;appearance:string;height?:number;bottomPadding?:number}>=portraits;
export function loadFigureAssets():FigureAssets{return {textures:new Map()};}
function figureTexture(assets:FigureAssets,id:string,file:string){
 const texture=sceneTexture(file);assets.textures.set(id,texture);return texture;
}
export function prepareHeavenAssets(assets:FigureAssets){
 figureTexture(assets,'prerendered-heaven-panorama','cast/prerendered/heaven-panorama.png');
 figureTexture(assets,'flying-dragon','cast/flying-dragon.png');
 for(const page of visitors.pages)figureTexture(assets,page.id,page.file);
}
export function createFigure(id:string,assets:FigureAssets,kind?:string,grounded=false){
 if(id==='wudu'&&!prerenderedPortraits[id]){const ghost=createGhost(true);ghost.userData.id=id;return ghost;}
 const entry=castById.get(id);if(!entry)throw new Error('人物资料缺失');
 const mural=kind==='mural';if(mural)grounded=false;
 const root=new T.Group(),body=new T.Group();root.add(body);
 const seated=kind==='woman-seated',portraitId=mural?id+'-mural':seated?'brahmin-seated':id,portrait=prerenderedPortraits[portraitId],h=portrait?.height??(seated?3.8:5.6),art=portrait?{columns:1,rows:1,cell:0,atlas:`prerendered-${portraitId}`}:seated?{columns:1,rows:1,cell:0,atlas:'brahmin-seated'}:entry.art,{columns,rows,cell,atlas}=art,geo=new T.PlaneGeometry(h*(portrait?.aspect??(seated?1:.75)),h,6,12),uv=geo.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+cell%columns)/columns,(uv.getY(i)+(rows-1-Math.floor(cell/columns)))/rows);
 const devotional=kind==='image'||mural,sacred=!devotional&&(entry.category==='诸佛'||entry.category==='菩萨');
 const file=portrait?portrait.file:seated?'cast/brahmin-seated.png':entry.art.file;
 const material=new T.MeshBasicMaterial({map:figureTexture(assets,atlas,file),transparent:!mural,opacity:mural?1:portrait?.995:sacred?.91:.79,alphaTest:.10,depthWrite:true,side:mural?T.FrontSide:T.DoubleSide,toneMapped:false});
 const clothTime={value:0};
 material.onBeforeCompile=shader=>{
  shader.uniforms.clothTime=clothTime;shader.uniforms.portraitGrid={value:new T.Vector4(columns,rows,cell%columns,rows-1-Math.floor(cell/columns))};
  shader.vertexShader='uniform float clothTime; uniform vec4 portraitGrid; varying vec2 portraitUV;\n'+shader.vertexShader;
  shader.fragmentShader='varying vec2 portraitUV;\n'+shader.fragmentShader;
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n portraitUV=uv*portraitGrid.xy-portraitGrid.zw;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>','float face=smoothstep(.71,.80,portraitUV.y)*(1.-smoothstep(.16,.3,abs(portraitUV.x-.5))); diffuseColor.a=mix(diffuseColor.a,min(1.,diffuseColor.a*1.08),face);\n#include <alphatest_fragment>');
  if(!grounded&&!devotional)shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x+=sin(position.y*1.7+clothTime*.8)*.016*(1.-smoothstep(-1.,2.,position.y));');
 };

 // 按用户最新选择采用单层彩绘；不再将不同姿态的前后图挤成体积。
 const volumetric=false;
 const groundOffset=grounded?h*(portrait?.bottomPadding??0):0;
 const figure=new T.Mesh(geo,material);figure.name='painted-layer';figure.position.y=h/2-groundOffset;body.add(figure);
 if(grounded){const shadow=new T.Mesh(new T.PlaneGeometry(h*(portrait?.aspect??.75)*.74,h*.23),new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){float r=length((v-.5)*2.);gl_FragColor=vec4(.10,.08,.05,exp(-r*r*5.)*(1.-smoothstep(.6,1.,r))*.3);}'}));shadow.name='ground-contact';shadow.rotation.x=-Math.PI/2;shadow.position.y=.008;root.add(shadow);}
 if(sacred){
   const namedBodhisattva=['guanyin','ksitigarbha','manjushri','samantabhadra','maitreya','akasagarbha'].includes(id);
   const aura=new Radiance(id==='shakyamuni'?1.18:namedBodhisattva?.95:.65,id==='shakyamuni'?6.4:1.85,id==='shakyamuni');aura.group.position.set(h*(portrait?.headX??0),h*(portrait?.headY??.82),-.12);body.add(aura.group);root.userData.aura=aura;root.userData.halo=aura.group;
   const glow=new T.Mesh(new T.PlaneGeometry(h*1.04,h*1.20),new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){vec2 q=(v-.5)*2.;float r=length(q);float rim=exp(-r*r*2.4)*(1.-smoothstep(.70,1.,r));gl_FragColor=vec4(1.9,1.28,.38,rim*.14);}'}));
   glow.position.set(0,h*.53,-.18);if(!portrait)body.add(glow);else{glow.geometry.dispose();(glow.material as T.Material).dispose();}
 }
 if(kind==='woman-protected'){
  const veil=new T.Mesh(new T.PlaneGeometry(h*1.4,h*1.65),new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){vec2 q=(v-.5)*2.;float r=length(q);float a=exp(-r*r*3.4)*(1.-smoothstep(.72,1.,r));float rim=exp(-pow((r-.57)*11.,2.));gl_FragColor=vec4(1.8,1.15,.24,a*.19+rim*.15);}'}));veil.position.set(0,h*.51,-.12);body.add(veil);
  const halo=new T.Mesh(new T.TorusGeometry(h*.51,.018,5,72),new T.MeshBasicMaterial({color:'#ffe5a0',transparent:true,opacity:.35,depthWrite:false,toneMapped:false}));halo.position.set(0,h*.51,-.14);halo.scale.y=1.48;body.add(halo);
 }
 root.userData={...root.userData,id,entry,body,clothTime,height:h,volumetric,devotional,mural,grounded,prerendered:!!portrait,portraitId,headY:(portrait?.headY??.84)-groundOffset/h,headX:portrait?.headX??0,baseOpacity:material.opacity};return root;
}
export function updateFigure(actor:T.Group,camera:T.Camera,time:number,speaking=false){
 if(actor.userData.model){actor.userData.tick(time,speaking);return;}
 if(actor.userData.devotional)return;
 const body=actor.userData.body as T.Group;body.position.set(0,actor.userData.grounded?0:Math.sin(time*.65+actor.position.x)*.045,0);
 if(actor.userData.memory&&!actor.userData.grounded)body.position.y+=.2;const painted=body.getObjectByName('painted-layer') as T.Mesh|undefined;if(painted)(painted.material as T.MeshBasicMaterial).opacity=actor.userData.memory?.44:actor.userData.baseOpacity;
 body.rotation.y=Math.atan2(camera.position.x-actor.position.x,camera.position.z-actor.position.z)-actor.rotation.y;
 if(actor.userData.prerendered&&!actor.userData.grounded){
  // 绕图像中心朝向视点，仰视时不把已确认的脸部压扁。
  body.rotation.order='YXZ';const half=actor.userData.height*.5;
  const distance=Math.hypot(camera.position.x-actor.position.x,camera.position.z-actor.position.z);
  body.rotation.x=Math.atan2(actor.position.y+half*actor.scale.y-camera.position.y,distance);
  const center=new T.Vector3(0,half,0),offset=center.clone().sub(center.clone().applyQuaternion(body.quaternion));
  body.position.copy(offset);body.position.y+=Math.sin(time*.65+actor.position.x)*.025;
 }
 actor.userData.clothTime.value=time;
}
export function createAttendee(index:number,assets:FigureAssets,height=1.75){
 const variant=(index*7+16)%visitors.cells.length,cell=visitors.cells[variant],page=visitors.pages[cell.page],geo=new T.PlaneGeometry(height*cell.aspect,height),uv=geo.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setXY(i,T.MathUtils.lerp(cell.uv[0],cell.uv[2],uv.getX(i)),T.MathUtils.lerp(cell.uv[1],cell.uv[3],uv.getY(i)));
 const person=new T.Mesh(geo,new T.MeshBasicMaterial({map:assets.textures.get(page.id),transparent:true,opacity:.96,alphaTest:.15,side:T.DoubleSide,toneMapped:false}));geo.translate(0,height/2,0);person.userData={anonymous:true,source:cell.file,atlas:page.file,cell:variant,family:cell.family,height};return person;
}
function crowdMaterial(texture:T.Texture,page:number){
 const crops=Array.from({length:10},(_,i)=>{const cell=visitors.cells.find(c=>c.page===page&&c.cell===i);return new T.Vector4(...(cell?.uv??[0,0,0,0]) as [number,number,number,number]);});
 return new T.ShaderMaterial({transparent:true,depthWrite:true,side:T.DoubleSide,toneMapped:false,uniforms:{atlas:{value:texture},crops:{value:crops}},
 vertexShader:`attribute float cell;attribute float prominence;varying vec2 vUv;varying float vCell;varying float vDistance;varying float vPresence;varying float vProminence;void main(){vUv=uv;vCell=cell;vProminence=prominence;vec3 center=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec3 delta=vec3(cameraPosition.x-center.x,0.,cameraPosition.z-center.z);vec3 dir=delta/max(length(delta),.001);vec3 right=vec3(dir.z,0.,-dir.x);float w=length(instanceMatrix[0].xyz),h=length(instanceMatrix[1].xyz);vec3 p=center+right*position.x*w+vec3(0.,(position.y+.5)*h,0.);vDistance=distance(cameraPosition,center);float sky=smoothstep(12.,35.,center.y);vPresence=mix(1.,.22,sky);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D atlas;uniform vec4 crops[10];varying vec2 vUv;varying float vCell;varying float vDistance;varying float vPresence;varying float vProminence;void main(){vec4 crop=crops[int(vCell+.5)];vec4 c=texture2D(atlas,mix(crop.xy,crop.zw,vUv));if(c.a<.18)discard;float haze=smoothstep(90.,610.,vDistance);vec3 color=mix(c.rgb,vec3(.74,.88,1.),haze*.48);float fade=smoothstep(2.,5.,vDistance)*(1.-smoothstep(600.,710.,vDistance));gl_FragColor=vec4(color,c.a*mix(.79,.97,vProminence)*fade*(1.-haze*.12)*vPresence);
 #include <colorspace_fragment>
 }`});
}
export function createAssembly(assets:FigureAssets){
 const root=new T.Group(),dummy=new T.Object3D(),people=assemblyLayout(visitors.cells.length);
 const limits:{mesh:T.InstancedMesh,middle:number,total:number}[]=[];
 visitors.pages.forEach((page,pageIndex)=>{
  const selected=people.filter(p=>visitors.cells[p.variant].page===pageIndex),geometry=new T.PlaneGeometry(1,1);
  geometry.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(selected.map(p=>visitors.cells[p.variant].cell)),1));
  geometry.setAttribute('prominence',new T.InstancedBufferAttribute(new Float32Array(selected.map(p=>p.layer==='middle'?1:0)),1));
  const mesh=new T.InstancedMesh(geometry,crowdMaterial(assets.textures.get(page.id)!,pageIndex),selected.length);mesh.frustumCulled=false;mesh.name=page.id;
  selected.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.height*visitors.cells[p.variant].aspect,p.height,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
  mesh.instanceMatrix.needsUpdate=true;root.add(mesh);
  // assemblyLayout emits the sixty individual middle figures first.
  limits.push({mesh,middle:selected.filter(p=>p.layer==='middle').length,total:selected.length});
 });
 root.userData.aerial=(active:boolean)=>{
  for(const {mesh,middle,total} of limits)mesh.count=active?middle:total;
 };
 root.userData.count=people.length;root.userData.extent=550;root.userData.portraitSources=visitors.cells.map(c=>c.file);root.userData.distinctPortraits=visitors.cells.length;
 root.userData.middleEntries=people.filter(p=>p.layer==='middle').map(p=>({...p,id:visitors.cells[p.variant].id,family:visitors.cells[p.variant].family}));
 root.userData.layers=['六十位中景华服会众','近处散列','周天远众','五层空中来会'];root.name='assembly';return root;
}
export function createDragons(assets:FigureAssets){const root=new T.Group(),map=assets.textures.get('flying-dragon')!;for(let i=0;i<9;i++){const sprite=new T.Sprite(new T.SpriteMaterial({map,color:i%2?'#e8edff':'#fff4b6',transparent:true,opacity:.76,depthWrite:false,toneMapped:false}));sprite.scale.set(17+i%3*4,7.6+i%3*1.8,1);sprite.userData.phase=i/9*Math.PI*2;root.add(sprite);}root.name='dragons';return root;}
export function updateDragons(root:T.Group,time:number){for(const [i,d] of root.children.entries()){const a=d.userData.phase+time*.012,r=265+(i%3)*42;d.position.set(Math.sin(a)*r,68+(i%3)*27+Math.sin(time*.2+i)*1.4,Math.cos(a)*r-16);d.scale.set(35+(i%3)*7,15.6+(i%3)*3.1,1);}}
