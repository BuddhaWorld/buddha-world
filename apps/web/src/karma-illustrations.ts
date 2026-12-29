import './karma-illustrations.css';
import {karmaForSegment} from '../../../packages/dialogue-runtime/scene-presentation.ts';
import {textureURL} from '../../../packages/scene-runtime/texture-resources.ts';
import type {World} from '../../../packages/scene-runtime/world.ts';

/** Two cases share one scripture/audio segment; choosing artwork never advances it. */
export class KarmaIllustrations {
  private element=document.createElement('section');private segment='';
  private cases=karmaForSegment('');private selected=0;private mode:'cause'|'hell'='hell';
  constructor(private app:HTMLElement,private world:()=>World|undefined){
    this.element.className='karma-illustrations';this.element.id='karma-illustrations';this.element.hidden=true;
    this.element.setAttribute('aria-label','五类罪业与无间地狱配图');app.append(this.element);
  }
  setSegment(segment:string){
    if(segment===this.segment){if(this.cases.length&&!this.world()?.karmaArtwork)this.show();return;}this.segment=segment;this.cases=karmaForSegment(segment);this.selected=0;this.mode='hell';
    this.element.hidden=!this.cases.length;this.app.classList.toggle('has-karma',!!this.cases.length);
    if(this.cases.length)this.show();else this.world()?.clearKarmaArtwork();
  }
  private show(){
    const current=this.cases[this.selected];
    this.world()?.setKarmaArtwork(current.id,current[this.mode],this.mode);
    this.element.innerHTML=`<div class="karma-caption"><strong>造业与果报</strong><span>第三品 · 随文示意</span></div>${this.cases.length>1?`<div class="karma-case-tabs" aria-label="本句两类罪业">${this.cases.map((c,i)=>`<button data-karma-case="${i}" aria-pressed="${i===this.selected}">${i+1} · ${i===0?'不孝父母':'毁谤三宝'}</button>`).join('')}</div>`:''}<p class="karma-title">${current.label}</p><div class="karma-pair">${(['cause','hell'] as const).map(mode=>`<button data-karma-view="${mode}" aria-pressed="${this.mode===mode}" aria-label="查看${mode==='cause'?'造业情境':'无间地狱：'+current.hellTitle}"><img src="${textureURL(current[mode])}" alt="${mode==='cause'?current.label:current.hellTitle}"/><span>${mode==='cause'?'造业情境':'无间地狱'}</span></button>`).join('')}</div><small>五类皆说无间地狱，画面为艺术示意。</small>`;
    this.element.querySelectorAll<HTMLButtonElement>('[data-karma-case]').forEach(button=>button.onclick=()=>{this.selected=Number(button.dataset.karmaCase);this.show();this.element.querySelector<HTMLButtonElement>(`[data-karma-case="${this.selected}"]`)?.focus();});
    this.element.querySelectorAll<HTMLButtonElement>('[data-karma-view]').forEach(button=>button.onclick=()=>{this.mode=button.dataset.karmaView as 'cause'|'hell';this.show();this.element.querySelector<HTMLButtonElement>(`[data-karma-view="${this.mode}"]`)?.focus();});
  }
  state(){return this.cases.length?{caseId:this.cases[this.selected].id,mode:this.mode,available:this.cases.map(c=>c.id)}:null;}
}
