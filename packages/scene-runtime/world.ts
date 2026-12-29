import * as T from 'three';
import {cloudOcean} from './cloud-ocean.ts';
import {AerialView} from './aerial-view.ts';
import type {AudioFrame,Vec3} from '../dialogue-runtime/spatial-audio.ts';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {displayRatio,nextScale} from './display-quality.ts';
import {FirstPerson} from './first-person.ts';
import {drawCompanionLabels,randomCompanionCount,type Listener} from '../dialogue-runtime/presence.ts';
import {seatedAudience,type AudienceMember} from './seated-audience.ts';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Craft,disposeObject,seeded,batchStatic} from './geometry.ts';
import {loadFigureAssets,prepareHeavenAssets,createFigure,createAssembly,createDragons,updateDragons,updateFigure,type FigureAssets} from './painted-figures.ts';
import {createPortals,type Portal} from './portals.ts';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {configureTextures,sceneTexture,sceneResources,settleResources,retryResources,disposeTextures} from './texture-resources.ts';
import type {Radiance} from './radiance.ts';
import {hellArtwork,hellEnvironment,disposeHellArtwork} from './hell-environments.ts';
import {environment} from './environments.ts';
import {heavenAtmosphere} from './heaven-atmosphere.ts';
import {heavenReflection} from './heaven-finishes.ts';
import type {SceneSpec} from '../content-schema/index.ts';

import {Emanations} from './emanations.ts';
import type {EmanationPhase} from '../dialogue-runtime/scene-presentation.ts';

