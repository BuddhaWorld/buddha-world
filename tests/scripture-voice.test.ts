import test from 'node:test';
import assert from 'node:assert/strict';
import {ScriptureVoice,type VoiceManifest} from '../apps/web/src/scripture-voice.ts';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve!:()=>void,reject!:(e:Error)=>void;const promise=new Promise<void>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const selections=['a','b'].map(segmentId=>({chapterId:'dizang-02',segmentId,speakerId:'shakyamuni',text:segmentId==='a'?'善哉！':'吾助汝喜。'}));
const manifest:VoiceManifest={version:1,entries:Object.fromEntries(selections.map(s=>[`${s.chapterId}/${s.segmentId}`,{...s,src:`/voices/shakyamuni/${s.segmentId}.mp3`,durationMs:2000}]))};
class Media{
 src='';volume=1;preload='';paused=true;ended=false;error:{code:number}|null=null;currentTime=0;
 onended:(()=>void)|null=null;onerror:(()=>void)|null=null;
 plays:{src:string;wait:ReturnType<typeof deferred>}[]=[];
 pause(){this.paused=true;}
 load(){this.currentTime=0;this.ended=false;this.error=null;}
 removeAttribute(){this.src='';}
 play(){this.paused=false;const wait=deferred();this.plays.push({src:this.src,wait});return wait.promise;}
}
const setup=(load=async()=>manifest)=>{const media=new Media();const voice=new ScriptureVoice(()=>{},media as unknown as HTMLAudioElement,load,[0,0]);return {media,voice};};
const until=async(check:()=>boolean)=>{for(let i=0;i<30&&!check();i++)await new Promise(r=>setTimeout(r,5));assert(check(),'异步状态未到达');};

