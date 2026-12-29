import * as T from 'three';
import {displayRatio} from '../scene-runtime/display-quality.ts';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {FXAAPass} from 'three/addons/postprocessing/FXAAPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {buildAtlas,buildCosmos,buildDestination,buildRegion,disposeModel,type BuiltScene,type WorldInteraction} from './models';
import {sceneById,type AtlasScene,groupColors} from './data';

const environments=new Map<string,Promise<T.DataTexture>>();
function environment(url:string){if(!environments.has(url))environments.set(url,new HDRLoader().loadAsync(url).then(t=>{t.mapping=T.EquirectangularReflectionMapping;t.flipY=false;t.needsUpdate=true;return t;}));return environments.get(url)!;}
function environmentDome(texture:T.Texture,rotation:number,clearGold=false){
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,fog:false,uniforms:{panorama:{value:texture},rotation:{value:rotation},clearGold:{value:clearGold?1:0}},vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 direction;uniform sampler2D panorama;uniform float rotation;uniform float clearGold;void main(){vec3 d=normalize(direction);vec2 uv=vec2(fract(atan(d.z,d.x)/6.2831853+.5+rotation/6.2831853),clamp(.5-asin(d.y)/3.14159265*2.2,.001,.999));vec3 hdr=texture2D(panorama,uv).rgb;float high=max(max(hdr.r,hdr.g),hdr.b);float ratio=min(min(hdr.r,hdr.g),hdr.b)/max(high,.001);float cloud=smoothstep(.45,.94,ratio);vec3 sky=mix(vec3(.65,.67,.57),vec3(.13,.32,.55),smoothstep(0.,.38,d.y));vec3 lit=mix(vec3(.73,.65,.49),vec3(.93,.91,.82),clamp(high*.7,0.,1.));if(clearGold>.5){sky=mix(vec3(.25,.56,.93),vec3(.025,.16,.55),smoothstep(-.03,.65,d.y));lit=mix(vec3(.90,.84,.67),vec3(1.55,1.52,1.40),clamp(high,0.,1.));}gl_FragColor=vec4(mix(sky,lit,cloud*(clearGold>.5?.22:.8)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`});
 const dome=new T.Mesh(new T.SphereGeometry(7500,48,24),material);dome.renderOrder=-20;return dome;
}

export class AtlasViewer{
 renderer:T.WebGLRenderer;scene=new T.Scene();camera=new T.PerspectiveCamera(48,1,.3,16000);controls:OrbitControls;model?:BuiltScene;private sun=new T.DirectionalLight('#ffe4b5',3);private fill=new T.DirectionalLight('#b0c9dc',.8);private environmentLight=new T.HemisphereLight('#becddd','#373c2e',.85);private painted=false;
 reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;walking=false;rotating=false;private labels:HTMLElement[]=[];private residentLabels:HTMLElement[]=[];private clock=new T.Timer();private frame=0;private keys=new Set<string>();private yaw=0;private pitch=0;private pointer?:{x:number;y:number};private resizeObserver:ResizeObserver;private animation=0;private target=new T.Vector3();private eye=new T.Vector3();private transition=0;private stars:T.Points;private composer?:EffectComposer;private bloomPass?:UnrealBloomPass;private antialiasPass?:FXAAPass;
 constructor(public canvas:HTMLCanvasElement,public overlay:HTMLElement,public onSelect:(id:string)=>void,public onHover:(id:string|null,x:number,y:number)=>void,public onInteraction:(item:WorldInteraction)=>void=()=>{}){
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.info.autoReset=false;
  this.controls=new OrbitControls(this.camera,canvas);this.controls.enableDamping=true;this.controls.dampingFactor=.07;this.controls.minDistance=8;this.controls.maxDistance=180;this.controls.maxPolarAngle=Math.PI*.78;this.controls.enablePan=true;
  this.scene.add(this.environmentLight);this.sun.position.set(-500,900,500);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.bias=-.00008;this.sun.shadow.normalBias=.3;this.scene.add(this.sun,this.sun.target);this.fill.position.set(200,400,800);this.scene.add(this.fill);
  const stars:number[]=[];let seed=151;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<900;i++)stars.push((random()-.5)*430,random()*180-35,(random()-.5)*360);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(stars,3));this.stars=new T.Points(geo,new T.PointsMaterial({color:'#b6c5b1',size:.19,transparent:true,opacity:.65,sizeAttenuation:true}));this.scene.add(this.stars);
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas.parentElement!);
  canvas.addEventListener('pointerdown',e=>{this.pointer={x:e.clientX,y:e.clientY};if(this.walking)canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!this.walking||!this.pointer||!e.buttons)return;this.yaw-=(e.clientX-this.pointer.x)*.004;this.pitch=T.MathUtils.clamp(this.pitch-(e.clientY-this.pointer.y)*.004,-1.1,1.1);this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');this.pointer={x:e.clientX,y:e.clientY};});
  canvas.addEventListener('pointerup',()=>{this.pointer=undefined;});canvas.addEventListener('pointercancel',()=>{this.pointer=undefined;});
  window.addEventListener('keydown',this.keydown);window.addEventListener('keyup',this.keyup);window.addEventListener('blur',this.clearKeys);document.addEventListener('visibilitychange',this.visibility);
  this.clock.connect(document);this.resize();this.animate();
 }
 private keydown=(e:KeyboardEvent)=>{if((e.target as HTMLElement).closest('input,textarea,button,dialog,select'))return;if(this.walking&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){this.keys.add(e.code);e.preventDefault();}};
 private keyup=(e:KeyboardEvent)=>{this.keys.delete(e.code);};
 private clearKeys=()=>{this.keys.clear();this.pointer=undefined;};
 private visibility=()=>{this.clearKeys();};
 private palaceView=false;
 private resize(){
  const {width,height}=this.canvas.getBoundingClientRect();
  if(!width||!height)return;
  const nativeRatio=Math.min(devicePixelRatio,1.65);
  const ratio=this.palaceView?Math.max(nativeRatio,displayRatio(width,height,true,1)):nativeRatio;
  this.renderer.setDrawingBufferSize(width,height,ratio);
  this.camera.aspect=width/height;this.camera.updateProjectionMatrix();
  this.composer?.setSize(this.canvas.width,this.canvas.height);
 }
 private load(model:BuiltScene,palaceView=false){
  if(palaceView!==this.palaceView){this.palaceView=palaceView;this.resize();}
  this.setWalking(false);this.onHover(null,0,0);if(this.model)disposeModel(this.model.root);this.model=model;this.scene.add(model.root);
  if(model.lighting?.bloom){if(!this.composer){this.composer=new EffectComposer(this.renderer);this.composer.setPixelRatio(1);this.composer.addPass(new RenderPass(this.scene,this.camera));this.bloomPass=new UnrealBloomPass(new T.Vector2(800,600),.6,.45,1.45);this.composer.addPass(this.bloomPass);this.composer.addPass(new OutputPass());this.antialiasPass=new FXAAPass();this.composer.addPass(this.antialiasPass);this.resize();}this.bloomPass!.strength=model.lighting.bloom;this.antialiasPass!.enabled=Boolean(model.lighting.fxaa);}this.stars.visible=model.stars??true;this.scene.background=new T.Color(model.sky);this.scene.fog=new T.FogExp2(model.sky,model.fogDensity??.0011);this.renderer.toneMappingExposure=model.exposure??1.12;
  const light=model.lighting,span=light?.shadowSpan??Math.min(model.extent*.65,900),shadow=this.sun.shadow.camera;shadow.left=-span;shadow.right=span;shadow.top=span;shadow.bottom=-span;shadow.near=1;shadow.far=7000;shadow.updateProjectionMatrix();this.sun.target.position.copy(light?new T.Vector3(...light.target):model.target);this.sun.position.fromArray(light?.sun??[-500,900,500]);this.sun.color.set(light?.color??'#ffe4b5');this.sun.intensity=light?.intensity??3;this.sun.shadow.normalBias=light?.environment?.08:.3;this.sun.shadow.needsUpdate=true;this.environmentLight.intensity=light?.ambient??(model.sky==='#253343'?1.1:.85);
  this.fill.intensity=light?.fill??(light?.environment?1.3:.5);this.fill.color.set(light?.environment?'#ffe8cd':'#94bdd3');this.fill.position.fromArray(light?.environment?[200,400,800]:[100,80,-180]);this.sun.shadow.autoUpdate=!light;model.ready?.then(()=>{if(this.model===model)this.sun.shadow.needsUpdate=true;});this.scene.environment=null;this.scene.backgroundRotation.set(0,light?.rotation??0,0);this.scene.environmentRotation.copy(this.scene.backgroundRotation);this.scene.environmentIntensity=light?.clearGoldSky?.62:.48;this.scene.backgroundIntensity=.85;
  if(light?.environment)environment(light.environment).then(t=>{if(this.model!==model)return;this.scene.environment=t;model.root.add(environmentDome(t,light.rotation??0,light.clearGoldSky));this.sun.shadow.needsUpdate=true;}).catch(()=>console.warn('天空材质尚未载入，暂用背景色。'));
  this.camera.fov=model.fov??48;this.camera.updateProjectionMatrix();
  this.controls.minDistance=4;this.controls.maxDistance=model.extent*1.6;this.controls.maxPolarAngle=model.orbitPolarMax??(model.lighting?Math.PI*.4999:model.groundHeight?Math.PI*.49:Math.PI*.7);
  this.target.copy(model.target);this.eye.copy(model.eye);this.transition=this.model&&this.frame>2&&!this.reduced?1:0;if(!this.transition){this.camera.position.copy(this.eye);this.controls.target.copy(this.target);this.controls.update();}
  this.overlay.replaceChildren();this.labels=[];this.residentLabels=[];
  for(const a of model.anchors){const s=sceneById.get(a.id)!;const el=document.createElement('button');el.className='atlas-pin';el.dataset.id=s.id;el.style.setProperty('--pin',groupColors[s.group]);el.innerHTML=`<i aria-hidden="true"></i><span>${s.name}<small>${s.id==='trayastrimsa'?'地藏法会':s.group}</small></span>`;el.setAttribute('aria-label',`查看${s.name}与相关法会`);el.addEventListener('click',()=>this.onSelect(s.id));el.addEventListener('pointerenter',e=>this.onHover(s.id,e.clientX,e.clientY));el.addEventListener('pointerleave',()=>this.onHover(null,0,0));el.addEventListener('focus',()=>{const r=el.getBoundingClientRect();this.onHover(s.id,r.x,r.bottom);});el.addEventListener('blur',()=>this.onHover(null,0,0));this.overlay.append(el);this.labels.push(el);}
 }
 private residentPins(){
  if(!this.model)return;const rect=this.canvas.getBoundingClientRect();
  if(this.residentLabels.length!==(this.model.interactions?.length??0)){
   this.residentLabels.forEach(e=>e.remove());this.residentLabels=[];
   for(const item of this.model.interactions??[]){const button=document.createElement('button');button.className='atlas-resident-pin'+(item.conversation?' atlas-conversation-pin':'');button.dataset.resident=item.id;if(item.conversation){button.dataset.conversation=item.conversation;const title=document.createElement('strong'),line=document.createElement('span');title.textContent=item.title;button.append(title,line);}else button.textContent=item.title;button.setAttribute('aria-label',item.id==='amitabha'?'查看阿弥陀佛身相的经文依据':'与'+item.title+'交流');button.onclick=()=>this.onInteraction(item);this.overlay.append(button);this.residentLabels.push(button);}
  }
  this.model.interactions?.forEach((item,i)=>{const p=item.at.clone().project(this.camera),el=this.residentLabels[i],x=(p.x*.5+.5)*rect.width,y=(-p.y*.5+.5)*rect.height;el.hidden=p.z>1||p.z< -1||x<40||x>rect.width-40||y<90||y>rect.height-100||(!this.walking&&!item.conversation&&item.id!=='amitabha');el.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`;if(item.conversation){const line=el.querySelector('span')!,text=item.speaker+'：'+item.line;if(line.textContent!==text){line.textContent=text;el.dataset.turn=String(item.turn);}}});
 }
 overview(){this.load(buildAtlas());}
 cosmos(level:number){this.load(buildCosmos(level));}
 region(scenes:AtlasScene[],page=0){this.load(buildRegion(scenes,page));}
 visit(s:AtlasScene){this.load(buildDestination(s),s.id==='trayastrimsa');}
 select(id:string){this.labels.forEach(el=>el.classList.toggle('selected',el.dataset.id===id));}
 reset(){if(!this.model)return;this.setWalking(false);this.target.copy(this.model.target);this.eye.copy(this.model.eye);this.transition=1;}
 reviewView(eye:[number,number,number],target:[number,number,number]){this.setWalking(false);this.transition=0;this.camera.position.fromArray(eye);this.controls.target.fromArray(target);this.controls.update();}
 focusInteraction(id:string){const item=this.model?.interactions?.find(i=>i.id===id);if(!item)return;this.setWalking(false);this.target.copy(item.at).add(new T.Vector3(0,-7,0));this.eye.copy(this.target).add(new T.Vector3(0,8,57));this.transition=1;}
 zoom(factor:number){const d=this.camera.position.clone().sub(this.controls.target);d.multiplyScalar(factor);const len=T.MathUtils.clamp(d.length(),this.controls.minDistance,this.controls.maxDistance);d.setLength(len);this.camera.position.copy(this.controls.target).add(d);}
 setReduced(value:boolean){this.reduced=value;if(value)this.setRotation(false);}
 setRotation(value:boolean){this.rotating=value&&!this.reduced;this.controls.autoRotate=this.rotating&&!this.walking;this.controls.autoRotateSpeed=.3;}
 setPainted(value:boolean){this.painted=value;}
 setWalking(value:boolean){this.walking=value;this.clearKeys();this.controls.enabled=!value;this.controls.autoRotate=this.rotating&&!value;if(value){this.transition=0;this.camera.position.copy(this.model?.walkStart??new T.Vector3(0,2.6,14));this.yaw=this.model?.walkHeading??0;this.pitch=-.03;this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');this.canvas.focus();}else{this.controls.target.copy(this.model?.target??new T.Vector3());}}
 move(direction:string,dt=.18){if(!this.walking)return;const forward=new T.Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));const side=new T.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));this.camera.position.addScaledVector(direction==='left'||direction==='right'?side:forward,dt*(this.model?.travelSpeed??8)*(direction==='back'||direction==='left'?-1:1));const max=this.model?.extent??50;this.camera.position.x=T.MathUtils.clamp(this.camera.position.x,-max,max);this.camera.position.z=T.MathUtils.clamp(this.camera.position.z,-max,max);if(this.model?.groundHeight)this.camera.position.y=this.model.groundHeight(this.camera.position.x,this.camera.position.z)+2.1;}
 private animate=()=>{
  this.animation=requestAnimationFrame(this.animate);if(document.hidden)return;this.clock.update();const dt=Math.min(this.clock.getDelta(),.04);this.frame++;if(this.painted&&this.frame%24!==0)return;
  if(this.walking){if(this.keys.has('ArrowUp')||this.keys.has('KeyW'))this.move('forward',dt);if(this.keys.has('ArrowDown')||this.keys.has('KeyS'))this.move('back',dt);if(this.keys.has('ArrowLeft')||this.keys.has('KeyA'))this.move('left',dt);if(this.keys.has('ArrowRight')||this.keys.has('KeyD'))this.move('right',dt);}
  else{if(this.transition){this.camera.position.lerp(this.eye,this.reduced?1:.08);this.controls.target.lerp(this.target,this.reduced?1:.08);if(this.camera.position.distanceTo(this.eye)<.05)this.transition=0;}this.controls.update();}
  if(!this.reduced){this.model?.water.forEach(m=>{m.uniforms.time.value+=dt;});this.model?.root.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&o.material.userData.shader?.uniforms.atlasTime)o.material.userData.shader.uniforms.atlasTime.value+=dt;});}
  this.model?.update?.(this.camera,dt,this.reduced);this.residentPins();
  this.renderer.info.reset();if(this.model?.lighting?.bloom&&this.composer)this.composer.render();else this.renderer.render(this.scene,this.camera);
  if(this.model&&this.frame%2===0){const rect=this.canvas.getBoundingClientRect();const occupied:{x:number;y:number}[]=[];const title=document.querySelector('.atlas-map-title')?.getBoundingClientRect();this.model.anchors.forEach((a,i)=>{const el=this.labels[i];const p=a.at.clone().project(this.camera);const x=(p.x*.5+.5)*rect.width,y=(-p.y*.5+.5)*rect.height;let hide=p.z>1||p.z< -1||x<30||x>rect.width-30||y<90||y>rect.height-90;const gx=x+rect.left,gy=y+rect.top;if(gx<70||gx>innerWidth-70)hide=true;if(title&&gx>title.left-45&&gx<title.right+45&&gy>title.top-25&&gy<title.bottom+25)hide=true;const overlap=occupied.some(o=>Math.abs(o.x-x)<100&&Math.abs(o.y-y)<42);if(overlap&&!el.classList.contains('selected'))hide=true;if(!hide)occupied.push({x,y});el.hidden=hide;el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;});}
 };
 dispose(){cancelAnimationFrame(this.animation);this.resizeObserver.disconnect();window.removeEventListener('keydown',this.keydown);window.removeEventListener('keyup',this.keyup);window.removeEventListener('blur',this.clearKeys);document.removeEventListener('visibilitychange',this.visibility);this.clock.dispose();this.controls.dispose();if(this.model)disposeModel(this.model.root);this.stars.geometry.dispose();(this.stars.material as T.Material).dispose();this.composer?.passes.forEach(p=>p.dispose());this.composer?.dispose();this.renderer.dispose();}
}
