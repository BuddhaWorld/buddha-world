import {headphoneSpace,type SpatialRoute} from './headphone-space.ts';

export type VoiceEntry={chapterId:string;segmentId:string;speakerId:string;text:string;src:string;durationMs:number;clean?:{src:string;durationMs:number}};
export type VoiceManifest={version:number;complete?:boolean;entries:Record<string,VoiceEntry>};
type Selection={chapterId:string;segmentId:string;speakerId:string;text:string};
export type VoiceState={enabled:boolean;available:boolean;status:'off'|'loading'|'playing'|'paused'|'ended'|'unavailable'|'error';key:string|null;message:string;elapsedSeconds:number};

async function fetchManifest():Promise<VoiceManifest>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
 const response=await fetch('/voices/manifest.json',{cache:'no-store',signal:controller.signal});
 if(!response.ok)throw new Error('配音目录暂未加载，请点击重听本句重试。');
 const manifest=await response.json();
 if(manifest.version!==1||!manifest.entries||Array.isArray(manifest.entries))throw new Error('配音目录暂不可用。');
 return manifest;
 }finally{clearTimeout(timer);}
}

/** Only plays a generated clip when its chapter, role and exact displayed text match. */
export class ScriptureVoice{
 enabled=false;
 clarityEnabled=true;
 private selection?:Selection;
 private manifest?:VoiceManifest;
 private pending?:Promise<void>;
 private manifestFailed=false;
 private refreshTimer?:number;
 private loadedAt=0;
 private generation=0;
 private retryAttempts=0;
 private retryTimer?:ReturnType<typeof setTimeout>;
 private recovering=false;
 private retryDelays:readonly number[];
 private hidden=false;
 private resumeWhenVisible=false;
 private disposed=false;
 private status:VoiceState['status']='off';
 private message='';
 private changed:(state:VoiceState)=>void;
 private media:HTMLAudioElement;
 private loadManifest:()=>Promise<VoiceManifest>;
 private context?:AudioContext;
 private source?:MediaElementAudioSourceNode;
 private spatial?:SpatialRoute;
 constructor(
  changed:(state:VoiceState)=>void=()=>{},
  media:HTMLAudioElement=new Audio(),
  loadManifest:()=>Promise<VoiceManifest>=fetchManifest,
  retryDelays:readonly number[]=[300,1000],
 ){
  this.changed=changed;this.media=media;this.loadManifest=loadManifest;this.retryDelays=retryDelays;
  try{this.clarityEnabled=localStorage.getItem('buddha-world:voice-clarity:v1')!=='off';}catch{}
  media.preload='none';media.volume=0.9;
  media.onended=()=>{if(!this.disposed&&media.ended){this.resumeWhenVisible=false;this.status=this.enabled?'ended':'off';this.notify();}};
  void this.load();
 }
 private key(){return this.selection?`${this.selection.chapterId}/${this.selection.segmentId}`:null;}
 private entry(){
  const key=this.key(),selection=this.selection,entry=key?this.manifest?.entries[key]:undefined;
  if(!selection||!entry)return undefined;
  if(entry.chapterId!==selection.chapterId||entry.segmentId!==selection.segmentId||entry.speakerId!==selection.speakerId||entry.text!==selection.text)return undefined;
  if(!/^\/voices\/[a-z0-9_-]+\/[A-Za-z0-9_-]+\.mp3$/.test(entry.src))return undefined;
  if(entry.src.split('/')[2]!==selection.speakerId)return undefined;
  return entry;
 }
 private selectedSource(entry=this.entry()){
  if(!entry)return undefined;
  const clean=entry.clean;
  return this.clarityEnabled&&clean&&clean.durationMs>150&&/^\/voices\/[a-z0-9_-]+\/[A-Za-z0-9_-]+\.mp3$/.test(clean.src)&&clean.src.split('/')[2]===entry.speakerId?clean.src:entry.src;
 }
 /** Do not interrupt a word. The next selection or explicit replay applies the preference. */
 setClarityEnabled(enabled:boolean){
  if(this.disposed)return;
  this.clarityEnabled=enabled;
  try{localStorage.setItem('buddha-world:voice-clarity:v1',enabled?'on':'off');}catch{}
  this.notify();
 }
 getState():VoiceState{return {enabled:this.enabled,available:!!this.entry(),status:this.status,key:this.key(),message:this.message,elapsedSeconds:this.media.currentTime};}
 private notify(){this.spatial?.setActive(this.status==='playing'||this.status==='loading');if(!this.disposed)this.changed(this.getState());}
 /** Also called by the entry button, before its async loading, to unlock on mobile. */
 unlock():Promise<void>{
  if(this.disposed||typeof AudioContext==='undefined'||typeof HTMLMediaElement==='undefined'||!(this.media instanceof HTMLMediaElement))return Promise.resolve();
  if(!this.context){
   this.context=new AudioContext();this.source=this.context.createMediaElementSource(this.media);
   this.spatial=headphoneSpace.createRoute(this.context,this.source,this.context.destination,{kind:'speaker',id:this.selection?.speakerId??'narrator'});
   this.spatial.setActive(false);
  }
  return this.context.resume();
 }
 private async load(){
  if(this.disposed)return;
  if(this.pending)return this.pending;
  this.manifestFailed=false;
  this.pending=(async()=>{
   try{
    const manifest=await this.loadManifest();if(this.disposed)return;
    const previous=this.selectedSource();
    this.manifest=manifest;this.loadedAt=Date.now();
    if(previous!==this.selectedSource()){
     const paused=this.status==='paused',resumeWhenVisible=this.resumeWhenVisible;
     this.stop();this.apply(paused);
     if(paused&&this.hidden)this.resumeWhenVisible=resumeWhenVisible;
    }
    else if(!this.entry())this.apply();
    else this.notify();
   }
   catch{this.manifestFailed=true;if(this.enabled&&!this.manifest)this.fail('配音目录暂未加载，请点击声音按钮重试。');}
   finally{
    this.pending=undefined;
    if(!this.disposed&&typeof window!=='undefined'){
     window.clearTimeout(this.refreshTimer);
     if(!this.manifest?.complete)this.refreshTimer=window.setTimeout(()=>{void this.load();},30000);
    }
   }
  })();
  return this.pending;
 }
 refresh(){return this.load();}
 select(selection:Selection){
  if(this.disposed)return;
  if(this.selection?.chapterId===selection.chapterId&&this.selection.segmentId===selection.segmentId&&this.selection.speakerId===selection.speakerId&&this.selection.text===selection.text)return;
  this.stop();this.selection={...selection};this.apply();
  if(Date.now()-this.loadedAt>15000)void this.load();
 }
 private cancelRetry(reset=true){clearTimeout(this.retryTimer);this.retryTimer=undefined;this.recovering=false;if(reset)this.retryAttempts=0;}
 private stop(resetRetries=true){
  this.cancelRetry(resetRetries);this.media.onerror=null;
  this.generation++;this.resumeWhenVisible=false;this.media.pause();this.spatial?.setActive(false);
  this.media.removeAttribute('src');this.media.load();this.message='';
 }
 private apply(paused=false){
  const entry=this.entry();
  if(entry)this.media.src=this.selectedSource(entry)!;
  if(!this.enabled){this.status='off';this.notify();return;}
  if(paused){this.status='paused';this.notify();return;}
  if(entry){this.start();return;}
  this.status=this.manifest?'unavailable':'loading';this.notify();
 }
 setEnabled(enabled:boolean){
  if(this.disposed||this.enabled===enabled)return;
  this.enabled=enabled;this.message='';
  if(!enabled){this.stop();this.status='off';this.notify();return;}
  void this.unlock().catch(()=>{});this.apply();if(this.manifestFailed)void this.load();
 }
 replay(){
  if(this.disposed)return;
  const failed=this.status==='error'||!!this.media.error;
  this.stop();this.enabled=true;this.apply();if(failed||this.manifestFailed||!this.entry())void this.load();
 }
 pause(){
  if(this.disposed)return;
  this.cancelRetry();this.media.onerror=null;
  this.generation++;this.resumeWhenVisible=false;this.media.pause();
  if(this.enabled&&this.entry()){this.status='paused';this.notify();}
 }
 resume(){
  if(this.disposed)return;
  if(!this.enabled){this.setEnabled(true);return;}
  if(this.entry())this.start();
 }
 private start(){
  if(this.disposed||!this.enabled||!this.entry())return;
  if(this.hidden){this.resumeWhenVisible=true;this.status='paused';this.notify();return;}
  const generation=++this.generation;
  this.media.onerror=()=>{
   if(generation!==this.generation||!this.media.error)return;
   // A delayed event for a removed source must not fail the newly selected sentence.
   if(this.media.currentSrc&&this.media.currentSrc!==this.media.src)return;
   this.playbackFailed(generation);
  };
  this.status='loading';this.message='';this.notify();
  // Called synchronously from the user's click when the manifest is ready (mobile autoplay).
  try{
   const ready=this.unlock();this.spatial?.setPlacement({kind:'speaker',id:this.selection!.speakerId});this.spatial?.setActive(true);
   void Promise.all([ready,this.media.play()]).then(()=>{
    if(generation!==this.generation||this.disposed)return;
    this.status='playing';this.notify();
   }).catch(error=>{
    if(generation!==this.generation||this.disposed)return;
    this.playbackFailed(generation,error);
   });
  }catch(error){this.playbackFailed(generation,error);}
 }
 private playbackFailed(generation:number,error?:unknown){
  if(generation!==this.generation||this.disposed||!this.enabled||!this.entry())return;
  if((error as {name?:string})?.name==='NotAllowedError'){this.media.onerror=null;this.fail('请点击重听本句播放配音。');return;}
  if(this.retryTimer!==undefined||this.recovering)return;
  if(this.retryAttempts>=this.retryDelays.length){this.media.onerror=null;this.fail('本句配音暂未加载，请点击重听本句重试。');return;}
  const delay=this.retryDelays[this.retryAttempts++],token=++this.generation;
  this.media.onerror=null;this.media.pause();this.status='loading';this.message='正在重新载入本句配音…';this.notify();
  this.retryTimer=setTimeout(()=>{
   this.retryTimer=undefined;
   if(token!==this.generation||this.disposed||!this.enabled)return;
   this.recovering=true;
   void this.load().then(()=>{
    if(token!==this.generation||this.disposed||!this.enabled)return;
    this.recovering=false;this.stop(false);this.apply();
   });
  },delay);
 }
 private fail(message:string){this.status='error';this.message=message;this.notify();}
 visibility(hidden:boolean){
  if(this.disposed||this.hidden===hidden)return;
  this.hidden=hidden;
  if(hidden){
   this.cancelRetry();this.media.onerror=null;
   this.resumeWhenVisible=this.enabled&&(this.status==='playing'||this.status==='loading')&&!!this.entry();
   this.generation++;this.media.pause();
   if(this.resumeWhenVisible){this.status='paused';this.notify();}
  }else{
   if(this.resumeWhenVisible&&this.enabled){this.resumeWhenVisible=false;this.start();}
   if(Date.now()-this.loadedAt>15000)void this.load();
  }
 }
 dispose(){this.stop();this.disposed=true;this.enabled=false;this.spatial?.dispose();this.source?.disconnect();void this.context?.close();this.media.onended=null;this.media.onerror=null;if(typeof window!=='undefined')window.clearTimeout(this.refreshTimer);}
}
