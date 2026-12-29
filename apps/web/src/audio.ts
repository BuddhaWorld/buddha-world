import catalogue from '../public/soundscapes/manifest.json' with {type:'json'};
import {headphoneSpace,type SpatialRoute} from './headphone-space.ts';

export const sacredSounds=catalogue.tracks;
type Clip={id:string;src:string;durationSeconds:number};
type Layer={source:AudioBufferSourceNode;gain:GainNode;spatial:SpatialRoute;id:string;stopping:boolean};
const STORE='buddha-world:ambience:v1';

/** Quiet original soundscapes, with independent foreground ducking for each player. */
export class Ambience {
  enabled=false;
  private context?:AudioContext;
  private master?:GainNode;
  private layers=new Set<Layer>();
  private timers=new Set<ReturnType<typeof setTimeout>>();
  private buffers=new Map<string,AudioBuffer>();
  private pending=new Map<string,Promise<AudioBuffer>>();
  private foreground=new Set<string>();
  private generation=0;
  private nextIndex=0;
  private passage='';
  private level=.55;
  private hidden=false;
  private disposed=false;
  private previewId?:string;
  private restoreEnabled=false;
  private failure='';

  constructor(){try{const saved=JSON.parse(localStorage.getItem(STORE)??'null');if(typeof saved?.volume==='number'&&Number.isFinite(saved.volume))this.level=Math.max(0,Math.min(1,saved.volume));}catch{}}
  toggle(){return this.setEnabled(!this.enabled);}
  async setEnabled(enabled:boolean){
    this.previewId=undefined;this.enabled=enabled&&!this.disposed;this.failure='';
    const token=this.reset();this.updateGain();
    if(!this.enabled||this.hidden)return false;
    await this.unlock();
    if(token!==this.generation||!this.enabled||this.hidden)return this.enabled;
    await this.start(token);return this.enabled;
  }
  private async unlock(){
    if(!this.context){this.context=new AudioContext();this.master=this.context.createGain();this.master.gain.value=0;this.master.connect(this.context.destination);}
    await this.context.resume();this.updateGain();
  }
  setVolume(value:number){
    if(!Number.isFinite(value))return;this.level=Math.max(0,Math.min(1,value));this.updateGain();
    try{localStorage.setItem(STORE,JSON.stringify({volume:this.level}));}catch{}
  }
  setVoicePlaying(playing:boolean){this.setForegroundPlaying('scripture',playing);}
  setForegroundPlaying(source:string,playing:boolean){
    if(playing)this.foreground.add(source);else this.foreground.delete(source);this.updateGain();
  }
  private targetGain(){return this.enabled&&!this.hidden?this.level*.7*(this.foreground.size?.32:1):0;}
  private updateGain(){
    if(!this.context||!this.master||this.disposed)return;
    const now=this.context.currentTime,param=this.master.gain;
    param.cancelScheduledValues(now);param.setTargetAtTime(this.targetGain(),now,this.foreground.size?.12:1.3);
  }
  /** A new mention of the sound list cues the corresponding family once. */
  setPassage(text:string){
    if(text===this.passage)return;this.passage=text;
    const found=sacredSounds.findIndex(s=>text.includes(s.name));
    if(found<0)return;
    this.nextIndex=/[师獅狮]子吼音/.test(text)?12:found;
    if(this.enabled&&!this.previewId&&!this.hidden){const token=this.reset();void this.start(token).catch(()=>{});}
  }
  async preview(id:string){
    if(!sacredSounds.some(s=>s.id===id)||this.disposed)return;
    if(!this.previewId)this.restoreEnabled=this.enabled;
    this.previewId=id;this.enabled=true;this.failure='';const token=this.reset();
    await this.unlock();if(token!==this.generation||this.hidden)return;
    await this.start(token);
  }
  stopPreview(){
    if(!this.previewId)return;
    const restore=this.restoreEnabled;this.previewId=undefined;void this.setEnabled(restore).catch(()=>{});
  }
  private async start(token:number){
    try{
      if(this.previewId){const clip=sacredSounds.find(s=>s.id===this.previewId)!;await this.play(clip,'preview',token);}
      else await Promise.all([this.play(catalogue.bed,'bed',token),this.play(sacredSounds[this.nextIndex++%sacredSounds.length],'motif',token)]);
    }catch{
      if(token===this.generation){this.failure='背景音暂未加载，可重新开启。';this.reset();throw new Error(this.failure);}
    }
  }
  private async buffer(clip:Clip){
    const cached=this.buffers.get(clip.id);if(cached){this.buffers.delete(clip.id);this.buffers.set(clip.id,cached);return cached;}
    const pending=this.pending.get(clip.id);if(pending)return pending;
    const task=(async()=>{
      const response=await fetch(clip.src);if(!response.ok)throw new Error('音声未载入');
      const data=await response.arrayBuffer();if(this.disposed||!this.context)throw new Error('声音已关闭');
      const decoded=await this.context.decodeAudioData(data);
      if(!this.disposed){this.buffers.set(clip.id,decoded);while(this.buffers.size>4)this.buffers.delete(this.buffers.keys().next().value!);}
      return decoded;
    })();this.pending.set(clip.id,task);
    try{return await task;}finally{this.pending.delete(clip.id);}
  }
  private async play(clip:Clip,kind:'bed'|'motif'|'preview',token:number){
    const buffer=await this.buffer(clip);
    if(token!==this.generation||!this.enabled||this.hidden||this.disposed)return;
    const context=this.context!,source=context.createBufferSource(),gain=context.createGain();
    const spatial=headphoneSpace.createRoute(context,gain,this.master!,{kind:'ambient',id:clip.id});
    const layer:Layer={source,gain,spatial,id:clip.id,stopping:false};source.buffer=buffer;source.connect(gain);
    const now=context.currentTime,start=now+.03,duration=buffer.duration,level=kind==='bed'?.4:.8;
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level,start+2);
    gain.gain.setValueAtTime(level,start+Math.max(2,duration-4));gain.gain.linearRampToValueAtTime(0,start+duration);
    source.onended=()=>{this.layers.delete(layer);spatial.dispose();source.disconnect();gain.disconnect();if(kind==='preview'&&token===this.generation)this.stopPreview();};
    this.layers.add(layer);source.start(start);
    if(kind!=='preview'){
      const timer=setTimeout(()=>{
        this.timers.delete(timer);if(token!==this.generation||this.hidden)return;
        const next=kind==='bed'?catalogue.bed:sacredSounds[this.nextIndex++%sacredSounds.length];
        void this.play(next,kind,token).catch(()=>{if(token===this.generation){this.failure='背景音暂未加载，可重新开启。';this.reset();}});
      },Math.max(1,duration-4)*1000);this.timers.add(timer);
    }
  }
  private reset(){
    this.generation++;for(const timer of this.timers)clearTimeout(timer);this.timers.clear();
    for(const layer of this.layers){
      if(layer.stopping)continue;layer.stopping=true;
      const now=this.context!.currentTime;layer.gain.gain.cancelAndHoldAtTime(now);layer.gain.gain.linearRampToValueAtTime(0,now+.35);
      try{layer.source.stop(now+.36);}catch{}
    }
    return this.generation;
  }
  visibility(hidden:boolean){
    this.hidden=hidden;this.reset();this.updateGain();if(!this.context||this.disposed)return;
    if(hidden)void this.context.suspend();
    else if(this.enabled){const token=this.generation;void this.context.resume().then(()=>{if(token===this.generation)return this.start(token);}).catch(()=>{});}
  }
  getState(){return {enabled:this.enabled,volume:this.level,ducked:this.foreground.size>0,foreground:[...this.foreground],targetGain:this.targetGain(),context:this.context?.state??'uninitialized',active:[...this.layers].filter(l=>!l.stopping).map(l=>l.id),preview:this.previewId??null,cached:this.buffers.size,scheduled:this.timers.size,error:this.failure};}
  dispose(){
    this.enabled=false;this.disposed=true;this.reset();for(const layer of this.layers){try{layer.source.stop();}catch{}layer.spatial.dispose();layer.source.disconnect();layer.gain.disconnect();}
    this.layers.clear();this.buffers.clear();this.pending.clear();void this.context?.close();
  }
}
