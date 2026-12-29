import settings from '../../../content/ceremony/arrival-sound.json' with {type:'json'};
import {headphoneSpace,type SpatialRoute} from './headphone-space.ts';

export const arrivalSettings=settings;
type Stage='silent'|'gathering'|'seating';

/** One arrival loop. Seating progress, rather than a wall timer, drives the fade. */
export class ArrivalCrowd{
 private context?:AudioContext;
 private source?:AudioBufferSourceNode;
 private gain?:GainNode;
 private spatial?:SpatialRoute;
 private bytes?:Promise<ArrayBuffer>;
 private buffer?:AudioBuffer;
 private decoding?:Promise<AudioBuffer>;
 private generation=0;
 private frame=0;
 private stage:Stage='silent';
 private progress=0;
 private progressFromSeat?:()=>number;
 private paused=false;
 private offset=0;
 private startedAt=0;
 private target=0;
 private error='';
 private disposed=false;
 private level:()=>number;
 private settled:()=>void;
 constructor(level:()=>number,settled:()=>void=()=>{}){this.level=level;this.settled=settled;}
 prefetch(){
  if(!this.bytes)this.bytes=fetch(settings.clip.src).then(r=>{if(!r.ok)throw new Error('入场人群声暂未载入');return r.arrayBuffer();}).catch(error=>{this.bytes=undefined;throw error;});
  return this.bytes;
 }
 private async load(context:AudioContext){
  if(this.buffer)return this.buffer;
  if(!this.decoding)this.decoding=this.prefetch().then(bytes=>context.decodeAudioData(bytes.slice(0))).then(buffer=>{if(!this.disposed)this.buffer=buffer;return buffer;}).finally(()=>{this.decoding=undefined;});
  return this.decoding;
 }
 async start(context:AudioContext){
  if(this.disposed)return;
  this.stop();this.context=context;this.stage='gathering';this.progress=0;this.error='';await this.resume();
 }
 async resume(){
  if(this.disposed||this.stage==='silent'||!this.context)return;
  if(this.source&&!this.paused)return;
  this.paused=false;const token=++this.generation;this.update();
  if(token!==this.generation)return;
  try{
   const buffer=await this.load(this.context);
   if(token!==this.generation||this.paused||this.disposed)return;
   const context=this.context,source=context.createBufferSource(),gain=context.createGain();
   source.buffer=buffer;source.loop=true;source.connect(gain);this.spatial=headphoneSpace.createRoute(context,gain,context.destination,{kind:'crowd',id:'arrival'});
   gain.gain.value=0;this.source=source;this.gain=gain;this.startedAt=context.currentTime;
   source.start(0,this.offset%buffer.duration);this.update();
  }catch{if(token===this.generation){this.error='入场人群声暂未载入';cancelAnimationFrame(this.frame);this.frame=0;this.detach();}}
 }
 beginSeating(progress:()=>number){
  if(this.stage==='silent')return;this.progressFromSeat=progress;this.stage='seating';this.update();
 }
 private update=()=>{
  cancelAnimationFrame(this.frame);this.frame=0;
  if(this.paused||this.stage==='silent'||this.disposed)return;
  if(this.stage==='seating'){
   const progress=this.progressFromSeat?.()??1;
   this.progress=Math.max(this.progress,Math.max(0,Math.min(1,Number.isFinite(progress)?progress:1)));
   if(this.progress>=1){this.stop();this.settled();return;}
  }
  const volume=this.level();this.target=(Number.isFinite(volume)?Math.max(0,Math.min(1,volume)):0)*Math.pow(1-this.progress,2);
  if(this.gain&&this.context){const now=this.context.currentTime;this.gain.gain.cancelScheduledValues(now);this.gain.gain.setTargetAtTime(this.target,now,this.stage==='seating'?.06:.28);}
  this.frame=requestAnimationFrame(this.update);
 };
 private detach(){
  if(this.source&&this.context&&this.buffer)this.offset=(this.offset+this.context.currentTime-this.startedAt)%this.buffer.duration;
  if(this.source){try{this.source.stop();}catch{}this.source.disconnect();}
  this.spatial?.dispose();this.spatial=undefined;this.gain?.disconnect();this.source=undefined;this.gain=undefined;
 }
 pause(){
  if(this.stage==='silent')return;this.paused=true;this.generation++;cancelAnimationFrame(this.frame);this.frame=0;this.target=0;this.detach();
 }
 stop(){
  this.generation++;cancelAnimationFrame(this.frame);this.frame=0;this.detach();this.stage='silent';this.paused=false;this.target=0;this.offset=0;this.progressFromSeat=undefined;
 }
 getState(){return {stage:this.stage,playing:!!this.source&&!this.paused,paused:this.paused,progress:this.progress,targetGain:this.target,error:this.error};}
 dispose(){this.stop();this.disposed=true;this.buffer=undefined;this.bytes=undefined;}
}
