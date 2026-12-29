import './reading.css';
import {KarmaIllustrations} from './karma-illustrations.ts';
import {placeSpeech,placeSpeakerNotice} from './speech-placement.ts';
import {CharacterLabels,characterPalette} from './character-labels.ts';
import {chapters,allScenes} from './chapters.ts';
import castCatalog from '../../../content/sutras/dizang-jing/cast.json';
import storyFilms from '../../../content/sutras/dizang-jing/chapters/01-daolitian/story-films.json';
import heavenReferences from '../../../content/art-reference/heaven-reference.json';
import fullSutra from '../../../content/sutras/dizang-jing/full-sutra.json';
import {mountCastLibrary} from './cast-library.ts';
import characterNames from '../../../content/sutras/dizang-jing/characters.json';
import {Converter} from 'opencc-js';
import {stateAt,SAVE_KEY,restoreIndex,saveProgress} from '../../../packages/dialogue-runtime/index.ts';
import {World} from '../../../packages/scene-runtime/world.ts';
import type {SceneSpec} from '../../../packages/content-schema/index.ts';
import {Ambience,sacredSounds} from './audio.ts';
import {headphoneSpace} from './headphone-space.ts';
import {acknowledgementsMarkup,bindAcknowledgements} from './acknowledgements.ts';
import {mountPanorama} from './panorama.ts';
import {Ceremony} from './ceremony.ts';
import {nextReading} from '../../../packages/dialogue-runtime/ceremony.ts';
import {ScriptureVoice,type VoiceState} from './scripture-voice.ts';

