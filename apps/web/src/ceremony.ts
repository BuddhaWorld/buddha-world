import liturgy from '../../../content/ceremony/liturgy.json';
import {ritualSteps,isSilentText} from '../../../packages/dialogue-runtime/ceremony.ts';
import type {World} from '../../../packages/scene-runtime/world.ts';
import type {ScriptureVoice,VoiceState} from './scripture-voice.ts';
import {ChoirRecorder} from './choir-recorder.ts';
import {ListenerPresence} from './presence.ts';
import {ArrivalCrowd,arrivalSettings} from './arrival-crowd.ts';
import {headphoneSpace,type SpatialRoute} from './headphone-space.ts';
import './ceremony.css';

type AudioEntry={src:string;durationMs:number;text:string;voices:number;sha256:string};
type Step={id:string;title:string;text:string;round?:number;rounds?:number};
type Phase='entry'|'welcome'|'opening'|'scripture'|'dedication'|'complete';
type Reading={chapter:number;index:number;count:number;text:string;speaker:string};
type Host={settings:()=>void;world:World;voice:ScriptureVoice;reading:()=>Reading;begin:(restart:boolean)=>void;next:()=>boolean;assembly:()=>void;ambience:(active:boolean)=>void;foreground:(playing:boolean)=>void;backgroundVolume:()=>number;reduced:()=>boolean};

