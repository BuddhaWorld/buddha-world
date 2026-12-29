import {audioAnchor,DEFAULT_AUDIO_FRAME,emittersFor,meters,type AudioAnchor,type AudioFrame,type Placement,type Vec3} from '../../../packages/dialogue-runtime/spatial-audio.ts';

const STORE='buddha-world:spatial:v1';
type Branch={panner:PannerNode;gain:GainNode;position:Vec3};
function smooth(param:AudioParam,value:number,time:number,immediate=false){
 if(!Number.isFinite(value))return;
 param.cancelScheduledValues(time);
 if(immediate)param.setValueAtTime(value,time);else param.setTargetAtTime(value,time,.045);
}
function setVector(target:PannerNode|AudioListener,prefix:'position'|'forward'|'up',values:Vec3,time:number,immediate:boolean){
 for(const [i,axis] of ['X','Y','Z'].entries())smooth((target as unknown as Record<string,AudioParam>)[prefix+axis],values[i],time,immediate);
}

/** One owned graph per player/layer; disposal never disconnects another player's graph. */
export class SpatialRoute{
 active=true;
 private owner:HeadphoneSpace;
 readonly context:BaseAudioContext;
 private input:AudioNode;
 private destination:AudioNode;
 private place:Placement;
 private nodes:AudioNode[]=[];
 private inputs:AudioNode[]=[];
 private branches:Branch[]=[];
 private dry?:GainNode;
 private spatial?:GainNode;
 private direct=false;
 private disposed=false;
 constructor(owner:HeadphoneSpace,context:BaseAudioContext,input:AudioNode,destination:AudioNode,place:Placement){
  this.owner=owner;this.context=context;this.input=input;this.destination=destination;this.place=place;
  try{
   if(typeof context.createPanner!=='function'||!context.listener?.positionX)throw new Error('空间音效不可用');
   this.dry=context.createGain();this.spatial=context.createGain();this.nodes.push(this.dry,this.spatial);
   this.dry.connect(destination);this.spatial.connect(destination);input.connect(this.dry);this.inputs.push(this.dry);
   const emitters=owner.emitters(place),spread=emitters.length>1;
   const splitter=spread?context.createChannelSplitter(2):undefined;
   if(splitter){this.nodes.push(splitter);input.connect(splitter);this.inputs.push(splitter);}
   for(const emitter of emitters){
    const panner=context.createPanner(),gain=context.createGain();this.nodes.push(panner,gain);
    panner.panningModel='HRTF';panner.distanceModel='inverse';panner.rolloffFactor=0;panner.coneInnerAngle=360;
    if(splitter){
     const delay=context.createDelay(.25);delay.delayTime.value=emitter.delay??0;this.nodes.push(delay);
     splitter.connect(delay,emitter.channel??0);delay.connect(panner);
    }else{input.connect(panner);this.inputs.push(panner);}
    panner.connect(gain);gain.connect(this.spatial);this.branches.push({panner,gain,position:emitter.position});
   }
   this.update(true);this.mode(owner.enabled,true);
  }catch{
   this.disconnectGraph();this.branches=[];this.dry=undefined;this.spatial=undefined;
   input.connect(destination);this.direct=true;
  }
 }
 get supported(){return !this.direct;}
 setPlacement(place:Placement){
  // A player switches only among point sources; diffuse layers get a fresh route.
  this.place=place;this.owner.update(true);this.update(true);
 }
 setActive(active:boolean){if(this.disposed)return;this.active=active;if(active)this.owner.update(true);}
 mode(enabled:boolean,immediate=false){
  if(this.disposed||!this.dry||!this.spatial)return;
  const now=this.context.currentTime;smooth(this.dry.gain,enabled?0:1,now,immediate);smooth(this.spatial.gain,enabled?1:0,now,immediate);
 }
 update(immediate=false){
  if(this.disposed||!this.active||this.direct)return;
  const now=this.context.currentTime,emitters=this.owner.emitters(this.place);
  this.branches.forEach((branch,i)=>{const emitter=emitters[i];if(!emitter)return;branch.position=emitter.position;setVector(branch.panner,'position',emitter.position,now,immediate);smooth(branch.gain.gain,emitter.gain,now,immediate);});
 }
 private disconnectGraph(){
  for(const node of this.inputs){try{this.input.disconnect(node);}catch{}}this.inputs=[];
  for(const node of this.nodes){try{node.disconnect();}catch{}}this.nodes=[];
 }
 getState(){return {kind:this.place.kind,id:this.place.id,active:this.active,supported:this.supported,panning:this.supported?'HRTF':'stereo',positions:this.branches.map(b=>b.position),dryGain:this.dry?.gain.value??1,spatialGain:this.spatial?.gain.value??0};}
 dispose(){
  if(this.disposed)return;this.disposed=true;this.active=false;this.disconnectGraph();
  if(this.direct){try{this.input.disconnect(this.destination);}catch{}}
  this.owner.remove(this);
 }
}

/** Lazy routing only: never constructs or resumes an AudioContext without a player. */
export class HeadphoneSpace{
 enabled=true;
 private routes=new Set<SpatialRoute>();
 private provider?:()=>AudioFrame;
 private frame:AudioFrame=DEFAULT_AUDIO_FRAME;
 private anchor:AudioAnchor=audioAnchor(DEFAULT_AUDIO_FRAME);
 private lastUpdate=0;
 constructor(){try{const value=localStorage.getItem(STORE);if(value==='false')this.enabled=false;}catch{}}
 bind(provider:()=>AudioFrame){this.provider=provider;this.resetAnchor();}
 resetAnchor(){this.frame=this.provider?.()??this.frame;this.anchor=audioAnchor(this.frame);this.update(true);}
 emitters(place:Placement){return emittersFor(place,this.frame,this.anchor);}
 createRoute(context:BaseAudioContext,input:AudioNode,destination:AudioNode,place:Placement){
  this.update(true);const route=new SpatialRoute(this,context,input,destination,place);this.routes.add(route);this.update(true);return route;
 }
 remove(route:SpatialRoute){this.routes.delete(route);}
 setEnabled(enabled:boolean){
  this.enabled=enabled;try{localStorage.setItem(STORE,String(enabled));}catch{}
  this.update(true);for(const route of this.routes)route.mode(enabled);
 }
 update(immediate=false){
  const now=performance.now();if(!immediate&&(!this.enabled||now-this.lastUpdate<33||![...this.routes].some(r=>r.active)))return;
  this.lastUpdate=now;this.frame=this.provider?.()??this.frame;
  if(this.frame.sceneId!==this.anchor.sceneId)this.anchor=audioAnchor(this.frame);
  const contexts=new Set([...this.routes].filter(r=>r.active&&r.supported).map(r=>r.context));
  for(const context of contexts){
   if(context.state==='closed')continue;
   setVector(context.listener,'position',meters(this.frame.position),context.currentTime,immediate);
   setVector(context.listener,'forward',this.frame.forward,context.currentTime,immediate);
   setVector(context.listener,'up',this.frame.up,context.currentTime,immediate);
  }
  for(const route of this.routes)route.update(immediate);
 }
 getState(){return {enabled:this.enabled,sceneId:this.frame.sceneId,listener:{position:meters(this.frame.position),forward:this.frame.forward,up:this.frame.up},routes:[...this.routes].map(r=>r.getState())};}
}
export const headphoneSpace=new HeadphoneSpace();