const paths:Record<string,string>={
 lotus:'M12 20C5 20 2 15 2 10c4 0 7 2 10 7 3-5 6-7 10-7 0 5-3 10-10 10Zm0-3C7 12 7 7 12 3c5 4 5 9 0 14Z',
 menu:'M5 6h14M5 12h14M5 18h14',
 sound:'m11 5-5 4H3v6h3l5 4V5Zm4 4a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12',
 muted:'m11 5-5 4H3v6h3l5 4V5Zm5 4 5 6m0-6-5 6',
 settings:'M4 7h16M4 17h16M8 4v6m8 4v6',
 compass:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2 6-6 2 2-6 6-2Z',
 close:'m6 6 12 12M6 18 18 6',
 book:'M12 6C9 4 5 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-2-1-6-1-9 1Zm0 0v14',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z'
};
const icon=(name:string)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${name==='lotus'?`<path d="${paths.lotus}"/>`:`<path d="${paths[name]}"/>`}</svg>`;
const names:Record<string,string>={...Object.fromEntries(castCatalog.entries.map(e=>[e.id,e.name])),...characterNames};
const app=document.querySelector<HTMLElement>('#app')!;
app.innerHTML=`
 <canvas id="world" aria-label="可自由观察与移动的佛经场景" tabindex="0"></canvas>
 <div class="vignette" aria-hidden="true"></div>
 <header class="masthead"><div class="identity"><span class="seal" aria-hidden="true">${icon('lotus')}</span><div><p class="sutra-title">地藏菩萨本愿经</p><h1>忉利天宫神通品第一</h1></div></div>
 <nav class="tools" aria-label="场景工具"><button id="cast" class="tool" aria-label="打开众生图谱" title="众生图谱">${icon('eye')}<span>诸众</span></button><button id="contents" class="tool" aria-label="打开目录" title="目录">${icon('menu')}<span>目录</span></button><button id="sound" class="tool" aria-label="开启声音" aria-pressed="false" title="开启声音">${icon('muted')}<span>声音</span></button><button id="settings" class="tool" aria-label="打开设置" title="设置">${icon('settings')}<span>设置</span></button></nav></header>
 <div class="scene-context"><span class="scene-line" aria-hidden="true"></span><span id="scene-name"></span><span class="context-divider">／</span><span id="event-name"></span><span id="past-label" hidden>佛陀讲述的往昔</span></div>
 <div id="realm-loading" class="realm-loading" hidden><span id="realm-loading-text" role="status"></span><button id="scene-retry" hidden>重试画面</button></div><p id="scene-note" class="scene-note" hidden></p><div class="explore-tools"><button id="follow" class="follow" aria-pressed="true">${icon('compass')}<span>随文观照</span></button><button id="help" class="help" aria-label="查看操作方法" title="操作方法">？</button></div>
 <div id="hint" class="hint"><span class="hint-line"></span><span>拖动环顾 · 滚动远近</span><button id="dismiss-hint" aria-label="收起操作提示">${icon('close')}</button></div>
 <svg id="speech-connector" aria-hidden="true" hidden><path/></svg><div id="speech-bubble" class="speech-bubble" hidden><strong id="bubble-name"></strong><p id="bubble-text"></p></div><div id="portal-labels" aria-label="故事传送门"></div><div class="story-tools"><button id="story-open">入往昔之门</button><button id="story-return" hidden>返回法会</button><button id="sea-observe" hidden>察看海面</button></div><div id="portal-transition" aria-hidden="true"></div><section class="dialogue" aria-label="经文与人物对话"><div class="dialogue-top"><span class="speaker-mark" aria-hidden="true">${icon('lotus')}</span><span id="speaker"></span><span id="speech-context"></span><button id="voice-replay" class="voice-replay" aria-label="重听本句配音" title="重听本句配音" hidden>${icon('sound')}</button><span class="progress-count" id="progress-count"></span></div><p id="verse" lang="zh-Hans" aria-live="polite" aria-atomic="true"></p><div class="reading-access" hidden><span id="verse-scroll-note">向上滑动继续阅读</span><button id="verse-expand">展开本句</button></div><div class="explanation"><span>白话讲解</span><p id="plain-meaning"></p></div><div class="dialogue-bottom"><span class="verse-type" id="verse-type">经文原文</span><div class="reading-controls"><button id="previous">上一句</button><button id="next" class="primary">下一句</button><button id="next-chapter" class="primary" hidden>下一品</button></div></div><div class="progress-track" aria-hidden="true"><div id="progress-bar"></div></div></section>
 <details class="movement" aria-label="移动视点" open><summary>行走</summary><div class="movement-pad"><button data-move="forward" aria-label="向前移动">前</button><div><button data-move="left" aria-label="向左移动">左</button><button data-move="back" aria-label="向后移动">后</button><button data-move="right" aria-label="向右移动">右</button></div></div></details>
 <div id="toast" role="status" class="toast" hidden></div>
 <dialog id="panel" aria-labelledby="panel-title"><div class="panel-header"><h2 id="panel-title"></h2><button id="close-panel" aria-label="关闭面板">${icon('close')}</button></div><div id="panel-body"></div></dialog>
 <div id="scene-error" class="scene-error" role="alert" hidden><h2>画面暂时中断</h2><p>请重新进入，将回到入席界面。</p><button id="reload">重新进入</button></div>`;
const $=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
const panel=$<HTMLDialogElement>('#panel'),panelBody=$('#panel-body'),audio=new Ambience();
const converter=Converter({from:'tw',to:'cn'});
const characterLabels=new CharacterLabels(app,Object.fromEntries(Object.entries(names).map(([id,name])=>[id,converter(name)])));
let ceremony:Ceremony|undefined;
const voice=new ScriptureVoice(state=>{renderVoice(state);ceremony?.onVoiceState(state);if(state.status==='error')toast(state.message);});
const params=new URLSearchParams(location.search),snapshot=params.has('定帧');
const restartEntry=(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined)?.type==='reload';
if(restartEntry){params.set('法会','地藏经');params.set('参会','1');params.set('品','1');params.set('句','1');params.delete('章节');const url=new URL(location.href);url.search=params.toString();url.hash='';history.replaceState(null,'',url);}
const readStore=(key:string)=>{try{return localStorage.getItem(key);}catch{return null;}};
let options={reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,quality:'high',script:'simplified',large:false};
try{const saved=JSON.parse(readStore('buddha-world:settings:v1')??'null');if(saved)options={...options,reduced:typeof saved.reduced==='boolean'?saved.reduced:options.reduced,quality:saved.quality==='low'?'low':'high',script:'simplified',large:saved.large===true};}catch{}
if(snapshot)options.reduced=true;
let savedChapter=1;try{savedChapter=Number(JSON.parse(readStore(SAVE_KEY)??'null')?.chapterId?.split('-')[1])||1;}catch{}
let active=restartEntry?chapters[0]:chapters.find(c=>c.number===Number(params.get('品')??(params.has('句')?1:savedChapter)))??chapters[0];
let chapter=active.chapter,specs=active.scenes,explanations=active.explanations;
let current=stateAt(chapter,restartEntry?0:params.has('句')?Number(params.get('句'))-1:restoreIndex(chapter,readStore(SAVE_KEY)));
if(!restartEntry&&params.has('章节')){const sec=chapter.sections.find(s=>s.name===params.get('章节'));if(sec)current=stateAt(chapter,sec.startIndex);}
let world:World|undefined;
const karmaIllustrations=new KarmaIllustrations(app,()=>world);
let assetsReady=false;
let portalOrigin:number|undefined;
if(restartEntry){try{localStorage.removeItem('buddha-world:portal:v1');}catch{}}
try{const saved=JSON.parse(readStore('buddha-world:portal:v1')??'null');if(current.section.past&&saved?.chapter===chapter.id){const i=chapter.segments.findIndex(s=>s.id===saved.originId);if(i>=0&&!chapter.sections.find(s=>s.id===chapter.segments[i].sectionId)?.past)portalOrigin=i;}}catch{}
let transitionTimer:ReturnType<typeof setTimeout>;
try{world=new World($<HTMLCanvasElement>('#world'),allScenes as SceneSpec[],()=>{renderFollow();$('#hint').classList.add('dismissed');});world.setOptions(options);world.loadAssets();assetsReady=true;}
catch(error){console.error('场景暂不可用',error);assetsReady=true;$('#scene-error').classList.add('scene-fallback');$('#scene-error').hidden=false;$('#scene-error h2').textContent='画面暂不可用';$('#scene-error p').textContent='仍可阅读经文和收听配音，也可重新进入尝试恢复画面。';}
let toastTimer:ReturnType<typeof setTimeout>;
function toast(message:string){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,3500);}
function renderFollow(){const follow=world?.follow??true;$('#follow').setAttribute('aria-pressed',String(follow));$('#follow span').textContent=follow?'随文观照':'回到讲述位置';$('#follow').classList.toggle('exploring',!follow);}
function renderVoice(state:VoiceState){
 $('#sound').innerHTML=icon(state.enabled?'sound':'muted')+'<span>声音</span>';$('#sound').setAttribute('aria-pressed',String(state.enabled));$('#sound').setAttribute('aria-label',state.enabled?'关闭声音':'开启声音');$('#sound').title=state.enabled?'关闭声音':'开启声音';
 $('#voice-replay').hidden=!state.available;$('#voice-replay').classList.toggle('playing',state.status==='playing');$('#verse-type').textContent=state.available?'经文原文 · 合成配音':'经文原文 · 简体';app.dataset.voice=state.status;audio.setVoicePlaying(state.status==='playing'||state.status==='loading');
}
function render(){
 const {segment,section,index}=current;world?.setState(current);karmaIllustrations.setSegment(segment.id);$('h1').textContent=converter(chapter.chapter);world?.prefetchScene(chapter.segments[index+1]?.sceneId);const currentScene=specs.find(s=>s.id===segment.sceneId)!;$('#scene-note').textContent=currentScene.description??'';$('#scene-note').hidden=!currentScene.description;app.dataset.realm=currentScene.environment;
 $('#scene-name').textContent=converter(currentScene.name);$('#event-name').textContent=converter(section.name);$('#past-label').hidden=!section.past;
 const speakerName=converter(segment.speakerLabel??segment.quotedRole??names[segment.speakerId]??'经文');$('#speaker').textContent=speakerName;$('#speech-context').textContent=segment.quotedRole?'佛陀转述':segment.speechContext??(section.past&&segment.speakerId==='shakyamuni'?'讲述往昔':'');
 $('#verse').textContent=converter(segment.text);$('#verse').lang='zh-Hans';$('#verse').classList.toggle('large',options.large);$('.dialogue').classList.toggle('large-reading',options.large);requestAnimationFrame(updateReadingAccess);
 $('#verse-type').textContent='经文原文 · 简体';$('#progress-count').textContent=`${index+1} / ${chapter.segments.length}`;
 $<HTMLButtonElement>('#previous').disabled=index===0;$<HTMLButtonElement>('#next').disabled=index===chapter.segments.length-1;$('#next').textContent=index===chapter.segments.length-1?'本品读毕':'下一句';$('#progress-bar').style.width=`${(index+1)/chapter.segments.length*100}%`;
 $('#plain-meaning').textContent=(explanations.entries as Record<string,string>)[segment.id];
 $('#bubble-name').textContent=speakerName;$('#bubble-text').textContent=(converter(segment.text));
 characterPalette($('#speech-bubble'),segment.speakerId);characterPalette(app,segment.speakerId);
 audio.setPassage(converter(segment.text));voice.select({chapterId:chapter.id,segmentId:segment.id,speakerId:segment.speakerId,text:converter(segment.text)});renderVoice(voice.getState());
 $('#story-return').hidden=!section.past;$('#sea-observe').hidden=currentScene.environment!=='sea';$('#story-open').hidden=section.past||!chapter.sections.some(s=>s.past);$('#next-chapter').hidden=index!==chapter.segments.length-1||active.number===13;$('#next').hidden=index===chapter.segments.length-1&&active.number<13;
 renderPortals();$('#verse').scrollTop=0;renderFollow();app.dataset.ready=String(assetsReady&&(!world||world.sceneArtReady));app.dataset.scene=segment.sceneId;app.dataset.index=String(index);app.dataset.chapter=String(active.number);app.dataset.speaker=segment.speakerId;
 ceremony?.render();
 if(!snapshot){try{localStorage.setItem(SAVE_KEY,saveProgress(chapter,index));localStorage.setItem('buddha-world:chapter:'+chapter.id,saveProgress(chapter,index));}catch{toast('浏览器未允许保存进度，可收藏当前页面继续阅读。');}const url=new URL(location.href);url.searchParams.set('句',String(index+1));url.searchParams.set('品',String(active.number));history.replaceState(null,'',url);}
}
function go(index:number){const previous=current.sceneId;current=stateAt(chapter,index);if(!current.section.past){portalOrigin=undefined;try{localStorage.removeItem('buddha-world:portal:v1');}catch{}}render();if(previous!==current.sceneId)portalFlash();ceremony?.navigated();}
function advance(){const before=current;go(current.index+1);if(current.section.past&&!before.section.past){portalOrigin=before.index;try{localStorage.setItem('buddha-world:portal:v1',JSON.stringify({chapter:chapter.id,originId:before.segment.id}));}catch{}}}
function show(title:string,body:string){panel.classList.remove('cast-panel','scripture-panel','credits-panel');$('#panel-title').textContent=title;panelBody.innerHTML=body;panel.showModal();panel.scrollTop=0;panelBody.scrollTop=0;$('#close-panel').focus();}
function acknowledgements(){show('鸣谢与制作说明',acknowledgementsMarkup());panel.classList.add('credits-panel');bindAcknowledgements(panelBody);}
function saveOptions(){try{localStorage.setItem('buddha-world:settings:v1',JSON.stringify(options));}catch{toast('设置将在本次阅读中生效。');}world?.setOptions(options);render();}
function soundSettings(){
 const volume=Math.round(audio.getState().volume*100);
 panelBody.insertAdjacentHTML('afterbegin',`<div class="settings-row"><div><h3>耳机空间音效</h3><p>戴上双耳耳机，声音方位随场景视角和位置变化；关闭后恢复普通立体声。</p></div><button class="switch" id="headphone-setting" role="switch" aria-label="耳机空间音效" aria-checked="${headphoneSpace.enabled}"><span></span></button></div>`);
 $('#headphone-setting').onclick=()=>{headphoneSpace.setEnabled(!headphoneSpace.enabled);$('#headphone-setting').setAttribute('aria-checked',String(headphoneSpace.enabled));};
 $('#headphone-setting').closest('.settings-row')!.insertAdjacentHTML('afterend',`<div class="settings-row"><div><h3>经文清晰人声</h3><p>保留原声线与读音，去掉额外回声；关闭可对比原版本。下句生效，也可重听本句。</p></div><button class="switch" id="clarity-setting" role="switch" aria-label="经文清晰人声" aria-checked="${voice.clarityEnabled}"><span></span></button></div>`);
 $('#clarity-setting').onclick=()=>{voice.setClarityEnabled(!voice.clarityEnabled);$('#clarity-setting').setAttribute('aria-checked',String(voice.clarityEnabled));};
 panelBody.querySelector('.panel-note')!.insertAdjacentHTML('beforebegin',`<div class="settings-row"><label for="ambience-volume"><h3>背景音量</h3><p>朗读与共诵时自动降低，拉至零可静音</p></label><div class="ambience-volume"><input id="ambience-volume" type="range" min="0" max="100" step="1" value="${volume}" aria-label="背景音量"><output id="ambience-volume-value" for="ambience-volume">${volume}%</output></div></div><div class="soundscape-library"><h3>十六微妙音声</h3><p>低钵、钟磬、弦音、无词合声、低吼与远雷，随听法缓缓流转。</p><label for="ambience-choice">选择音声试听</label><select id="ambience-choice">${sacredSounds.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select><p id="ambience-description">${sacredSounds[0].description}</p><div class="soundscape-actions"><button id="ambience-preview" type="button">试听所选音声</button><button id="ambience-stop" type="button">停止试听</button></div><p class="soundscape-note">每段约三十秒；试听结束或关闭设置后恢复原背景。音声为本项目依经文名目创作的艺术表达。</p></div>`);
 $<HTMLInputElement>('#ambience-volume').oninput=e=>{const value=Number((e.target as HTMLInputElement).value);audio.setVolume(value/100);$('#ambience-volume-value').textContent=value+'%';};
 $<HTMLSelectElement>('#ambience-choice').onchange=e=>{const id=(e.target as HTMLSelectElement).value;$('#ambience-description').textContent=sacredSounds.find(s=>s.id===id)!.description;};
 $('#ambience-preview').onclick=()=>{void audio.preview($<HTMLSelectElement>('#ambience-choice').value).catch(()=>toast('这段音声暂未加载，请稍后再试。'));};
 $('#ambience-stop').onclick=()=>audio.stopPreview();
}
panel.addEventListener('close',()=>audio.stopPreview());
function selectChapter(number:number){const found=chapters.find(c=>c.number===number);if(!found)return;active=found;chapter=active.chapter;specs=active.scenes;explanations=active.explanations;portalOrigin=undefined;try{localStorage.removeItem('buddha-world:portal:v1');}catch{}current=stateAt(chapter,restoreIndex(chapter,readStore('buddha-world:chapter:'+chapter.id)));render();portalFlash();ceremony?.navigated();}
function contents(){show('地藏经 · 十三品',`<ol class="chapter-list">${fullSutra.chapters.map((s,i)=>`<li><button data-chapter="${s.number}" ${s.number===active.number?'aria-current="page"':''}><span class="chapter-index">${['一','二','三','四','五','六','七','八','九','十','十一','十二','十三'][i]}</span><span>${converter(s.title)}<small>${chapters.some(c=>c.number===s.number)?'逐句游历':'原文阅读'}</small></span></button></li>`).join('')}</ol><div class="panel-footer"><button id="restart">本品从头阅读</button><button id="read-current">本品完整原文</button><button id="sources">经文来源与说明</button></div>`);panelBody.querySelectorAll<HTMLButtonElement>('[data-chapter]').forEach(b=>b.onclick=()=>{panel.close();const number=Number(b.dataset.chapter);if(chapters.some(c=>c.number===number))selectChapter(number);else readChapter(number);});$('#restart').onclick=()=>{panel.close();go(0);};$('#read-current').onclick=()=>{panel.close();readChapter(active.number);};$('#sources').onclick=()=>{panel.close();sources();};}
function readChapter(number:number){
 const selected=fullSutra.chapters.find(c=>c.number===number);if(!selected)return;
 show(converter(selected.title),`<div class="reader-tools"><button id="reader-contents">返回十三品目录</button><span>经文原文</span></div><article class="chapter-reader" lang="${'zh-Hans'}"></article><div class="reader-tools"><button id="reader-previous" ${number===1?'disabled':''}>上一品</button><button id="reader-next" ${number===13?'disabled':''}>下一品</button></div>`);
 panel.classList.add('scripture-panel');const article=panelBody.querySelector('article')!;
 for(const paragraph of selected.paragraphs){const p=document.createElement('p');p.textContent=converter(paragraph.text);article.append(p);}
 article.classList.toggle('large',options.large);$('#reader-contents').onclick=()=>{panel.close();contents();};$('#reader-previous').onclick=()=>{panel.close();readChapter(number-1);};$('#reader-next').onclick=()=>{panel.close();readChapter(number+1);};
}
function settings(){show(ceremony?.active?'视听设置':'阅读设置',`<div class="settings-row"><div><h3>减少动态效果</h3><p>静止流云，直接调整视点</p></div><button class="switch" id="motion-setting" role="switch" aria-label="减少动态效果" aria-checked="${options.reduced}"><span></span></button></div><div class="settings-row"><label for="quality-setting"><h3>画面精细度</h3><p id="render-size"></p><p>细致模式保留画面细节，轻盈模式优先保持流畅</p></label><select id="quality-setting"><option value="high" ${options.quality==='high'?'selected':''}>细致</option><option value="low" ${options.quality==='low'?'selected':''}>轻盈</option></select></div><div class="settings-row"><div><h3>经文显示</h3><p>全站简体中文，经文用字由底本转换</p></div><span>简体原文</span></div><div class="settings-row"><div><h3>大字阅读</h3><p>同时增大经文和白话字号</p></div><button class="switch" id="large-setting" role="switch" aria-label="大字阅读" aria-checked="${options.large}"><span></span></button></div><div class="panel-note">阅读进度保存在当前浏览器中；刷新页面回到入席界面。声音需主动开启。</div><div class="settings-credit-links"><button id="settings-credits" class="text-link">鸣谢与制作说明</button><button id="settings-source" class="text-link">经文来源与艺术说明</button></div>`);
 const canvas=$<HTMLCanvasElement>('#world'),resolution=$('#render-size');
 const showResolution=()=>{resolution.textContent='当前渲染尺寸为 '+canvas.width+' × '+canvas.height+' 像素';};
 showResolution();
 const observer=new MutationObserver(showResolution);
 observer.observe(canvas,{attributeFilter:['width','height']});
 panel.addEventListener('close',()=>observer.disconnect(),{once:true});
 if(['localhost','127.0.0.1','[::1]'].includes(location.hostname))panelBody.insertAdjacentHTML('beforeend','<a class="text-link" href="/choir-admin.html" target="_blank" rel="noopener">本机音源管理 · 查看录音与合声</a>');
 $('#motion-setting').onclick=()=>{options.reduced=!options.reduced;$('#motion-setting').setAttribute('aria-checked',String(options.reduced));saveOptions();};$('#large-setting').onclick=()=>{options.large=!options.large;$('#large-setting').setAttribute('aria-checked',String(options.large));saveOptions();};$<HTMLSelectElement>('#quality-setting').onchange=e=>{options.quality=(e.target as HTMLSelectElement).value;saveOptions();};$('#settings-source').onclick=()=>{panel.close();sources();};$('#settings-credits').onclick=()=>{panel.close();acknowledgements();};soundSettings();}
function sources(){show('经文来源与说明',`<button id="source-credits" class="text-link">查看声线与制作工具鸣谢</button><div class="prose"><h3>经文底本</h3><p>《地藏菩萨本愿经》，唐于阗国三藏沙门实叉难陀译。采用佛教电子佛典基金会校订本，对应《大正新修大藏经》第十三册第四一二号。</p><p>目录收录十三品完整原文；各品可逐句游历，也可展开本品完整原文。简体转换仅改变显示。白话讲解由本项目撰写，独立于原文，是辅助理解文字。</p><a href="https://cbetaonline.dila.edu.tw/zh/T0412" target="_blank" rel="noopener noreferrer">查阅全经底本</a><h3>人物与艺术表达</h3><p>全经图谱区分诸佛、菩萨、鬼王、护法与故事人物。文殊、地藏、观音等参考传统绘像；没有可靠定相的角色标为艺术设定。每位人物的品目和来源可在“诸众”中查看。</p><p>佛菩萨与具名故事人物采用统一的写实绘像，保留各自的面容、衣饰与姿态。背景参会者另绘独立形象。业海中的夜叉及恶兽保留有体积的动态形象，外貌属于艺术设定。放射光束集中于释迦牟尼佛，其余菩萨保留柔和光背。保留佛陀与主要菩萨的大小、半透明光体及光背。</p><p>众生以大量分层群像表现无量来会之意，飞龙在空中巡游。场景与人物不是历史实景或容貌复原。业海用众生挣扎、夜叉追逐、铁兽飞行与波浪表现经文中的苦境。婆罗门女与鬼王在岩岸上对话，人物护体金光与岸边布置属于艺术表现。</p><h3>忉利天景象依据</h3><p>${heavenReferences.summary}</p>${heavenReferences.sources.slice(0,3).map(s=>`<p>${s.findings}</p><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.title}</a>`).join('')}<p>善法堂的描写用作天界建筑参照，不将佛陀的说法位置称作帝释御座。巨构尺度及人物大小按画面需要处理。</p><h3>往昔故事的场景</h3><p>婆罗门女先在先佛塔寺供养，返回居舍端坐念佛，随后见到铁围山西面的第一重业海。无毒鬼王说明地狱在三海之内；海边与人间不使用天宫景象。长者子故事的林苑和建筑为艺术设景。</p><p>随经文直接进入故事场景，人物问答和故事正文均为本经原文，白话讲解另列。建筑和植物使用绘制及摄影贴图丰富细节。</p><h3>声音与使用</h3><p>人物朗读采用合成配音。如来参考八六版《西游记》的如来声线，旁白参考唐三藏，观音参考观音菩萨；其他人物分别选用庄重的男声或女声，婆罗门女的救母对白带悲伤与克制抽泣。默认使用清晰人声，设置中可切回原有轻回声版本。台词取自本经原文，特殊读音仅在合成时校正，页面经文保持原样。开启声音后，已配音的经句随翻页朗读；点击说话者旁的喇叭可重听本句。</p><p>第一品所列十六种微妙音声均制作了独立声景，以低钵、钟磬、弦音、无词合声、低沉吼鸣及远雷表达其意境。开启声音后低声流转，经文与共诵响起时自动降低音量；设置中可调音量并逐项试听。音声为本项目原创合成，并非历史声音复原或真人共诵。开场人群声为合成环境音，邀你落座时渐弱，坐稳后消失。耳机空间音效让人物声音对应场景方位，迎请、人群和背景音分布在四周；方位随画面视角与位置变化，设置中可关闭。经文资料保留原始来源与许可说明。</p></div>`);$('#source-credits').onclick=()=>{panel.close();acknowledgements();};}
function help(){show('行走与阅读',`<div class="prose"><h3>观察场景</h3><p>按住鼠标左键拖动，环顾四周；滚动滚轮，靠近或远离人物。按住鼠标右键拖动，移动视点。</p><h3>键盘操作</h3><p>方向键移动视点；空格键或下翻页键读下一句，上翻页键读上一句。退出键关闭面板。</p><h3>触屏操作</h3><p>单指拖动环顾，两指捏合调整远近，两指拖动平移。也可通过方向按钮移动；窄屏下先点“行走”展开。</p><h3>回到讲述</h3><p>自由观察不改变经文顺序。点“回到讲述位置”，视点会回到当前人物与事件。</p></div>`);}
function portalFlash(){if(options.reduced)return;$('#portal-transition').classList.toggle('realm',world?.current?.environment==='hell');$('#portal-transition').classList.remove('active');void $('#portal-transition').offsetWidth;$('#portal-transition').classList.add('active');clearTimeout(transitionTimer);transitionTimer=setTimeout(()=>$('#portal-transition').classList.remove('active'),750);}
function enterStory(index:number){if(!current.section.past){portalOrigin=current.index;try{localStorage.setItem('buddha-world:portal:v1',JSON.stringify({chapter:chapter.id,originId:current.segment.id}));}catch{}}panel.close();go(index);toast('已进入往昔，可随经文继续游历');$('#next').focus();}
function returnStory(){go(portalOrigin??(active.number===1?14:0));portalOrigin=undefined;toast('已返回忉利法会');}
function storyMenu(){if(active.number!==1){show('入往昔之门',`<p class="panel-intro">随经文进入讲述中的因缘场景。</p><div class="story-list">${chapter.sections.filter(s=>s.past).map(s=>`<button data-story="${s.startIndex}"><span>${s.name}</span><small>随文入境</small></button>`).join('')}</div>`);panelBody.querySelectorAll<HTMLButtonElement>('[data-story]').forEach(b=>b.onclick=()=>enterStory(Number(b.dataset.story)));return;}show('入往昔之门',`<p class="panel-intro">穿过光门，看见佛陀讲述的往昔因缘。</p><div class="story-list">${storyFilms.stories.map(s=>`<button data-story="${s.index}"><span>${s.title}</span><small>${s.realm}</small><p>${s.description}</p></button>`).join('')}</div><p class="panel-note">选择故事，直接进入场景。可随时返回入门前的法会经句。</p>`);panelBody.querySelectorAll<HTMLButtonElement>('[data-story]').forEach(b=>b.onclick=()=>enterStory(Number(b.dataset.story)));}
function renderPortals(){const holder=$('#portal-labels');holder.innerHTML=world?.portals.map(p=>`<button class="portal-label" data-portal="${p.id}" aria-label="${p.id==='return'?'返回忉利法会':'进入'+p.label+'故事'}"><span>${p.label}</span><small>${p.id==='return'?'归返法会':'进入往昔'}</small></button>`).join('')??'';holder.querySelectorAll<HTMLButtonElement>('[data-portal]').forEach(b=>b.onclick=()=>{const p=world?.portals.find(p=>p.id===b.dataset.portal);if(p){if(p.id==='return')returnStory();else enterStory(p.index);}});}
let overlayTime=0,overlayPlacementStamp='',speechSegment='';
let previousSpeechCard:{x:number;y:number}|undefined;
void document.fonts.ready.then(()=>{overlayPlacementStamp='';});
function positionOverlays(){
 const now=performance.now();if(now-overlayTime<32)return;overlayTime=now;const readingRect=$('.dialogue').getBoundingClientRect(),ritualRect=document.querySelector('.ceremony-entry:not([hidden]),.ceremony-caption:not([hidden])')?.getBoundingClientRect();const readingTop=readingRect.height?readingRect.top:ritualRect?.height?ritualRect.top:innerHeight-24;const artNotice=$('#realm-loading');artNotice.hidden=!world||(world.sceneArtReady&&!world.sceneArtFailed);const loadingText=world?.sceneArtFailed?'部分画面暂未载入，可继续阅读或重试。':'正在步入经文中的景象，可先阅读…';if($('#realm-loading-text').textContent!==loadingText)$('#realm-loading-text').textContent=loadingText;$('#scene-retry').hidden=!world?.sceneArtFailed;app.dataset.ready=String(assetsReady&&(!world||world.sceneArtReady));
 const karmaElement=$('#karma-illustrations'),ceremonyTools=document.querySelector<HTMLElement>('.ceremony-top');
 karmaElement.style.top=world?.firstPerson.enabled&&innerWidth<700&&ceremonyTools?`${ceremonyTools.getBoundingClientRect().bottom+10}px`:'';
 const karmaRect=karmaElement.getBoundingClientRect();
 const stamp=[current.segment.id,ceremony?.phase,innerWidth,innerHeight,readingTop,karmaRect.width,karmaRect.height,...(world?.camera.matrixWorld.elements??[]),...(world?.camera.projectionMatrix.elements??[])].join(',');
 if(stamp===overlayPlacementStamp)return;overlayPlacementStamp=stamp;
 if(speechSegment!==current.segment.id){speechSegment=current.segment.id;previousSpeechCard=undefined;}
 const bubble=$('#speech-bubble'),connector=document.querySelector<SVGSVGElement>('#speech-connector')!,actor=world?.speakerPoint(current.speakerId),face=world?.speakerFace(current.speakerId);
 const firstPersonSpeech=!!world?.firstPerson.enabled&&ceremony?.phase==='scripture';
 const anchored=!!actor&&!!face&&actor.y<readingTop-8&&actor.y>100;
 const show=current.speakerId!=='narrator'&&innerHeight>580&&(anchored||firstPersonSpeech);
 bubble.hidden=!show;connector.setAttribute('hidden','');bubble.classList.remove('speaker-notice');
 if(show){
  const w=Math.min(innerWidth<700?260:320,innerWidth-28);bubble.style.width=w+'px';
  const top=innerWidth<700?150:194,height=bubble.offsetHeight,bounds={left:14,top,width:innerWidth-28,height:readingTop-top-14};
  const faces=[...(world?.actors.keys()??[])].flatMap(id=>{const rect=world?.speakerFace(id);return rect?[{id,rect}]:[];});
  const movement=firstPersonSpeech?document.querySelector('.ceremony-movement')?.getBoundingClientRect():undefined;
  const controls=movement&&movement.width>0?[{left:movement.left,top:movement.top,width:movement.width,height:movement.height}]:[];
  if(karmaRect.width&&karmaRect.height)controls.push({left:karmaRect.left,top:karmaRect.top,width:karmaRect.width,height:karmaRect.height});
  const placed=anchored&&actor&&face?placeSpeech(actor,{width:w,height},bounds,face,[...faces.filter(f=>f.id!==current.speakerId).map(f=>f.rect),...controls],previousSpeechCard):null;
  const floating=!placed&&firstPersonSpeech?placeSpeakerNotice({width:w,height},bounds,[...faces.map(f=>f.rect),...controls],previousSpeechCard):null;
  const card=placed?.card??floating;
  if(card){
   previousSpeechCard=card;bubble.style.transform=`translate3d(${card.x}px,${card.y}px,0)`;bubble.dataset.actor=current.speakerId;bubble.classList.toggle('speaker-notice',!!floating);
   if(placed){connector.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);connector.querySelector('path')!.setAttribute('d',`M ${placed.from.x} ${placed.from.y} L ${placed.to.x} ${placed.to.y}`);connector.toggleAttribute('hidden',Math.hypot(placed.to.x-placed.from.x,placed.to.y-placed.from.y)<2);}
  }else{bubble.hidden=true;}
 }

 for(const p of world?.portalPoints()??[]){const button=document.querySelector<HTMLElement>(`[data-portal="${p.id}"]`);if(!button)continue;button.hidden=!p.point||p.point.y>innerHeight-12||p.point.y<165;if(p.point){button.style.transform=`translate3d(${Math.max(70,Math.min(innerWidth-70,p.point.x))}px,${Math.min(readingTop-40,p.point.y)}px,0) translate(-50%,-50%)`;}}
 const occupied=[...document.querySelectorAll<HTMLElement>('#speech-bubble,#karma-illustrations,.portal-label,.ceremony-movement,.movement,.story-tools,.explore-tools,#panorama')].flatMap(el=>{const r=el.getBoundingClientRect();return r.width&&r.height?[{left:r.left,top:r.top,width:r.width,height:r.height}]:[];});
 if(world){const top=innerWidth<700?150:120;characterLabels.update(world,{left:14,top,width:innerWidth-28,height:readingTop-top-12},occupied);}
}
if(world)headphoneSpace.bind(()=>world!.audioFrame());
function updateReadingAccess(){
 const verse=$('#verse'),meaning=$('#plain-meaning');
 const compact=innerHeight<=580,overflow=compact||verse.scrollHeight>verse.clientHeight+1||meaning.scrollHeight>meaning.clientHeight+1;
 $('.reading-access').hidden=!overflow;
 $('#verse-expand').textContent=compact?'经文与白话':'展开本句';
 $('#verse-scroll-note').textContent=compact?'可展开完整经文与白话':verse.scrollHeight>verse.clientHeight+1?'向上滑动继续阅读经文':'向上滑动继续阅读白话';
 if(overflow)verse.setAttribute('aria-describedby','verse-scroll-note');else verse.removeAttribute('aria-describedby');
}
const readingObserver=new ResizeObserver(updateReadingAccess);readingObserver.observe($('#verse'));readingObserver.observe($('#plain-meaning'));
$('#verse-expand').onclick=()=>{
 const resume=!!ceremony?.active&&ceremony.running;if(resume)ceremony?.pause();
 show('本句经文','<article class="current-verse-reader"><p id="full-verse"></p><h3>白话讲解</h3><p id="full-meaning"></p></article>');
 panel.classList.add('scripture-panel');panelBody.querySelector('article')!.classList.toggle('large',options.large);
 $('#full-verse').textContent=converter(current.segment.text);$('#full-meaning').textContent=$('#plain-meaning').textContent;
 if(resume)panel.addEventListener('close',()=>{if(ceremony?.active&&!document.hidden)void ceremony.resume();},{once:true});
};
const smallScreen=matchMedia('(max-width:700px)');
const fitMovement=()=>{for(const element of document.querySelectorAll<HTMLDetailsElement>('details.movement,details.ceremony-movement'))element.open=!smallScreen.matches&&innerHeight>580;};
smallScreen.addEventListener('change',fitMovement);addEventListener('resize',fitMovement);fitMovement();
addEventListener('pagehide',()=>{readingObserver.disconnect();smallScreen.removeEventListener('change',fitMovement);removeEventListener('resize',fitMovement);});
$('#story-open').onclick=storyMenu;$('#story-return').onclick=returnStory;$('#sea-observe').onclick=()=>world?.observeSea();
$('#cast').onclick=()=>{show('诸众图谱','');panel.classList.add('cast-panel');mountCastLibrary(panelBody);};
$('#next-chapter').onclick=()=>selectChapter(active.number+1);
$('#previous').onclick=()=>go(current.index-1);$('#next').onclick=advance;$('#contents').onclick=contents;$('#settings').onclick=settings;$('#help').onclick=help;$('#close-panel').onclick=()=>panel.close();
panel.addEventListener('click',e=>{if(e.target===panel){const rect=panel.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)panel.close();}});
$('#sound').onclick=()=>{const enabled=!voice.enabled;voice.setEnabled(enabled);void audio.setEnabled(enabled).catch(()=>toast('环境声音暂未开启，可以稍后再试。'));toast(enabled?(voice.getState().available?'人物配音已开启':'声音已开启，已配音的经句会自动朗读。'):'声音已关闭');};
$('#voice-replay').onclick=()=>{voice.replay();void audio.setEnabled(true).catch(()=>{});};
$('#follow').onclick=()=>{world?.returnToNarration();renderFollow();};$('#dismiss-hint').onclick=()=>$('#hint').classList.add('dismissed');$('#reload').onclick=()=>location.reload();
document.querySelectorAll<HTMLButtonElement>('[data-move]').forEach(button=>button.onclick=()=>world?.move(button.dataset.move!));
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||(e.target instanceof HTMLElement&&e.target.closest('summary')))return;if(world?.firstPerson.enabled&&(ceremony?.phase!=='scripture'||!['Space','PageDown','PageUp'].includes(e.code)))return;if(panel.open||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLSelectElement)return;if((e.code==='Space'||e.code==='Enter')&&(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement))return;const movement:Record<string,string>={ArrowUp:'forward',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right',KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right'};if(movement[e.code]){e.preventDefault();world?.move(movement[e.code]);}else if(e.code==='Space'||e.code==='PageDown'){e.preventDefault();advance();}else if(e.code==='PageUp'){e.preventDefault();go(current.index-1);}});
$('#scene-retry').onclick=()=>world?.retrySceneAssets();
$('#world').addEventListener('webglcontextlost',e=>{e.preventDefault();$('#scene-error').hidden=false;});document.addEventListener('visibilitychange',()=>{audio.visibility(document.hidden);voice.visibility(document.hidden);});
addEventListener('pagehide',()=>{audio.dispose();voice.dispose();world?.dispose();});
render();if(!restartEntry&&current.index>0&&!params.has('句')&&!params.has('章节'))toast('已继续上次阅读');
if(world){
 ceremony=new Ceremony({world,voice,settings,reduced:()=>options.reduced,
  reading:()=>({chapter:active.number,index:current.index,count:chapter.segments.length,text:converter(current.segment.text),speaker:$('#speaker').textContent??'经文'}),
  begin:(restart)=>{if(restart){active=chapters[0];chapter=active.chapter;specs=active.scenes;explanations=active.explanations;portalOrigin=undefined;current=stateAt(chapter,0);}render();},
  next:()=>{const next=nextReading(active.number,current.index,chapter.segments.length);if(!next)return false;if(next.chapter!==active.number){active=chapters.find(c=>c.number===next.chapter)!;chapter=active.chapter;specs=active.scenes;explanations=active.explanations;portalOrigin=undefined;}go(next.index);return true;},
  assembly:()=>world?.setState(stateAt(chapters[0].chapter,0)),
  ambience:(enabled)=>{void audio.setEnabled(enabled).catch(()=>{});},
  foreground:(playing)=>audio.setForegroundPlaying('ceremony',playing),
  backgroundVolume:()=>audio.getState().volume,
 });
 const entry=document.createElement('button');entry.id='enter-ceremony';entry.className='tool';entry.textContent='入席';entry.setAttribute('aria-label','入席自动听法');entry.onclick=event=>ceremony?.enter(event.isTrusted);$('.tools').append(entry);
 const syncPanorama=mountPanorama(app,world,ceremony);
 world.onFrame=()=>{
   if(syncPanorama())overlayPlacementStamp='';
   else{positionOverlays();ceremony?.presence.update();}
   headphoneSpace.update();
 };
 fitMovement();if(restartEntry||params.get('参会')==='1')ceremony.enter();
}
// 供浏览器验收读取稳定状态，不提供开发面板或用户可见调试文案。
Object.assign(window,{__buddhaReview:{getState:()=>({index:current.index,chapter:active.number,chapterId:chapter.id,segmentCount:chapter.segments.length,sceneId:current.sceneId,speakerId:current.speakerId,follow:world?.follow,flight:{active:world?.flight.active,settled:world?.flight.settled,close:world?.flight.close},camera:world?.camera.position.toArray(),calls:world?.renderer.info.render.calls,triangles:world?.renderer.info.render.triangles,crowdCount:world?.crowdCount,assembly:world?.assemblyStats(),crowdPortraits:world?.cachedHeaven?.getObjectByName('assembly')?.userData.portraitSources,audience:world?.audienceStats(),nearParticipants:world?.listenerGroup?.userData.visitors?.children.map((p:any)=>({source:p.userData.source,cell:p.userData.cell,anonymous:p.userData.anonymous,companion:p.userData.companion,support:p.userData.support,position:p.position.toArray()})),speakerScreen:world?.speakerPoint(current.speakerId),halos:[...(world?.actors.keys()??[])].flatMap(id=>{const halo=world?.haloBounds(id);return halo?[{id,...halo}]:[];}),dragons:world?.dragons?.children.length??0,portals:world?.portals.map(p=>p.id),portalOrigin,voice:voice.getState(),ambience:audio.getState(),headphone:headphoneSpace.getState(),ceremony:ceremony?.getState(),firstPerson:world?.firstPerson.enabled,film:{open:false},portalVideos:world?.portals.map(p=>({id:p.id,time:p.video?.currentTime,paused:p.video?.paused,ready:p.video?.readyState})),figures:world?.figureStats(),faces:[...(world?.actors.keys()??[])].flatMap(id=>{const face=world?.speakerFace(id);return face?[{id,...face}]:[];}),sceneBuildMs:world?.sceneBuildMs,backgroundId:world?.backdrop?.uuid,textures:world?.renderer.info.memory.textures,geometries:world?.renderer.info.memory.geometries,staticObjects:world?.backdrop?.userData.staticObjects,prunedObjects:world?.backdrop?.userData.prunedObjects,adaptiveScale:world?.adaptiveScale,artwork:world?.current?.artwork,artReady:world?.sceneArtReady,artFailed:world?.sceneArtFailed,assets:world?.assetStatus(),damping:world?.controls.enableDamping,pixelRatio:world?.renderer.getPixelRatio(),interacting:world?.interacting,bloom:world?.bloom.enabled,maxDistance:world?.controls.maxDistance,emanations:world?.emanations?.stats(),karma:karmaIllustrations.state(),karmaArtwork:world?.karmaArtwork,sea:world?.backdrop?.userData.seaMetrics}),go:(i:number)=>go(i),chapter:(n:number)=>selectChapter(n),view:(a:number,p:number,d:number,target?:[number,number,number])=>{if(params.has('验收'))world?.reviewView(a,p,d,target);}}});