export class Ceremony{
  phase:Phase='entry';active=false;running=false;readonly recorder:ChoirRecorder;readonly presence:ListenerPresence;
  private crowd:ArrivalCrowd;private seatingStarted=false;
  private root:HTMLElement;private readingFeedback:HTMLElement;private media=new Audio();private entries:Record<string,AudioEntry>={};private queue:Step[]=[];private cursor=0;private timer=0;private pending?:()=>void;private error='';private context?:AudioContext;private spatial?:SpatialRoute;private mixSpatial?:SpatialRoute;private mixSource?:MediaElementAudioSourceNode;private timerKey='';private waking=false;private resumeAfterHidden=false;private loaded?:Promise<void>;private mix?:HTMLAudioElement;private mixes:Record<string,{src:string;renderMode?:string;durationMs?:number}>={};private title='';private generation=0;
  constructor(private host:Host){
    this.crowd=new ArrivalCrowd(()=>this.host.backgroundVolume()*(this.media.paused?.8:.55));
    this.root=document.createElement('section');this.root.className='ceremony';this.root.hidden=true;this.root.setAttribute('aria-label','参会与共诵');
    this.root.innerHTML=`<div class="ceremony-entry"><p class="ceremony-eyebrow">忉利法会 · 与大众同席</p><h2>一同入席，静心听法</h2><p>迎请 · 开经偈 · 听经 · 回向</p><button id="ceremony-start" class="ceremony-primary">入席听法</button><button id="ceremony-continue">从当前经句听起</button><button id="ceremony-entry-record">先留下一段共诵</button><p id="ceremony-entry-error" role="status"></p><p class="ceremony-entry-note">点击后迎请入席，全程自动进行。可以随时暂停、环顾或参与录音。</p></div>
      <div class="ceremony-caption" hidden><div class="ceremony-caption-top"><span id="ceremony-stage"></span><span id="ceremony-count"></span></div><p id="ceremony-verse"></p><p id="ceremony-message" role="status" aria-live="polite"></p><div class="ceremony-actions"><button id="ceremony-listen">开始听经</button><button id="ceremony-retry" hidden>重试播放</button><button id="ceremony-dedicate">回向</button><p class="ceremony-invitation" hidden>可以跟诵，也可以静听。愿你的声音，与未来大众同在。</p><button id="ceremony-record" class="ceremony-record">留下我的声音</button></div></div>
      <div class="ceremony-top"><button id="ceremony-walk">自由行走</button><button id="ceremony-pause" hidden>暂停</button><button id="ceremony-settings">视听设置</button><button id="ceremony-exit">逐句阅读</button></div><details class="ceremony-movement" aria-label="第一视角行走" open><summary>行走</summary><div class="ceremony-movement-pad"><button data-walk="forward" aria-label="向前行走">前</button><button data-walk="left" aria-label="向左行走">左</button><button data-walk="back" aria-label="向后行走">后</button><button data-walk="right" aria-label="向右行走">右</button></div></details>`;
    document.querySelector('#app')!.append(this.root);this.recorder=new ChoirRecorder(()=>this.pauseForRecording());
    this.presence=new ListenerPresence(host.world,this.root,()=>this.running);
    this.readingFeedback=document.createElement('div');this.readingFeedback.id='ceremony-reading-feedback';this.readingFeedback.hidden=true;this.readingFeedback.innerHTML='<span role="status" aria-live="polite"></span><button type="button">重试播放</button>';document.querySelector('.dialogue-bottom')!.before(this.readingFeedback);this.readingFeedback.querySelector('button')!.onclick=()=>void this.retry();
    this.q<HTMLButtonElement>('#ceremony-start').onclick=()=>void this.start();
    this.q<HTMLButtonElement>('#ceremony-entry-record').onclick=()=>this.recorder.open('opening');
    this.q<HTMLButtonElement>('#ceremony-continue').onclick=()=>void this.continueReading();
    this.q<HTMLButtonElement>('#ceremony-pause').onclick=()=>this.running?this.pause():void this.resume();
    this.q<HTMLButtonElement>('#ceremony-listen').onclick=()=>void this.startOpening();
    this.q<HTMLButtonElement>('#ceremony-retry').onclick=()=>void this.retry();
    this.q<HTMLButtonElement>('#ceremony-dedicate').onclick=()=>void this.dedicate();
    this.q<HTMLButtonElement>('#ceremony-record').onclick=()=>this.recorder.open(this.phase==='dedication'||this.phase==='complete'?'dedication':'opening');
    this.q<HTMLButtonElement>('#ceremony-walk').onclick=()=>{if(this.host.world.firstPerson.seated){this.host.world.firstPerson.stand();this.crowd.stop();void this.host.world.firstPerson.lock();}else{this.host.world.firstPerson.sit(this.host.reduced());if(this.phase==='welcome')this.seatingStarted=true;this.crowd.beginSeating(()=>this.host.world.firstPerson.seated?this.host.world.firstPerson.seatingProgress:1);}this.render();};
    this.q<HTMLButtonElement>('#ceremony-exit').onclick=()=>this.leave();
    this.q<HTMLButtonElement>('#ceremony-settings').onclick=()=>this.host.settings();
    for(const button of this.root.querySelectorAll<HTMLButtonElement>('[data-walk]')){
      let hold=0;const stop=()=>{clearInterval(hold);hold=0;};
      button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);this.host.world.move(button.dataset.walk!);hold=window.setInterval(()=>this.host.world.move(button.dataset.walk!),100);this.render();};
      button.onpointerup=stop;button.onpointercancel=stop;button.onlostpointercapture=stop;button.onkeydown=e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();this.host.world.move(button.dataset.walk!);this.render();}};
    }
    this.media.preload='auto';this.media.onended=()=>{this.updateForeground();if(this.running&&this.queue[this.cursor]?.id===arrivalSettings.seatingCue.stepId)this.beginSeating();if(this.running&&this.phase!=='scripture')this.schedule(()=>this.nextRitual(),this.queue[this.cursor]?.id.startsWith('welcome')?450:1050);};
    this.media.addEventListener('timeupdate',()=>{const cue=arrivalSettings.seatingCue;if(this.running&&this.queue[this.cursor]?.id===cue.stepId&&this.entries[cue.stepId]?.sha256===cue.voiceSha256&&this.media.currentTime>=cue.timeSeconds)this.beginSeating();});
    for(const event of ['playing','waiting','pause'])this.media.addEventListener(event,()=>this.updateForeground());
    this.media.onerror=()=>{const step=this.queue[this.cursor];if(this.active&&this.running&&step&&this.media.src.includes('/api/choir/mixes/')){delete this.mixes[step.id];void this.playStep();return;}if(this.active&&this.running&&!['entry','complete','scripture'].includes(this.phase))this.fail('这一段声音暂未加载，请重试播放。');};
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.resumeAfterHidden=this.running;this.pause();}else if(this.resumeAfterHidden&&!this.recorder.isOpen){this.resumeAfterHidden=false;void this.resume();}});
    addEventListener('pagehide',()=>{this.pause();this.crowd.dispose();this.spatial?.dispose();this.mixSpatial?.dispose();this.mixSource?.disconnect();void this.context?.close();});
  }
  private q<T extends HTMLElement=HTMLElement>(s:string){return this.root.querySelector<T>(s)!;}
  private updateForeground(){const lead=!this.media.paused&&!this.media.ended,mix=!!(this.mix&&!this.mix.paused&&!this.mix.ended);this.spatial?.setActive(lead);this.mixSpatial?.setActive(mix);this.host.foreground(lead||mix);}
  private beginSeating(){if(this.seatingStarted||!this.active||this.phase!=='welcome')return;this.seatingStarted=true;this.host.world.firstPerson.sit(this.host.reduced());this.crowd.beginSeating(()=>this.host.world.firstPerson.seated?this.host.world.firstPerson.seatingProgress:1);this.render();}
  private async entryCrowd(){const generation=this.generation;try{await this.unlock();if(generation===this.generation&&this.active&&this.phase==='entry'&&!document.hidden&&!this.recorder.isOpen)await this.crowd.start(this.context!);}catch{}}
  private load(){if(!this.loaded)this.loaded=(async()=>{const r=await fetch('/voices/ceremony/manifest.json',{cache:'no-store'});if(!r.ok)throw new Error('共诵音频暂未载入。');const data=await r.json();if(data.version!==1||!data.complete)throw new Error('共诵音频尚未齐备。');this.entries=data.entries;})().catch(error=>{this.loaded=undefined;throw error;});return this.loaded;}
  private async unlock(){
    const voiceReady=this.host.voice.unlock();
    if(!this.context){this.context=new AudioContext();const source=this.context.createMediaElementSource(this.media);const direct=this.context.createGain();direct.gain.value=.83;direct.connect(this.context.destination);this.spatial=headphoneSpace.createRoute(this.context,source,direct,{kind:'ritual',id:'opening'});this.spatial.setActive(false);
      const convolver=this.context.createConvolver(),length=Math.floor(this.context.sampleRate*1.3),buffer=this.context.createBuffer(2,length,this.context.sampleRate);let seed=19;
      for(let channel=0;channel<2;channel++){const data=buffer.getChannelData(channel);for(let i=0;i<length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/4294967296*2-1)*Math.pow(1-i/length,3)*.18;}}
      convolver.buffer=buffer;const wet=this.context.createGain();wet.gain.value=.14;source.connect(convolver).connect(wet).connect(this.context.destination);
    }await Promise.all([this.context.resume(),voiceReady]);
  }
  enter(viaButton=false){this.cancel();this.host.voice.setEnabled(false);this.host.ambience(false);this.phase='entry';this.running=false;this.seatingStarted=false;this.queue=[];this.error='';this.active=true;this.root.hidden=false;document.querySelector('#app')!.classList.add('in-ceremony');this.host.world.setFirstPerson(true);this.host.assembly();this.host.world.firstPerson.enter('heaven');headphoneSpace.resetAnchor();this.render();void this.load().catch(()=>{});void this.loadMixes();void this.crowd.prefetch().catch(()=>{});if(viaButton)void this.entryCrowd();}
  private async loadMixes(){try{const r=await fetch('/api/choir/status',{cache:'no-store'});if(!r.ok)return;const data=await r.json();this.mixes=Object.fromEntries((data.mixes??[]).filter((m:{src:string})=>/^\/api\/choir\/mixes\/[a-z]+$/.test(m.src)).map((m:{piece:string;src:string;renderMode?:string;durationMs?:number})=>[m.piece,m]));}catch{}}
  async start(){
    if(this.waking)return;this.waking=true;const generation=++this.generation;
    try{await this.unlock();await this.load();await this.loadMixes();if(!this.active||generation!==this.generation)return;this.cancel(true);this.seatingStarted=false;this.host.voice.setEnabled(false);this.host.begin(true);this.host.world.firstPerson.enter('heaven');headphoneSpace.resetAnchor();this.phase='welcome';this.queue=[...liturgy.welcomes.map(p=>({...p,title:'大众迎请'})),{id:'invite-opening',title:'邀你一同共诵',text:liturgy.invitation.opening},...ritualSteps(liturgy.pieces)];this.cursor=0;this.running=true;this.presence.start();this.host.ambience(true);if(this.crowd.getState().stage==='gathering')void this.crowd.resume();else void this.crowd.start(this.context!);await this.playStep();}
    catch(error){if(this.active&&generation===this.generation)this.fail((error as Error).message);}finally{this.waking=false;this.render();}
  }
  private async playStep(){
    const step=this.queue[this.cursor];if(!step)return this.phase==='dedication'?this.complete():this.beginReading(false);
    if(step.id==='welcome-b')this.beginSeating();
    if(step.id==='invite-opening'){this.crowd.stop();this.phase='opening';}
    const clip=this.entries[step.id];if(!clip){this.fail('这段共诵音频尚未就绪，请重试。');return;}
    this.error='';this.timerKey='';const human=this.mixes[step.id];this.media.src=human?.renderMode==='author-duet'?human.src:clip.src;this.media.volume=.86;
    this.spatial?.setPlacement({kind:step.id.startsWith('welcome-')?'welcome':'ritual',id:step.id});
    this.mix?.pause();this.mixSpatial?.dispose();this.mixSource?.disconnect();this.mixSpatial=undefined;this.mixSource=undefined;this.mix=undefined;
    if(human&&human.renderMode!=='author-duet'){this.mix=new Audio(human.src);this.mix.volume=.35;if(this.context){this.mixSource=this.context.createMediaElementSource(this.mix);this.mixSpatial=headphoneSpace.createRoute(this.context,this.mixSource,this.context.destination,{kind:'ambient',id:'choir'});this.mixSpatial.setActive(false);}for(const event of ['playing','pause','ended'])this.mix.addEventListener(event,()=>this.updateForeground());}
    this.render();
    if(!this.running)return;
    this.host.foreground(true);const generation=this.generation;try{await this.media.play();if(this.running&&generation===this.generation&&this.mix)void this.mix.play().catch(()=>{});}catch{if(this.running&&generation===this.generation)this.fail('请点击继续，开启这一段声音。');}
  }
  private nextRitual(){this.cursor++;void this.playStep();}
  private async startOpening(){
    if(this.waking||!this.active)return;
    this.waking=true;this.cancel();this.host.voice.pause();this.running=false;this.error='';
    const generation=this.generation;
    this.phase='opening';this.queue=ritualSteps(liturgy.pieces);this.cursor=0;this.render();
    try{
      await this.unlock();await this.load();await this.loadMixes();
      if(!this.active||generation!==this.generation)return;
      this.host.voice.setEnabled(false);this.seatingStarted=true;this.host.world.firstPerson.sit(this.host.reduced());
      this.running=true;this.presence.start();this.host.ambience(true);await this.playStep();
    }catch(error){if(this.active&&generation===this.generation)this.fail((error as Error).message);}
    finally{this.waking=false;this.render();}
  }
  private beginReading(restart:boolean){this.cancel();this.phase='scripture';this.running=true;this.error='';this.presence.start();this.host.begin(restart);this.host.world.focusSpeaker(this.host.reduced());this.host.voice.resume();this.render();this.onVoiceState(this.host.voice.getState());}
  async continueReading(){this.cancel();const generation=this.generation;try{await this.unlock();if(!this.active||generation!==this.generation)return;this.host.world.firstPerson.sit(this.host.reduced());this.beginReading(false);this.host.ambience(true);}catch(error){this.fail((error as Error).message);}}
  onVoiceState(state:VoiceState){
    if(!this.active||this.phase!=='scripture')return;
    this.render();if(!this.running)return;
    if(state.status==='ended'||(state.status==='unavailable'&&isSilentText(this.host.reading().text))){
      if(this.timerKey===state.key)return;this.timerKey=state.key??'';
      const key=state.key;this.schedule(()=>{if(this.host.voice.getState().key!==key)return;this.timerKey='';if(!this.host.next())void this.dedicate();},state.status==='ended'?300:450);
    }else if(state.status==='error'||state.status==='unavailable')this.fail(state.message||'本句声音尚未就绪，请重试，或按下方经文继续阅读。');
  }
  navigated(){this.clearTimer();this.timerKey='';if(this.active&&this.phase==='scripture'){if(!this.running)this.host.voice.pause();this.onVoiceState(this.host.voice.getState());}}
  private schedule(fn:()=>void,delay:number){this.clearTimer();this.pending=fn;if(this.running)this.timer=window.setTimeout(()=>{this.pending=undefined;fn();},delay);}
  private clearTimer(){clearTimeout(this.timer);this.pending=undefined;}
  private cancel(preserveCrowd=false){this.generation++;this.clearTimer();this.timerKey='';this.media.pause();this.mix?.pause();this.updateForeground();if(!preserveCrowd)this.crowd.stop();}
  pause(){if(!this.active)return;this.generation++;this.running=false;clearTimeout(this.timer);this.media.pause();this.mix?.pause();this.crowd.pause();this.updateForeground();this.host.voice.pause();this.host.ambience(false);this.render();}
  async resume(){
    if(!this.active||this.recorder.isOpen||this.phase==='complete'||this.phase==='entry')return;this.error='';this.running=true;this.host.ambience(true);
    const generation=this.generation;try{await this.unlock();if(!this.running||generation!==this.generation)return;if(this.phase==='welcome')void this.crowd.resume();if(this.pending){const fn=this.pending;this.schedule(fn,600);}else if(this.phase==='scripture'){this.host.voice.resume();this.onVoiceState(this.host.voice.getState());}else if(this.media.ended)this.nextRitual();else{await this.media.play();if(this.mix)void this.mix.play().catch(()=>{});}}
    catch{if(this.running&&generation===this.generation)this.fail('声音未能开始，请点击重试。');}this.render();
  }
  private async retry(){this.error='';if(this.phase==='entry'){this.loaded=undefined;return this.start();}this.running=true;if(this.phase==='scripture')this.host.voice.replay();else await this.playStep();this.render();}
  async dedicate(){
    this.cancel();this.host.voice.pause();const generation=this.generation;
    try{await this.unlock();await this.load();await this.loadMixes();if(!this.active||generation!==this.generation)return;this.cancel();this.host.voice.setEnabled(false);this.phase='dedication';this.running=true;this.queue=[{id:'invite-dedication',title:'邀你一同回向',text:liturgy.invitation.dedication},...ritualSteps(liturgy.pieces,true)];this.cursor=0;this.host.assembly();this.host.world.firstPerson.sit(this.host.reduced());await this.playStep();}catch(error){this.fail((error as Error).message);}
  }
  private complete(){this.cancel();this.phase='complete';this.running=false;this.host.ambience(false);this.render();}
  private fail(message:string){this.error=/[\u4e00-\u9fff]/.test(message)?message:'声音暂未开始，请重试播放。';this.pause();this.render();}
  private pauseForRecording(){const running=this.running;this.resumeAfterHidden=false;this.pause();return()=>{void this.loadMixes();if(running&&this.active)void this.resume();};}
  leave(){this.pause();this.cancel();this.presence.stop();this.readingFeedback.hidden=true;this.host.voice.setEnabled(false);this.active=false;this.root.hidden=true;document.querySelector('#app')!.classList.remove('in-ceremony','ceremony-reading');this.host.world.setFirstPerson(false);this.host.begin(false);}
  render(){
    if(!this.active)return;const reading=this.host.reading(),step=this.queue[this.cursor],entry=this.phase==='entry',complete=this.phase==='complete',scripture=this.phase==='scripture';
    this.q('#ceremony-entry-error').textContent=entry?this.error:'';this.q<HTMLButtonElement>('#ceremony-start').disabled=this.waking;this.q('.ceremony-entry').hidden=!entry;this.q('.ceremony-caption').hidden=entry||scripture;this.readingFeedback.hidden=!scripture||!this.error;this.readingFeedback.querySelector('span')!.textContent=this.error;
    this.q<HTMLButtonElement>('#ceremony-continue').hidden=reading.chapter===1&&reading.index===0;
    this.title=this.phase==='scripture'?reading.speaker:complete?'回向圆满':step?.title??'入席听法';
    this.q('#ceremony-stage').textContent=step?.id==='opening'&&this.mixes.opening?.renderMode==='author-duet'?'开经偈 · 作者原声与合成伴诵':this.title;this.q('#ceremony-count').textContent=this.phase==='scripture'?`第 ${reading.chapter} 品 · ${reading.index+1} / ${reading.count}`:step?.round?`第 ${step.round} 遍 / 共 ${step.rounds} 遍`:'';
    this.q('#ceremony-verse').textContent=this.phase==='scripture'?reading.text:complete?'愿此听闻，长养慈悲。你可以继续静坐，或留下自己的回向诵声。':step?.text??'';
    this.q('#ceremony-message').textContent=this.error||(!this.running&&!entry&&!complete?'法会已暂停。':'');
    this.q<HTMLButtonElement>('#ceremony-retry').hidden=!this.error;
    this.q<HTMLButtonElement>('#ceremony-pause').hidden=entry||complete;this.q<HTMLButtonElement>('#ceremony-pause').disabled=this.waking;this.q('#ceremony-pause').textContent=this.running?'暂停':'继续';
    this.q<HTMLButtonElement>('#ceremony-listen').hidden=this.phase!=='welcome'&&step?.id!=='invite-opening';this.q<HTMLButtonElement>('#ceremony-listen').disabled=this.waking;this.q<HTMLButtonElement>('#ceremony-dedicate').hidden=scripture||this.phase==='dedication'||complete;
    this.q<HTMLButtonElement>('#ceremony-record').hidden=!['opening','dedication','complete'].includes(this.phase);
    this.q('.ceremony-invitation').hidden=!['opening','dedication'].includes(this.phase);
    this.q('#ceremony-walk').textContent=this.host.world.firstPerson.seated?'自由行走':'回到座席';
    document.querySelector('#app')!.setAttribute('data-ceremony-phase',this.phase);
  }
  getState(){return {active:this.active,phase:this.phase,running:this.running,step:this.queue[this.cursor]?.id,round:this.queue[this.cursor]?.round,error:this.error,recording:this.recorder.isOpen,seated:this.host.world.firstPerson.seated,seatingProgress:this.host.world.firstPerson.seatingProgress,arrivalMist:this.host.world.firstPerson.arrivalMist,arrival:this.crowd.getState(),presence:this.presence.getState()};}
}
