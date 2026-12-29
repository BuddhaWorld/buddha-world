import './character-study.css';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

type Character={id:string;name:string;subtitle:string;detail:string;file:string;faceY:number};
const characters:Character[]=[
 {id:'ksitigarbha',name:'地藏菩萨',subtitle:'青蓝僧衣',detail:'剃发僧形、层叠青蓝衣褶、金色衣缘与璎珞。金色环杖与掌中水晶宝珠。',file:'ksitigarbha-reviewed.glb',faceY:1.69},
 {id:'shakyamuni',name:'释迦牟尼佛',subtitle:'白金坐姿',detail:'结跏趺坐、右手说法、左手置膝。白金袈裟、螺发与双层莲座。',file:'shakyamuni-reviewed.glb',faceY:1.55},
 {id:'manjushri',name:'文殊菩萨',subtitle:'青绿持莲',detail:'金冠与黑发、青绿层叠衣袍。掌托粉莲，金色璎珞与白莲承托。',file:'manjushri-reviewed.glb',faceY:1.63},
 {id:'guanyin',name:'观世音菩萨',subtitle:'白衣净瓶',detail:'白金衣袍、花冠与长发。柳枝与净瓶，赤足立于莲座。',file:'guanyin-reviewed.glb',faceY:1.69},
 {id:'ksitigarbha-crowned',name:'地藏菩萨',subtitle:'红衣宝冠·试制',detail:'红金袈裟、五佛宝冠与垂带，手持锡杖与宝珠。',file:'ksitigarbha-crowned-reviewed.glb',faceY:1.60},
 {id:'virudhaka',name:'增长天王',subtitle:'青身持剑·试制',detail:'青色面容、黑须与金甲。双手持剑，背后深青衣帔。',file:'virudhaka-reviewed.glb',faceY:1.69}
];
const approvedFaces=new Set(['ksitigarbha','shakyamuni','guanyin','virudhaka']);
let referenceKind:'target'|'source'='target';
function updateReference(){
 const c=characters[selected],source=referenceKind==='source';
 const picture=document.querySelector<HTMLImageElement>('#reference-face')!;
 picture.src=import.meta.env.BASE_URL+'models/video-cast/reference-faces/'+c.id+(source?'-source.png':'-detail.png');
 picture.alt=c.name+(source?'的原始参考脸部裁图':'的高清面容参考');
 document.querySelector('#reference-caption')!.textContent=source?'原帧五官':approvedFaces.has(c.id)?'已确认的面容':'面容修整参考';
 document.querySelector('#reference-note')!.textContent=source?'原始素材裁图':approvedFaces.has(c.id)?'以此校准五官与微笑':'尚待确认的面容方向';
 document.querySelector('#reference-source')!.textContent=source?'查看面容参考':'查看原帧';
}
const canvas=document.querySelector<HTMLCanvasElement>('#model-canvas')!,viewport=document.querySelector<HTMLElement>('.viewport')!,status=document.querySelector<HTMLElement>('#load-status')!;
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,30),controls=new OrbitControls(camera,canvas);controls.enableDamping=false;controls.enablePan=true;controls.minDistance=.45;controls.maxDistance=7;controls.maxPolarAngle=Math.PI*.84;controls.autoRotateSpeed=.7;
const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;scene.environmentIntensity=.55;room.dispose();pmrem.dispose();
const hemisphere=new T.HemisphereLight('#ffffff','#88928d',1);scene.add(hemisphere);
const key=new T.DirectionalLight('#ffffff',2.2);key.position.set(-3,5,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-2;key.shadow.camera.right=2;key.shadow.camera.top=3;key.shadow.camera.bottom=-1;key.shadow.normalBias=.02;scene.add(key);
const rim=new T.DirectionalLight('#e8f0ff',1);rim.position.set(3,3,-3);scene.add(rim);
const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({color:'#4a5145',opacity:.18}));floor.rotation.x=-Math.PI/2;floor.position.y=-.005;floor.receiveShadow=true;scene.add(floor);
let model:T.Group|undefined,sequence=0,selected=0,clay=false,wire=false,alive=true,close=false,warm=false,currentAngle=0,reference=false;
const clayMaterial=new T.MeshStandardMaterial({color:'#a9b4a8',roughness:.7});
const originalMaterials=new Map<T.Mesh,T.Material|T.Material[]>();
function render(){if(alive)renderer.render(scene,camera);}
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render();}
function angle(a=0){currentAngle=a;const size=model?new T.Box3().setFromObject(model).getSize(new T.Vector3()):new T.Vector3(1,2,1);const width=Math.abs(Math.cos(a))*size.x+Math.abs(Math.sin(a))*size.z;const distance=close ? .82 :Math.max(4.8,width/camera.aspect/2/Math.tan(T.MathUtils.degToRad(16))*1.18);const y=close?characters[selected].faceY:1.02;controls.target.set(0,y,0);camera.position.set(Math.sin(a)*distance,y+(close ? .015 : .21),Math.cos(a)*distance);controls.update();document.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(Math.abs(Number(b.dataset.angle)-a)<.01)));render();}
function setLighting(){hemisphere.color.set(warm?'#fff1d8':'#ffffff');key.color.set(warm?'#ffe5be':'#ffffff');rim.color.set(warm?'#e4edff':'#e8f0ff');render();}
function clearModel(){if(!model)return;scene.remove(model);const materials=new Set<T.Material>(),textures=new Set<T.Texture>();model.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of ([] as T.Material[]).concat(originalMaterials.get(o)??o.material)){materials.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)textures.add(value);}}});materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());originalMaterials.clear();model=undefined;}
function applyMode(){model?.traverse(o=>{if(o instanceof T.Mesh){o.material=clay?clayMaterial:originalMaterials.get(o)!;for(const m of ([] as T.Material[]).concat(o.material))if('wireframe'in m)(m as T.MeshStandardMaterial).wireframe=wire;}});render();}
async function select(index:number){
 const token=++sequence;selected=index;const c=characters[index];status.hidden=false;status.textContent='正在载入'+c.name+'…';document.body.dataset.ready='false';clearModel();
 document.querySelector('#character-name')!.textContent=c.name;document.querySelector('#character-details')!.textContent='慈祥微笑，眉眼舒缓。'+c.detail;document.querySelector('#ordinal')!.textContent=String(index+1).padStart(2,'0')+' / '+String(characters.length).padStart(2,'0');
 updateReference();const href=import.meta.env.BASE_URL+'models/video-cast/'+c.file+'?revision=20261210-profile';const download=document.querySelector<HTMLAnchorElement>('#download')!;download.href=href;download.download=c.name+'·'+c.subtitle+'.glb';document.querySelectorAll<HTMLButtonElement>('[data-character]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.character)===index)));
 try{const gltf=await new GLTFLoader().loadAsync(href);if(token!==sequence||!alive){gltf.scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of ([] as T.Material[]).concat(o.material)){for(const v of Object.values(m))if(v instanceof T.Texture)v.dispose();m.dispose();}}});return;}
  model=gltf.scene;model.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;originalMaterials.set(o,o.material);}});scene.add(model);applyMode();angle(0);status.hidden=true;document.body.dataset.ready='true';
 }catch{if(token!==sequence)return;status.textContent='人物暂未载入，请刷新重试。';document.body.dataset.ready='error';}
}
const list=document.querySelector('#characters')!;characters.forEach((c,i)=>{const b=document.createElement('button');b.className='character';b.dataset.character=String(i);b.setAttribute('aria-pressed','false');const name=document.createElement('span'),sub=document.createElement('small');name.textContent=c.name;sub.textContent=c.subtitle;b.append(name,sub);b.onclick=()=>{void select(i);};list.append(b);});
document.querySelectorAll<HTMLButtonElement>('[data-angle]').forEach(b=>b.onclick=()=>angle(Number(b.dataset.angle)));
document.querySelector<HTMLButtonElement>('#clay')!.onclick=e=>{clay=!clay;(e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(clay));applyMode();};
document.querySelector<HTMLButtonElement>('#wireframe')!.onclick=e=>{wire=!wire;(e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(wire));applyMode();};
document.querySelector<HTMLButtonElement>('#rotate')!.onclick=e=>{controls.autoRotate=!controls.autoRotate;(e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(controls.autoRotate));};
document.querySelector<HTMLButtonElement>('#closeup')!.onclick=e=>{close=!close;(e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(close));angle(currentAngle);};
document.querySelector<HTMLButtonElement>('#reference-toggle')!.onclick=e=>{reference=!reference;(e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(reference));document.querySelector<HTMLElement>('#reference-panel')!.hidden=!reference;if(reference){close=true;document.querySelector('#closeup')!.setAttribute('aria-pressed','true');angle(0);}};
document.querySelector<HTMLButtonElement>('#reference-source')!.onclick=()=>{referenceKind=referenceKind==='target'?'source':'target';updateReference();};
document.querySelector<HTMLButtonElement>('#warm')!.onclick=e=>{warm=!warm;(e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed',String(warm));setLighting();};
document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{clay=false;wire=false;close=false;warm=false;reference=false;document.querySelector<HTMLElement>('#reference-panel')!.hidden=true;controls.autoRotate=false;for(const id of ['clay','wireframe','rotate','closeup','warm','reference-toggle'])document.querySelector('#'+id)!.setAttribute('aria-pressed','false');setLighting();applyMode();angle(0);};
controls.addEventListener('change',render);const observer=new ResizeObserver(resize);observer.observe(viewport);resize();void select(0);
renderer.setAnimationLoop(()=>{if(controls.autoRotate&&!document.hidden){controls.update();render();}});
Object.assign(window,{__characterReview:{select,angle,get:()=>({ready:document.body.dataset.ready,id:characters[selected].id,count:characters.length,meshes:originalMaterials.size,triangles:[...originalMaterials.keys()].reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),bounds:model?new T.Box3().setFromObject(model).getSize(new T.Vector3()).toArray():[],textures:[...new Set([...originalMaterials.values()].flatMap(m=>([] as T.Material[]).concat(m)).flatMap(m=>Object.values(m).filter((v):v is T.Texture=>v instanceof T.Texture)))].map(t=>({width:(t.image as {width?:number})?.width,height:(t.image as {height?:number})?.height,colorSpace:t.colorSpace})),detailedFaces:[...originalMaterials.keys()].filter(m=>m.userData.faceTextureResolution===2048||m.parent?.userData.faceTextureResolution===2048).length,reference,clay,wire,close,warm,camera:camera.position.toArray()})}});
addEventListener('pagehide',()=>{alive=false;sequence++;renderer.setAnimationLoop(null);observer.disconnect();controls.dispose();clearModel();clayMaterial.dispose();floor.geometry.dispose();(floor.material as T.Material).dispose();environment.dispose();renderer.dispose();});