type WorldState={segmentId?:string;emanations?:EmanationPhase;sceneId:string;speakerId:string;cameraId:string;radiance:number;index?:number};
export class World {
  readonly flight=new AerialView();
  private ocean?:ReturnType<typeof cloudOcean>;
  renderer:T.WebGLRenderer;scene=new T.Scene();camera=new T.PerspectiveCamera(43,1,0.2,1400);controls:OrbitControls;
  firstPerson:FirstPerson;listenerGroup?:T.Group;listeners:Listener[]=[];private listenerSignature='';private listenerSelf='';private companionLabels=drawCompanionLabels(randomCompanionCount());private companionSeed=Math.floor(Math.random()*4);
  portals:Portal[]=[];dragons?:T.Group;crowdCount=0;onFrame?:()=>void;
  emanations?:Emanations;karmaArtwork?:{caseId:string;file:string;mode:'cause'|'hell'};
  stage?:T.Group;backdrop?:T.Group;cachedHeaven?:T.Group;cachedStories=new Map<string,T.Group>();sceneBuildMs=0;actors=new Map<string,T.Group>();current?:SceneSpec;state?:WorldState;
  sky:T.ShaderMaterial;clouds:T.Group;glow:T.PointLight;light:T.DirectionalLight;cloudTexture!:T.Texture;environmentTarget:T.WebGLRenderTarget;
  assets?:FigureAssets;composer:EffectComposer;bloom:UnrealBloomPass;previousCamera=new T.Vector3();motion=0;private heavenEnvironment?:T.WebGLRenderTarget;
  private sceneLoadGeneration=0;private pendingResources:ReturnType<typeof sceneResources>=[];
  sceneArtReady=true;sceneArtFailed=false;cinematic=false;interacting=false;follow=true;reduced=false;quality='high';time=0;frame=0;disposed=false;isMoving=false;
  desiredPosition=new T.Vector3();desiredTarget=new T.Vector3();keys=new Set<string>();lastTime=0;onExplore:()=>void;
  width=1;height=1;observer:ResizeObserver;water?:T.Mesh;adaptiveScale=1;frameBudget:number[]=[];qualityCooldown=0;previousFrame=0;
  constructor(public canvas:HTMLCanvasElement,public specs:SceneSpec[],onExplore:()=>void){
    this.onExplore=onExplore;configureTextures(matchMedia('(max-width:700px)').matches);
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    this.firstPerson=new FirstPerson(this.camera,canvas);
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
    this.renderer.setPixelRatio(1);this.renderer.info.autoReset=false;this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.96;
    const pmrem=new T.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.environmentTarget=pmrem.fromScene(room,.04);this.scene.environment=this.environmentTarget.texture;this.scene.environmentIntensity=.20;room.dispose();pmrem.dispose();
    this.composer=new EffectComposer(this.renderer);this.composer.addPass(new RenderPass(this.scene,this.camera));this.bloom=new UnrealBloomPass(new T.Vector2(1,1),.32,.55,1.28);this.composer.addPass(this.bloom);this.composer.addPass(new OutputPass());
    this.scene.fog=new T.FogExp2('#edf6ff',0.0028);
    this.scene.add(new T.HemisphereLight('#f9fcff','#c8bba3',1.15));
    this.light=new T.DirectionalLight('#fff5df',2.8);this.light.position.set(-12,22,12);this.light.castShadow=true;this.light.shadow.mapSize.set(1024,1024);Object.assign(this.light.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:.1,far:150});this.light.shadow.bias=-.0008;this.light.shadow.normalBias=.035;this.scene.add(this.light);
    const rim=new T.DirectionalLight('#d5ebff',1.1);rim.position.set(15,10,-20);this.scene.add(rim);
    this.glow=new T.PointLight('#ffd797',65,35,1.4);this.glow.position.set(0,10,-3);this.scene.add(this.glow);
    this.sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{upper:{value:new T.Color('#a9ccdc')},lower:{value:new T.Color('#ffedc3')},time:{value:0},radiance:{value:0.25}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 v;uniform vec3 upper;uniform vec3 lower;uniform float radiance;void main(){vec3 n=normalize(v);float h=smoothstep(-.16,.18,n.y);vec3 col=mix(lower,upper,h);float light=pow(max(0.,dot(n,normalize(vec3(-.2,.15,-1.)))),18.);col+=vec3(.24,.16,.055)*light*(.55+radiance*.6);gl_FragColor=vec4(col,1.);}'});
    const worldSky=new T.Mesh(new T.SphereGeometry(1100,48,32),this.sky);worldSky.name='world-sky';this.scene.add(worldSky);
    this.cloudTexture=sceneTexture('textures/celestial-cloud.png');
    this.clouds=new T.Group();const rng=seeded(9);
    for(let i=0;i<44;i++){const sprite=new T.Sprite(new T.SpriteMaterial({map:this.cloudTexture,color:i%4?'#ffffff':'#fff0e8',transparent:true,opacity:.85,depthWrite:false}));const a=rng()*Math.PI*2,r=27+rng()*95,x=Math.cos(a)*r,z=Math.sin(a)*r,y=z<-15?-3+(r>70?7:0)+rng()*2:-8+rng();sprite.position.set(x,y,z);sprite.scale.set(24+rng()*36,8+rng()*9,1);sprite.userData.origin=sprite.position.clone();sprite.userData.phase=rng()*6;this.clouds.add(sprite);}this.scene.add(this.clouds);
    const particles=new Float32Array(220*3);for(let i=0;i<220;i++){particles[i*3]=(rng()-.5)*70;particles[i*3+1]=rng()*22;particles[i*3+2]=(rng()-.5)*70;}
    const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(particles,3));const dust=new T.Points(dustGeo,new T.PointsMaterial({color:'#e3c98b',size:0.055,transparent:true,opacity:0.65,depthWrite:false}));dust.name='dust';this.scene.add(dust);
    this.controls=new OrbitControls(this.camera,canvas);this.controls.enableDamping=false;this.controls.minDistance=4;this.controls.maxDistance=160;this.controls.maxPolarAngle=Math.PI*0.49;this.controls.minPolarAngle=0.18;this.controls.panSpeed=0.8;this.controls.rotateSpeed=0.4;this.controls.zoomSpeed=0.8;
    this.controls.addEventListener('start',()=>{this.interacting=true;this.bloom.enabled=false;this.explore();this.canvas.parentElement?.classList.add('is-exploring');});
    this.controls.addEventListener('end',()=>{this.interacting=false;this.bloom.enabled=this.quality==='high'&&this.adaptiveScale>.85;this.canvas.parentElement?.classList.remove('is-exploring');});
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);this.resize();this.animate(0);
  }
  resize(){
    const width=this.canvas.clientWidth,height=this.canvas.clientHeight;
    if(!width||!height)return;
    const resized=width!==this.width||height!==this.height;
    this.width=width;this.height=height;this.configureShadowQuality();
    const ratio=displayRatio(width,height,this.quality==='high',this.adaptiveScale);
    // setDrawingBufferSize resizes the physical buffer without rewriting CSS.
    if(resized||this.renderer.getPixelRatio()!==ratio){
      this.renderer.setDrawingBufferSize(width,height,ratio);
      this.composer.setSize(this.canvas.width,this.canvas.height);
    }
    this.camera.aspect=width/height;if(!this.flight.active)this.firstPerson.resize();this.camera.updateProjectionMatrix();
    if(resized&&this.current&&this.follow)this.setCamera(false);
  }
  loadAssets(){this.assets=loadFigureAssets();}
  private watchSceneResources(){
    const generation=++this.sceneLoadGeneration;
    const used=this.pendingResources=sceneResources(this.scene);
    this.sceneArtReady=used.every(resource=>resource.status!=='loading');
    this.sceneArtFailed=used.some(resource=>resource.status==='error');
    this.backdrop?.userData.refreshReflection?.();
    if(this.sceneArtReady)return;
    void settleResources(used).then(failed=>{
      if(this.disposed||generation!==this.sceneLoadGeneration)return;
      this.sceneArtReady=true;this.sceneArtFailed=failed.length>0;this.backdrop?.userData.refreshReflection?.();
    });
  }
  retrySceneAssets(){retryResources(this.pendingResources);this.watchSceneResources();}
  assetStatus(){return this.pendingResources.map(({file,status})=>({file,status}));}
  heavenBackdrop(){if(!this.cachedHeaven){prepareHeavenAssets(this.assets!);this.cachedHeaven=environment(new Craft(),'heaven');const atmosphere=heavenAtmosphere(this.assets!,this.cloudTexture),architectureTick=this.cachedHeaven.userData.tick;this.cachedHeaven.add(atmosphere);this.cachedHeaven.userData.tick=(time:number)=>{architectureTick?.(time);atmosphere.userData.tick(time,this.firstPerson.arrivalMist*(1-this.flight.blend));};this.cachedHeaven.userData.style='原有天宫建筑、高清人物、分层云海';const assembly=createAssembly(this.assets!);this.cachedHeaven.userData.crowdCount=assembly.userData.count;this.cachedHeaven.add(assembly,createDragons(this.assets!));}return this.cachedHeaven;}
  storyBackdrop(c:Craft,spec:SceneSpec){const cacheable=['courtyard','temple','home','family','sea'].includes(spec.id);if(cacheable&&this.cachedStories.has(spec.environment))return this.cachedStories.get(spec.environment)!;const root=environment(c,spec.environment,spec);if(cacheable)this.cachedStories.set(spec.environment,root);return root;}
  setState(state:WorldState){
    if(!this.assets)return;
    const previousEnvironment=this.current?.environment,changed=this.current?.id!==state.sceneId,oldSpeaker=this.state?.speakerId,oldCamera=this.state?.cameraId;this.state=state;
    if(changed){this.endFlight();const buildStart=performance.now();this.portals.forEach(p=>p.dispose());if(this.backdrop===this.cachedHeaven||[...this.cachedStories.values()].includes(this.backdrop!))this.backdrop?.removeFromParent();this.emanations?.dispose();if(this.stage)disposeObject(this.stage);this.actors.clear();this.karmaArtwork=undefined;this.emanations=undefined;this.current=this.specs.find(s=>s.id===state.sceneId)!;const c=new Craft(),heaven=this.current.environment==='heaven';this.backdrop=heaven?this.heavenBackdrop():this.storyBackdrop(c,this.current);this.stage=new T.Group();this.stage.add(this.backdrop);this.stage.userData={...this.backdrop.userData};
      for(const a of this.current.actors){const actor=createFigure(a.id,this.assets,a.kind,!heaven);actor.position.fromArray(a.position);actor.scale.setScalar(a.scale??1);actor.rotation.y=a.rotation??0;this.stage.add(actor);this.actors.set(a.id,actor);}if(heaven){this.crowdCount=this.backdrop.userData.crowdCount;this.dragons=this.backdrop.getObjectByName('dragons') as T.Group;}else{this.dragons=undefined;this.crowdCount=0;}this.portals=createPortals(this.current.id);this.portals.forEach(p=>this.stage!.add(p.group));this.scene.add(this.stage);
      const sea=['sea','hell'].includes(this.current.environment),home=this.current.environment==='home',temple=this.current.environment==='temple';

      this.sky.uniforms.upper.value.set(heaven?'#078ef5':sea?'#303b45':home?'#142638':temple?'#8aa6b0':'#89b3bb');
      this.sky.uniforms.lower.value.set(heaven?'#b6e4ff':sea?'#b4755e':home?'#385351':'#ecd3ab');
      const fog=this.scene.fog as T.FogExp2;fog.color.set(heaven?'#edf6ff':sea?'#4c6269':home?'#3b4943':'#cbbd9c');fog.density=heaven?.0028:sea?.0010:home?.012:.006;
      this.scene.getObjectByName('world-sky')!.visible=!sea;this.clouds.visible=heaven;this.light.intensity=heaven?2:sea?1.3:home?.65:1.5;
      this.light.color.set(home?'#b0c8e9':sea?'#ffcfb3':'#fff5df');
      this.setEnvironmentLighting(heaven);
      this.water=this.stage.getObjectByName('water') as T.Mesh|undefined;this.frameBudget.length=0;this.qualityCooldown=performance.now()+1500;
      this.controls.maxDistance=this.current.environment==='heaven'?160:this.current.environment==='sea'?240:35;this.follow=true;this.setCamera(true);if(this.firstPerson.enabled){this.applyHumanScale();if(previousEnvironment!==this.current.environment)this.firstPerson.enter(this.current.environment,true);}this.refreshListeners();this.sceneBuildMs=performance.now()-buildStart;
    }else if(this.follow&&(oldSpeaker!==state.speakerId||oldCamera!==state.cameraId))this.setCamera(false);
    if(state.emanations&&state.emanations!=='none'&&!this.emanations){this.emanations=new Emanations();this.stage!.add(this.emanations.root);}
    this.emanations?.setPhase(state.emanations??'none',this.time,this.reduced);
    this.sky.uniforms.radiance.value=state.radiance;this.glow.intensity=this.current?.environment==='heaven'?8+state.radiance*15:3;
    const visibilityBefore=[...this.actors.values()].map(actor=>actor.visible).join(',');
    for(const [id,actor] of this.actors){const halo=actor.userData.halo as T.Group|undefined;if(halo)halo.scale.setScalar(id===state.speakerId?1.035:1);if(id==='yuedili'){actor.visible=this.current?.id==='family'||(state.index!==undefined&&state.index>=128&&state.index<=130);actor.userData.memory=this.current?.id==='family'&&(state.index??0)>=51;}if(id==='wudu'&&this.current?.id==='sea')actor.visible=(state.index??83)>=83;}
    if(changed||visibilityBefore!==[...this.actors.values()].map(actor=>actor.visible).join(','))this.watchSceneResources();
    if(changed||oldSpeaker!==state.speakerId){if(this.firstPerson.enabled||this.follow)this.focusSpeaker(this.reduced);}
  }
  setKarmaArtwork(caseId:string,file:string,mode:'cause'|'hell'){
    if(this.current?.environment!=='hell'||!this.stage)return;
    if(this.karmaArtwork?.file===file)return;
    if(this.backdrop)disposeObject(this.backdrop);
    this.backdrop=hellEnvironment(new Craft(),file,mode);this.stage.add(this.backdrop);this.stage.userData.tick=this.backdrop.userData.tick;
    this.karmaArtwork={caseId,file,mode};this.watchSceneResources();
  }
  clearKarmaArtwork(){
    if(!this.karmaArtwork||!this.current?.artwork||!this.stage)return;
    if(this.backdrop)disposeObject(this.backdrop);
    this.backdrop=hellEnvironment(new Craft(),this.current.artwork);this.stage.add(this.backdrop);this.stage.userData.tick=this.backdrop.userData.tick;
    this.karmaArtwork=undefined;this.watchSceneResources();
  }
  startFlight(){
    if(!this.current||this.cinematic||this.flight.active)return;
    this.flight.start(this.camera,this.current.environment);
    if(!this.flight.active)return;
    if(document.pointerLockElement===this.canvas)document.exitPointerLock();
    this.firstPerson.clear();
    for(const portal of this.portals)portal.group.visible=false;
    if(this.current.environment==='heaven'&&this.backdrop){
      this.backdrop.getObjectByName('assembly')?.userData.aerial(true);
      if(!this.ocean){this.ocean=cloudOcean();this.backdrop.add(this.ocean);}
      this.ocean.visible=true;
    }
    this.controls.enabled=false;
    this.canvas.parentElement?.classList.remove('is-exploring');
  }
  endFlight(){
    if(!this.flight.active)return;
    this.flight.stop(this.camera);this.resumeGroundView();
  }
  private resumeGroundView(){
    for(const portal of this.portals)portal.group.visible=true;
    if(this.ocean)this.ocean.visible=false;
    this.backdrop?.getObjectByName('assembly')?.userData.aerial(false);
    this.controls.enabled=!this.firstPerson.enabled&&!this.cinematic;
    this.firstPerson.clear();
    this.firstPerson.resize();
    this.backdrop?.userData.refreshReflection?.();
  }
  setFirstPerson(active:boolean){
    this.endFlight();
    if(active&&!this.firstPerson.enabled){this.companionLabels=drawCompanionLabels(randomCompanionCount(),this.companionLabels);this.companionSeed=Math.floor(Math.random()*4);}
    this.firstPerson.enable(active);this.controls.enabled=!active;this.isMoving=false;
    this.resetQuality();
    this.renderer.toneMappingExposure=active?.79:.96;this.bloom.strength=active?.18:.32;
    this.applyHumanScale();this.refreshListeners();this.watchSceneResources();
    this.light.shadow.needsUpdate=true;
    if(active){this.firstPerson.enter(this.current?.environment??'heaven');this.focusSpeaker(true);}else this.setCamera(true);
  }
  private setEnvironmentLighting(heaven:boolean){
    if(heaven&&!this.heavenEnvironment)this.heavenEnvironment=heavenReflection(this.renderer);
    this.scene.environment=heaven?this.heavenEnvironment!.texture:this.environmentTarget.texture;
    this.scene.environmentIntensity=heaven?.42:.20;
    this.light.position.set(heaven?-70:-12,heaven?115:22,heaven?60:12);
    this.light.target.position.set(0,heaven?5:0,heaven?-10:0);this.light.target.updateMatrixWorld();
    const extent=heaven?95:35;
    Object.assign(this.light.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,far:heaven?400:150});this.light.shadow.camera.updateProjectionMatrix();
    // 建筑静止，仅在进出场景或切换质量时重绘，水纹和云雾不投硬阴影。
    this.light.shadow.autoUpdate=!heaven;this.light.shadow.needsUpdate=true;
    this.configureShadowQuality();
  }
  private configureShadowQuality(){
    const size=this.current?.environment==='heaven'&&this.quality==='high'&&!matchMedia('(max-width:700px)').matches?2048:1024;
    if(this.light.shadow.mapSize.x===size)return;
    this.light.shadow.map?.dispose();this.light.shadow.map=null;this.light.shadow.mapSize.set(size,size);this.light.shadow.needsUpdate=true;
  }
  applyHumanScale(){
    const active=this.firstPerson.enabled,heaven=this.current?.environment==='heaven';
    if(this.listenerGroup)this.listenerGroup.visible=true;
    for(const spec of this.current?.actors??[]){const actor=this.actors.get(spec.id);if(!actor)continue;const huge=active&&heaven;actor.scale.setScalar((spec.scale??1)*(huge?1.34:1));actor.position.fromArray(spec.position);if(huge){actor.position.x*=1.48;if(actor.userData.id!=='shakyamuni')actor.position.z-=9;}}
    if(heaven){
      const platforms=this.backdrop?.getObjectByName('side-lotus-platforms');
      for(const platform of platforms?.children??[]){
        const actor=this.actors.get(platform.name);if(!actor)continue;
        platform.position.set(actor.position.x,0,actor.position.z);
        platform.scale.set(active?1.35:1,1,active?1.35:1);
      }
      this.backdrop?.userData.refreshReflection?.();
    }
  }
  setListeners(listeners:Listener[],self:string){
    this.listeners=listeners;this.listenerSelf=self;this.refreshListeners();
  }
  private refreshListeners(){
    if(!this.current)return;
    const environment=this.current.environment,signature=environment+':'+this.companionLabels.join(',')+':'+this.companionSeed+':'+this.listenerSelf+':'+this.listeners.map(p=>p.id+':'+p.seat+':'+p.label).join('|');
    if(signature===this.listenerSignature)return;this.listenerSignature=signature;
    if(this.listenerGroup)disposeObject(this.listenerGroup);
    this.listenerGroup=seatedAudience(environment,this.companionLabels,this.companionSeed,this.listeners,this.listenerSelf);this.scene.add(this.listenerGroup);this.watchSceneResources();
  }
  audienceStats(){return {companions:this.companionLabels.length,visible:this.listenerGroup?.userData.members.length??0,supports:this.listenerGroup?.userData.supportCount??0,members:(this.listenerGroup?.userData.members??[]) as AudienceMember[]};}
  listenerPoints(){return this.audienceStats().members.map(p=>({id:p.id,companion:p.companion,point:this.project(new T.Vector3(...p.position).add(new T.Vector3(0,1.64,0)))}));}
  lookAtListener(id:string){const person=this.audienceStats().members.find(p=>p.id===id);if(person)this.firstPerson.lookAt(new T.Vector3(...person.position).add(new T.Vector3(0,.95,0)));}
  setCinematic(active:boolean){this.cinematic=active;this.controls.enabled=!active;this.portals.forEach(p=>p.update(this.time,!active&&!this.interacting&&!this.reduced&&this.quality!=='low'));}
  setCamera(immediate:boolean){if(this.flight.active||!this.current||!this.state||this.firstPerson.enabled)return;const preset=this.current.cameras[this.state.cameraId]??this.current.cameras.wide;this.desiredPosition.fromArray(preset.position);this.desiredTarget.fromArray(preset.target);
    if(this.current.environment==='heaven'&&preset===this.current.cameras.wide){
      this.desiredPosition.set(0,12,51);this.desiredTarget.set(0,2.2,-14);
    }
    if(this.width/this.height<0.85){this.desiredPosition.sub(this.desiredTarget).multiplyScalar(1.38).add(this.desiredTarget);this.desiredPosition.x*=0.6;this.desiredTarget.y+=1.2;if(this.current.environment==='hell'){this.desiredPosition.x=-3;this.desiredTarget.x=-3;}}
    if(new URLSearchParams(location.search).get('视点')==='面容'&&this.current.environment==='heaven'){this.desiredPosition.set(1,21,6);this.desiredTarget.set(0,21,-18);}
    if(immediate||this.reduced){this.camera.position.copy(this.desiredPosition);this.controls.target.copy(this.desiredTarget);this.isMoving=false;this.controls.update();}else this.isMoving=true;
  }
  explore(){if(this.follow){this.follow=false;this.isMoving=false;this.onExplore();}}
  observeSea(){if(this.current?.environment!=='sea')return;this.explore();this.camera.position.set(0,7,4);this.controls.target.set(0,1,-35);this.controls.update();}
  focusSpeaker(immediate=false){
    if(this.flight.active)return;
    const actor=this.actors.get(this.state?.speakerId??'');if(!actor?.visible)return;
    updateFigure(actor,this.camera,this.time,true);
    const body=actor.userData.body as T.Group;body.updateWorldMatrix(true,false);
    const point=body.localToWorld(new T.Vector3((actor.userData.headX??0)*actor.userData.height,actor.userData.height*(actor.userData.headY??.84),0));
    // Keep the speaker horizontally centred with the marble court and near ponds in frame.
    if(this.current?.environment==='heaven'){
      if(this.firstPerson.enabled)point.y=Math.min(point.y,8.3);
      else if(this.state?.cameraId==='wide')point.y=Math.min(point.y,2.2);
    }
    if(this.firstPerson.enabled){this.firstPerson.lookToward(point,immediate||this.reduced);return;}
    if(!this.follow)return;
    // Keep the established camera distance and move its attention to the speaker.
    this.desiredTarget.copy(point);
    if(immediate||this.reduced){this.controls.target.copy(point);this.controls.update();}else this.isMoving=true;
  }
  returnToNarration(){if(this.firstPerson.enabled){this.firstPerson.sit(this.reduced);this.focusSpeaker(this.reduced);return;}this.follow=true;this.setCamera(false);this.focusSpeaker(this.reduced);}
  move(direction:string){if(this.firstPerson.enabled){this.firstPerson.move(direction);return;}this.explore();const forward=new T.Vector3();this.camera.getWorldDirection(forward);forward.y=0;forward.normalize();const right=new T.Vector3().crossVectors(forward,this.camera.up).normalize();const delta=(direction==='forward'?forward:direction==='back'?forward.negate():direction==='left'?right.negate():right).multiplyScalar(0.65);this.camera.position.add(delta);this.controls.target.add(delta);this.constrain();}
  constrain(){if(this.firstPerson.enabled)return;const before=this.controls.target.clone(),sea=this.current?.environment==='sea';this.controls.target.x=T.MathUtils.clamp(this.controls.target.x,sea?-300:-22,sea?300:22);this.controls.target.y=T.MathUtils.clamp(this.controls.target.y,sea?2:.8,sea?90:16);this.controls.target.z=T.MathUtils.clamp(this.controls.target.z,sea?-400:-30,sea?300:24);this.camera.position.add(this.controls.target.clone().sub(before));this.camera.position.y=Math.max(sea?2:.7,this.camera.position.y);}
  setOptions(options:{reduced:boolean;quality:string}){this.reduced=options.reduced;this.quality=options.quality;this.resetQuality();this.controls.enableDamping=false;const dust=this.scene.getObjectByName('dust');if(dust)dust.visible=options.quality!=='low';if(options.reduced&&this.isMoving)this.setCamera(true);}
  private resetQuality(){
    this.adaptiveScale=1;this.frameBudget.length=0;this.qualityCooldown=performance.now()+2500;
    this.applyQuality();
  }
  applyQuality(){
    this.bloom.enabled=this.quality==='high'&&!this.interacting&&this.adaptiveScale>.85;
    this.resize();
  }
  sampleFrame(now:number){
    const interval=now-this.previousFrame;this.previousFrame=now;
    if(now<this.qualityCooldown||interval>150||interval<1||!this.current){this.frameBudget.length=0;return;}
    this.frameBudget.push(interval);
    if(this.frameBudget.length<45)return;
    const next=nextScale(this.adaptiveScale,this.frameBudget);
    this.frameBudget.length=0;
    if(next===this.adaptiveScale)return;
    this.adaptiveScale=next;this.applyQuality();this.qualityCooldown=now+2500;
  }
  animate=(now:number)=>{if(this.disposed)return;this.frame=requestAnimationFrame(this.animate);const dt=Math.min((now-this.lastTime)/1000,0.05);this.lastTime=now;if(this.cinematic||document.hidden){this.previousFrame=0;this.frameBudget.length=0;this.portals.forEach(p=>p.update(this.time,false));return;}this.sampleFrame(now);if(!this.reduced)this.time+=dt;
    if(this.flight.active){
      this.flight.update(this.camera,dt,this.reduced);
      if(!this.flight.active)this.resumeGroundView();
    }else{
    if(this.isMoving&&this.follow){const alpha=1-Math.exp(-dt*2.7);this.camera.position.lerp(this.desiredPosition,alpha);this.controls.target.lerp(this.desiredTarget,alpha);if(this.camera.position.distanceTo(this.desiredPosition)<0.025&&this.controls.target.distanceTo(this.desiredTarget)<0.025)this.isMoving=false;}
    if(this.firstPerson.enabled)this.firstPerson.tick(dt);else this.controls.update();this.constrain();
    }
    if(!this.reduced){if(this.clouds.visible)for(const child of this.clouds.children){const origin=child.userData.origin as T.Vector3;child.position.x=origin.x+Math.sin(this.time*.035+child.userData.phase)*2;child.position.y=origin.y+Math.sin(this.time*.05+child.userData.phase)*0.25;}if(this.water)(this.water.material as T.ShaderMaterial).uniforms.time.value=this.time;
    }
    if(this.flight.active&&this.current?.environment==='heaven'){
      if(this.ocean?.userData.ready)this.ocean.material.uniforms.opacity.value=this.flight.blend;
    }else this.stage?.userData.prepareView?.(this.camera);
    this.stage?.userData.tick?.(this.time);
    this.emanations?.tick(this.camera,this.time,this.reduced,this.actors.get('ksitigarbha'));
    for(const actor of this.actors.values())updateFigure(actor,this.camera,this.time,this.state?.speakerId===actor.userData.id);
    if(this.dragons)updateDragons(this.dragons,this.time);
    for(const p of this.portals){p.group.visible=!this.flight.active&&(!this.firstPerson.enabled||p.id!=='return');p.group.rotation.y=Math.atan2(this.camera.position.x-p.group.position.x,this.camera.position.z-p.group.position.z);p.update(this.time,p.group.visible&&!this.interacting&&!this.reduced&&this.quality!=='low'&&!!this.project(p.group.position));}
    this.motion=T.MathUtils.lerp(this.motion,Math.min(1,this.camera.position.distanceTo(this.previousCamera)*3),.15);this.previousCamera.copy(this.camera.position);
    for(const actor of this.actors.values()){const aura=actor.userData.aura as Radiance|undefined;aura?.update(this.camera,this.reduced?0:this.motion,.9+(this.state?.radiance??0.25)*.55);}
    this.renderer.info.reset();this.composer.render();this.onFrame?.();
  };
  project(point:T.Vector3){const v=point.clone().project(this.camera);if(v.z>1||v.z< -1||Math.abs(v.x)>1.1||Math.abs(v.y)>1.1)return null;return {x:(v.x*.5+.5)*this.width,y:(-.5*v.y+.5)*this.height};}
  reviewView(azimuth:number,polar:number,distance:number,target?:[number,number,number]){this.explore();const wudu=this.actors.get('wudu');if(target)this.controls.target.fromArray(target);else if(this.current?.environment!=='heaven'&&wudu){this.controls.target.copy(wudu.position).add(new T.Vector3(0,wudu.userData.height*wudu.scale.y*.5,0));azimuth+=wudu.rotation.y;}else this.controls.target.set(0,13,-17);this.camera.position.setFromSpherical(new T.Spherical(Math.min(distance,this.controls.maxDistance),polar,azimuth)).add(this.controls.target);this.controls.update();if(this.firstPerson.enabled)this.firstPerson.lookAt(this.controls.target);}
  prefetchScene(id?:string){const spec=this.specs.find(s=>s.id===id);if(spec?.artwork)void hellArtwork(spec.artwork).ready.catch(()=>{});}
  assemblyStats(){const assembly=this.cachedHeaven?.getObjectByName('assembly');if(!assembly)return null;return {count:assembly.userData.count,distinctPortraits:assembly.userData.distinctPortraits,batches:assembly.children.length,middle:assembly.userData.middleEntries.map((p:any)=>({...p,screen:this.project(new T.Vector3(p.x,p.y+p.height*.72,p.z))}))};}
  figureStats(){return [...this.actors].map(([id,actor])=>{const body=actor.userData.body as T.Group,mesh=body.getObjectByName('painted-layer') as T.Mesh|undefined;let depth=0;if(mesh){const p=mesh.geometry.getAttribute('position');for(let i=0;i<p.count;i++)depth=Math.max(depth,Math.abs(p.getZ(i)));}return {id,height:actor.userData.height*actor.scale.y,prerendered:!!actor.userData.prerendered,portraitId:actor.userData.portraitId,grounded:!!actor.userData.grounded,groundY:actor.position.y,bodyY:body.position.y,pitch:body.rotation.x,haloStyle:actor.userData.halo?.userData.style??null,haloRadius:(actor.userData.aura?.radius??0)*actor.scale.y,rays:!!actor.userData.aura?.rays,halo:!!actor.userData.halo,layers:mesh?1:0,depth,model:!!actor.userData.model,visible:actor.visible,devotional:!!actor.userData.devotional,facing:body.rotation.y+actor.rotation.y};});}
  audioFrame():AudioFrame{
    this.camera.updateWorldMatrix(true,false);
    const position=this.camera.getWorldPosition(new T.Vector3()).toArray() as Vec3,forward=this.camera.getWorldDirection(new T.Vector3()).toArray() as Vec3;
    const up=new T.Vector3(0,1,0).applyQuaternion(this.camera.getWorldQuaternion(new T.Quaternion())).toArray() as Vec3;
    const speakers:Record<string,Vec3>={};
    for(const [id,actor] of this.actors){if(!actor.visible)continue;const body=actor.userData.body as T.Group|undefined;if(!body)continue;body.updateWorldMatrix(true,false);speakers[id]=body.localToWorld(new T.Vector3((actor.userData.headX??0)*actor.userData.height,actor.userData.height*(actor.userData.headY??.84),0)).toArray() as Vec3;}
    return {sceneId:this.current?.id??'default',position,forward,up,speakers};
  }
  speakerPoint(id:string){const a=this.actors.get(id);if(!a||!a.visible)return null;const body=a.userData.body as T.Group;body.updateWorldMatrix(true,false);return this.project(body.localToWorld(new T.Vector3((a.userData.headX??0)*a.userData.height,a.userData.height*(a.userData.headY??.84),0)));}
  haloBounds(id:string){
    const actor=this.actors.get(id),halo=actor?.userData.halo as T.Group|undefined;
    if(!actor?.visible||!halo)return null;halo.updateWorldMatrix(true,false);
    const radius=(actor.userData.aura as Radiance).radius*2.35;
    const points=Array.from({length:32},(_,i)=>halo.localToWorld(new T.Vector3(Math.cos(i*Math.PI/16)*radius,Math.sin(i*Math.PI/16)*radius,0)).project(this.camera));
    if(points.some(p=>p.z< -1||p.z>1))return null;
    const center=halo.getWorldPosition(new T.Vector3()).project(this.camera),xs=points.map(p=>(p.x*.5+.5)*this.width),ys=points.map(p=>(-.5*p.y+.5)*this.height);
    return {x:(center.x*.5+.5)*this.width,y:(-.5*center.y+.5)*this.height,rx:(Math.max(...xs)-Math.min(...xs))/2,ry:(Math.max(...ys)-Math.min(...ys))/2};
  }
  speakerFace(id:string){
    const actor=this.actors.get(id);if(!actor?.visible)return null;
    const body=actor.userData.body as T.Group,h=actor.userData.height as number;body.updateWorldMatrix(true,false);
    // Project a conservative head region so zooming and orbiting preserve clearance.
    const points=[[-.17,.72],[.17,.72],[-.17,1],[.17,1]].map(([x,y])=>body.localToWorld(new T.Vector3(x*h,y*h,0)).project(this.camera));
    if(points.some(p=>p.z< -1||p.z>1))return null;
    const xs=points.map(p=>(p.x*.5+.5)*this.width),ys=points.map(p=>(-.5*p.y+.5)*this.height);
    const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left,height=Math.max(...ys)-top;
    if(left+width<0||left>this.width||top+height<0||top>this.height)return null;
    return {left,top,width,height};
  }
  portalPoints(){return this.portals.map(p=>({...p,point:this.project(p.group.position.clone().add(new T.Vector3(0,-4.1*p.group.scale.y,0)))}));}
  dispose(){this.emanations?.dispose();this.firstPerson.dispose();this.portals.forEach(p=>p.dispose());this.disposed=true;cancelAnimationFrame(this.frame);this.observer.disconnect();this.controls.dispose();this.cloudTexture.dispose();if(this.cachedHeaven&&!this.cachedHeaven.parent)disposeObject(this.cachedHeaven);for(const root of this.cachedStories.values())if(!root.parent)disposeObject(root);this.cachedStories.clear();disposeObject(this.scene);this.composer.dispose();this.environmentTarget.dispose();this.heavenEnvironment?.dispose();this.renderer.dispose();this.assets?.textures.forEach(t=>t.dispose());disposeHellArtwork();disposeTextures();}
}
