import {textureURL} from '../../../packages/scene-runtime/texture-resources.ts';
import {Converter} from 'opencc-js';
const simplified=Converter({from:'tw',to:'cn'});
import films from '../../../content/sutras/dizang-jing/chapters/01-daolitian/story-films.json';
type Story=typeof films.stories[number];
export class StoryPlayer{
 readonly dialog=document.createElement('dialog');
 readonly video:HTMLVideoElement;
 private story?:Story;
 private playButton:HTMLButtonElement;
 private progress:HTMLInputElement;
 private status:HTMLElement;
 private onFinish?: (explore:boolean)=>void;
 private closed=true;private autoContinue=false;
 constructor(private onActive:(active:boolean)=>void){
  this.dialog.id='story-cinema';this.dialog.className='story-cinema';this.dialog.setAttribute('aria-labelledby','film-title');
  this.dialog.innerHTML=`<header class="film-header"><div><p>往昔因缘 · 故事短片</p><h2 id="film-title"></h2></div><button id="film-return">返回法会</button></header><div class="film-frame"><video id="story-video" playsinline preload="metadata" aria-label="往昔因缘故事短片"></video><div class="film-place" id="film-place"></div><div class="film-status" id="film-status" role="status" hidden></div></div><div class="film-narration"><span>经文原文 · 节选</span><p id="film-caption"></p></div><footer class="film-footer"><div class="film-timeline"><label for="film-seek">播放进度</label><input id="film-seek" type="range" min="0" max="100" value="0" step="0.1" aria-label="故事短片播放进度"><span id="film-time"></span></div><div class="film-actions"><div><button id="film-play">播放</button><button id="film-replay">重播</button></div><button id="film-continue" class="film-primary">跳过短片，开始游历</button></div></footer>`;
  document.body.append(this.dialog);
  const get=<E extends HTMLElement>(id:string)=>this.dialog.querySelector<E>(id)!;
  this.video=get('#story-video');this.video.muted=true;
  this.playButton=get('#film-play');this.progress=get('#film-seek');this.status=get('#film-status');
  this.playButton.onclick=()=>this.video.paused?void this.play():this.video.pause();
  get('#film-replay').onclick=()=>{this.video.currentTime=0;void this.play();};
  get('#film-continue').onclick=()=>this.finish(true);
  get('#film-return').onclick=()=>this.finish(false);
  this.progress.oninput=()=>{if(Number.isFinite(this.video.duration))this.video.currentTime=Number(this.progress.value)/100*this.video.duration;this.sync();};
  this.video.addEventListener('timeupdate',()=>this.sync());
  this.video.addEventListener('seeking',()=>this.sync());
  this.video.addEventListener('seeked',()=>this.sync());
  this.video.addEventListener('loadedmetadata',()=>{this.progress.disabled=false;this.sync();});
  this.video.addEventListener('play',()=>{this.status.hidden=true;this.sync();});
  this.video.addEventListener('pause',()=>this.sync());
  this.video.addEventListener('waiting',()=>{this.message('正在载入故事画面…');});
  this.video.addEventListener('playing',()=>{this.status.hidden=true;});
  this.video.addEventListener('ended',()=>{if(this.autoContinue){this.finish(true);return;}this.message('短片已结束，可继续游历或重播。');get('#film-continue').textContent='继续游历';});
  this.video.addEventListener('error',()=>{if(!this.closed){this.message('短片暂时无法播放，仍可进入场景继续游历。');this.playButton.disabled=true;get<HTMLButtonElement>('#film-replay').disabled=true;}});
  this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.finish(false);});
  this.dialog.addEventListener('keydown',e=>{if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)&&!(e.target instanceof HTMLInputElement)){e.preventDefault();this.playButton.click();}});
  document.addEventListener('visibilitychange',this.visibility);
 }
 private visibility=()=>{if(document.hidden&&this.dialog.open)this.video.pause();};
 private message(text:string){this.status.textContent=text;this.status.hidden=false;}
 private async play(){try{await this.video.play();}catch{if(!this.closed)this.message('轻点“播放”观看，或直接开始游历。');}this.sync();}
 private sync(){
  if(!this.story)return;
  const t=this.video.currentTime||0,d=Number.isFinite(this.video.duration)?this.video.duration:this.story.duration;
  const shot=[...this.story.shots].reverse().find(s=>t>=s.start)??this.story.shots[0];
  this.dialog.querySelector('#film-place')!.textContent=shot.place;
  this.dialog.querySelector('#film-caption')!.textContent=simplified(shot.caption);
  this.dialog.querySelector('#film-time')!.textContent=`${Math.floor(t)} 秒 ／ ${Math.ceil(d)} 秒`;
  this.progress.value=String(t/d*100);this.progress.setAttribute('aria-valuetext',`已播放 ${Math.floor(t)} 秒，共 ${Math.ceil(d)} 秒`);
  this.playButton.textContent=this.video.paused?'播放':'暂停';
 }
 show(index:number,reduced:boolean,onFinish:(explore:boolean)=>void,autoContinue=false){
  this.autoContinue=autoContinue;
  this.story=films.stories.find(s=>s.index===index);if(!this.story){onFinish(true);return;}
  this.closed=false;this.onFinish=onFinish;
  this.dialog.querySelector('#film-title')!.textContent=this.story.title;
  this.dialog.querySelector('#film-continue')!.textContent='跳过短片，开始游历';
  this.playButton.disabled=false;this.dialog.querySelector<HTMLButtonElement>('#film-replay')!.disabled=false;
  this.progress.disabled=true;this.video.poster=textureURL(this.story.id==='brahmin'?'stories/brahmin-temple.png':this.story.poster);
  this.video.src=import.meta.env.BASE_URL+this.story.film;this.video.load();this.sync();
  this.dialog.showModal();this.onActive(true);
  if(reduced){this.message('已减少动态效果，轻点“播放”观看短片。');this.playButton.focus();}
  else{this.message('正在载入故事画面…');void this.play();this.dialog.querySelector<HTMLButtonElement>('#film-continue')!.focus();}
 }
 private finish(explore:boolean){if(this.closed)return;this.closed=true;this.video.pause();this.dialog.close();this.video.removeAttribute('src');this.video.load();this.onActive(false);this.onFinish?.(explore);}
 get active(){return this.dialog.open;}
 getState(){return{open:this.active,id:this.story?.id,time:this.video.currentTime,paused:this.video.paused,ready:this.video.readyState,error:this.video.error?.code};}
 dispose(){this.closed=true;this.video.pause();this.video.removeAttribute('src');this.video.load();document.removeEventListener('visibilitychange',this.visibility);this.dialog.remove();}
}