test('配音必须主动开启，目录延迟加载只播放当前经句',async()=>{
 let resolve!:(m:VoiceManifest)=>void;
 const {voice,media}=setup(()=>new Promise(r=>resolve=r));
 voice.select(selections[0]);voice.select(selections[1]);assert.equal(media.plays.length,0);
 voice.setEnabled(true);resolve(manifest);await tick();
 assert.equal(media.plays.length,1);assert.equal(media.plays[0].src,'/voices/shakyamuni/b.mp3');voice.dispose();
});
test('快速换句会取消旧播放，旧承诺不能改写新句状态',async()=>{
 const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);
 voice.select(selections[1]);assert.equal(media.plays.length,2);
 media.plays[0].wait.reject(new Error('旧句中止'));media.plays[1].wait.resolve();await tick();
 assert.equal(voice.getState().status,'playing');assert.equal(media.paused,false);
 voice.select(selections[1]);assert.equal(media.plays.length,2);voice.dispose();
});
test('其他人物、旧文本和缺失条目不播放佛陀配音',async()=>{
 const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);
 voice.select({...selections[1],speakerId:'narrator'});assert.equal(media.paused,true);assert.equal(media.src,'');
 voice.select({...selections[1],text:'经文已变'});assert.equal(voice.getState().available,false);
 voice.select({...selections[1],segmentId:'missing'});assert.equal(media.plays.length,1);voice.dispose();
});
test('后台暂停后恢复原句，后台关闭声音后保持静音',async()=>{
 const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);media.plays[0].wait.resolve();await tick();
 media.currentTime=1;voice.visibility(true);assert.equal(media.paused,true);assert.equal(voice.getState().status,'paused');
 voice.visibility(false);assert.equal(media.plays.length,2);assert.equal(media.currentTime,1);
 voice.visibility(true);voice.setEnabled(false);voice.visibility(false);assert.equal(media.plays.length,2);assert.equal(voice.getState().status,'off');voice.dispose();
});
test('已播完的经句不会因切回页面重播，重听会从头播放',async()=>{
 const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);media.plays[0].wait.resolve();await tick();
 media.ended=true;media.onended?.();voice.visibility(true);voice.visibility(false);assert.equal(media.plays.length,1);
 voice.replay();assert.equal(media.plays.length,2);assert.equal(media.currentTime,0);voice.dispose();
});
test('目录加载失败可由用户重试，释放后不再播放',async()=>{
 let attempts=0;const {voice,media}=setup(async()=>{if(++attempts===1)throw new Error('network');return manifest;});
 voice.select(selections[0]);voice.setEnabled(true);await tick();assert.equal(voice.getState().status,'error');
 voice.replay();await tick();assert.equal(media.plays.length,1);
 voice.dispose();media.plays[0].wait.resolve();voice.replay();await tick();assert.equal(media.paused,true);assert.equal(media.plays.length,1);
});
test('旁白和人物使用各自配音，刷新目录不打断正在朗读的同一音频',async()=>{
 const narrator={chapterId:'dizang-01',segmentId:'n',speakerId:'narrator',text:'如是我闻。'};
 const entry={...narrator,src:'/voices/narrator/n.mp3',durationMs:2000};
 const {voice,media}=setup(async()=>({...manifest,entries:{...manifest.entries,'dizang-01/n':entry}}));
 await tick();voice.select(narrator);voice.setEnabled(true);media.plays[0].wait.resolve();await tick();media.currentTime=1.5;
 await voice.refresh();assert.equal(media.plays.length,1);assert.equal(media.currentTime,1.5);assert.equal(voice.getState().status,'playing');
 voice.select(selections[0]);assert.equal(media.plays[1].src,'/voices/shakyamuni/a.mp3');voice.dispose();
});
test('新完成的经句自动接入，修正音频替换旧音频，刷新失败保留可播放条目',async()=>{
 let next:VoiceManifest={version:1,entries:{}};let fail=false;
 const {voice,media}=setup(async()=>{if(fail)throw Error('offline');return next;});
 await tick();voice.select(selections[0]);voice.setEnabled(true);assert.equal(voice.getState().available,false);
 next=manifest;await voice.refresh();assert.equal(media.plays.length,1);media.plays[0].wait.resolve();await tick();
 fail=true;await voice.refresh();assert.equal(voice.getState().status,'playing');assert.equal(media.plays.length,1);
 fail=false;next={...manifest,entries:{...manifest.entries,'dizang-02/a':{...manifest.entries['dizang-02/a'],src:'/voices/shakyamuni/a-corrected.mp3'}}};
 await voice.refresh();assert.equal(media.plays.length,2);assert.equal(media.plays[1].src,'/voices/shakyamuni/a-corrected.mp3');voice.dispose();
});
test('法会暂停保留播放位置，旧播放回调不得恢复声音',async()=>{
 const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);media.currentTime=.8;
 voice.pause();media.plays[0].wait.resolve();await tick();assert.equal(voice.getState().status,'paused');assert.equal(media.paused,true);
 voice.resume();assert.equal(media.currentTime,.8);assert.equal(media.plays.length,2);media.plays[1].wait.resolve();await tick();assert.equal(voice.getState().status,'playing');voice.dispose();
});
test('清晰版默认播放，切换音色处理不截断当前句，重听与下一句应用选择',async()=>{
 const cleanManifest:VoiceManifest={...manifest,entries:Object.fromEntries(Object.entries(manifest.entries).map(([key,e])=>[key,{...e,clean:{src:e.src.replace('.mp3','-clear.mp3'),durationMs:1900}}]))};
 const {voice,media}=setup(async()=>cleanManifest);await tick();voice.select(selections[0]);voice.setEnabled(true);
 assert.equal(media.src,'/voices/shakyamuni/a-clear.mp3');media.plays[0].wait.resolve();await tick();media.currentTime=.7;
 voice.setClarityEnabled(false);await voice.refresh();assert.equal(media.currentTime,.7);assert.equal(media.plays.length,1);assert.equal(media.src,'/voices/shakyamuni/a-clear.mp3');
 voice.replay();assert.equal(media.src,'/voices/shakyamuni/a.mp3');assert.equal(media.currentTime,0);
 voice.setClarityEnabled(true);voice.select(selections[1]);assert.equal(media.src,'/voices/shakyamuni/b-clear.mp3');voice.dispose();
});
test('清晰版缺失或角色与路径不符时仅回退至本句已验证原版',async()=>{
 for(const clean of [undefined,{src:'/voices/narrator/a.mp3',durationMs:2000},{src:'https://example.com/a.mp3',durationMs:2000},{src:'/voices/shakyamuni/a-clear.mp3',durationMs:0}]){
  const {voice,media}=setup(async()=>({...manifest,entries:{...manifest.entries,'dizang-02/a':{...manifest.entries['dizang-02/a'],clean}}}));await tick();voice.select(selections[0]);voice.setEnabled(true);
  assert.equal(media.src,'/voices/shakyamuni/a.mp3');voice.dispose();
 }
});
test('清晰人声偏好可持久保存，禁用存储时仍可播放',async()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');const store=new Map<string,string>();
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>store.get(key)??null,setItem:(key:string,value:string)=>store.set(key,value)}});
  const first=setup();await tick();first.voice.setClarityEnabled(false);first.voice.dispose();
  const second=setup();await tick();assert.equal(second.voice.clarityEnabled,false);second.voice.dispose();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('storage disabled');}});
  const third=setup();await tick();third.voice.setClarityEnabled(true);third.voice.select(selections[0]);third.voice.setEnabled(true);assert.equal(third.media.plays.length,1);third.voice.dispose();
 }finally{if(original)Object.defineProperty(globalThis,'localStorage',original);else Reflect.deleteProperty(globalThis,'localStorage');}
});
test('单次网络失败会重新加载目录并自动播放，不把暂时失败交给法会暂停',async()=>{
 let loads=0;const {voice,media}=setup(async()=>{loads++;return manifest;});await tick();voice.select(selections[0]);voice.setEnabled(true);
 media.error={code:2};media.onerror?.();media.plays[0].wait.reject(new Error('network'));
 assert.equal(voice.getState().status,'loading');await until(()=>media.plays.length===2);assert.equal(loads,2);
 media.plays[1].wait.resolve();await tick();assert.equal(voice.getState().status,'playing');assert.equal(voice.getState().message,'');voice.dispose();
});
test('重试采用最新音频地址，旧错误事件不影响新句',async()=>{
 let current=manifest;const {voice,media}=setup(async()=>current);await tick();voice.select(selections[0]);voice.setEnabled(true);const stale=media.onerror;
 current={...manifest,entries:{...manifest.entries,'dizang-02/a':{...manifest.entries['dizang-02/a'],src:'/voices/shakyamuni/a-new.mp3'}}};
 media.plays[0].wait.reject(Error('old file gone'));await until(()=>media.plays.length===2);assert.equal(media.plays[1].src,'/voices/shakyamuni/a-new.mp3');
 media.plays[1].wait.resolve();await tick();media.error={code:2};stale?.();assert.equal(voice.getState().status,'playing');voice.dispose();
});
test('持续失败最多自动重试两次，手动重听开启新一轮',async()=>{
 const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);
 for(let i=0;i<3;i++){media.plays[i].wait.reject(Error('offline'));if(i<2)await until(()=>media.plays.length===i+2);else await tick();}
 assert.equal(voice.getState().status,'error');assert.equal(media.plays.length,3);voice.replay();assert.equal(media.plays.length,4);media.plays[3].wait.resolve();await tick();assert.equal(voice.getState().status,'playing');voice.dispose();
});
test('等待重试时换句、暂停或关闭，旧句不会自行响起',async()=>{
 for(const action of ['select','pause','off','dispose']){
  const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);media.error={code:2};media.onerror?.();
  if(action==='select')voice.select(selections[1]);else if(action==='pause')voice.pause();else if(action==='off')voice.setEnabled(false);else voice.dispose();
  await new Promise(r=>setTimeout(r,15));assert.equal(media.plays.length,action==='select'?2:1);if(action==='select')assert.equal(media.plays[1].src,'/voices/shakyamuni/b.mp3');voice.dispose();
 }
});
test('恢复期间暂停，迟到的新目录不应重新打开声音',async()=>{
 let resolve!:(value:VoiceManifest)=>void,loads=0;const {voice,media}=setup(()=>++loads===1?Promise.resolve(manifest):new Promise(r=>resolve=r));await tick();voice.select(selections[0]);voice.setEnabled(true);media.plays[0].wait.reject(Error('network'));await until(()=>loads===2);voice.pause();
 resolve({...manifest,entries:{...manifest.entries,'dizang-02/a':{...manifest.entries['dizang-02/a'],src:'/voices/shakyamuni/a-new.mp3'}}});await tick();assert.equal(media.plays.length,1);assert.equal(voice.getState().status,'paused');voice.dispose();
});
test('浏览器要求点击授权时不进行网络重试',async()=>{
 const {voice,media}=setup();await tick();voice.select(selections[0]);voice.setEnabled(true);media.plays[0].wait.reject(Object.assign(Error('gesture'),{name:'NotAllowedError'}));await tick();assert.equal(voice.getState().status,'error');assert.equal(media.plays.length,1);assert.match(voice.getState().message,/点击/);voice.dispose();
});
test('后台期间目录更换音频仍保持静音，回到前台恢复当前句',async()=>{
 let current=manifest;const {voice,media}=setup(async()=>current);await tick();voice.select(selections[0]);voice.setEnabled(true);media.plays[0].wait.resolve();await tick();voice.visibility(true);
 current={...manifest,entries:{...manifest.entries,'dizang-02/a':{...manifest.entries['dizang-02/a'],src:'/voices/shakyamuni/a-new.mp3'}}};await voice.refresh();assert.equal(voice.getState().status,'paused');assert.equal(media.plays.length,1);voice.visibility(false);assert.equal(media.plays.length,2);assert.equal(media.plays[1].src,'/voices/shakyamuni/a-new.mp3');voice.dispose();
});
