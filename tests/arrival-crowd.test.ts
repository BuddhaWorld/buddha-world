import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ArrivalCrowd,arrivalSettings} from '../apps/web/src/arrival-crowd.ts';

class Gain{gain={value:0,cancelScheduledValues(){},setTargetAtTime(value:number){this.value=value;}};connect(){}disconnect(){}}
class Source{buffer?:{duration:number};loop=false;stopped=false;connect(){}disconnect(){}start(){}stop(){this.stopped=true;}}
class Context{currentTime=0;destination={};sources:Source[]=[];createGain(){return new Gain();}createBufferSource(){const s=new Source();this.sources.push(s);return s;}async decodeAudioData(){return {duration:19.2};}}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
function setup(t:any,fetcher=async()=>new Response(new Uint8Array([1]))){
 let next=0;const frames=new Map<number,()=>void>();const descriptors=['requestAnimationFrame','cancelAnimationFrame'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)] as const);
 Object.defineProperty(globalThis,'requestAnimationFrame',{configurable:true,value:(fn:()=>void)=>{frames.set(++next,fn);return next;}});
 Object.defineProperty(globalThis,'cancelAnimationFrame',{configurable:true,value:(id:number)=>frames.delete(id)});
 t.mock.method(globalThis,'fetch',fetcher);const context=new Context();const crowd=new ArrivalCrowd(()=>.5);
 t.after(()=>{crowd.dispose();for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}});
 return {crowd,context,audioContext:context as unknown as AudioContext,frames,tick:()=>{const tasks=[...frames.values()];frames.clear();for(const task of tasks)task();}};
}
test('人群声跟随实际落座进度递减，坐稳即停止源节点',async t=>{
 const {crowd,context,audioContext,tick}=setup(t);await crowd.start(audioContext);assert(crowd.getState().playing);const initial=crowd.getState().targetGain;
 let progress=0;crowd.beginSeating(()=>progress);progress=.25;tick();const quarter=crowd.getState().targetGain;progress=.5;tick();const half=crowd.getState().targetGain;
 assert(initial>quarter&&quarter>half&&half>0);progress=.2;tick();assert.equal(crowd.getState().targetGain,half,'座席更新不能重新放大人群声');
 progress=1;tick();assert.equal(crowd.getState().stage,'silent');assert.equal(crowd.getState().targetGain,0);assert.equal(context.sources[0].stopped,true);
 await crowd.resume();assert.equal(crowd.getState().playing,false);
 await crowd.start(audioContext);assert.equal(crowd.getState().progress,0);assert.equal(crowd.getState().targetGain,initial);
});
test('暂停保持入场阶段，暂停期间已落座则恢复时不再出声',async t=>{
 const {crowd,context,audioContext,tick}=setup(t);await crowd.start(audioContext);crowd.pause();assert.equal(crowd.getState().playing,false);assert.equal(crowd.getState().targetGain,0);
 await crowd.resume();assert(crowd.getState().playing);let progress=.3;crowd.beginSeating(()=>progress);tick();crowd.pause();progress=1;await crowd.resume();
 assert.equal(crowd.getState().stage,'silent');assert(context.sources.every(s=>s.stopped));
});
test('延迟加载遇到离席或直接听经，旧请求不会重新响起',async t=>{
 let resolve!:(r:Response)=>void;const {crowd,audioContext,frames}=setup(t,()=>new Promise<Response>(r=>{resolve=r;}));
 const opening=crowd.start(audioContext);crowd.stop();resolve(new Response(new Uint8Array([1])));await opening;assert.equal(crowd.getState().playing,false);assert.equal(frames.size,0);
});
test('减少动态时立刻静音；加载失败不阻塞流程并可重试',async t=>{
 let fail=true;const {crowd,audioContext}=setup(t,async()=>new Response(new Uint8Array([1]),{status:fail?404:200}));
 await crowd.start(audioContext);assert.match(crowd.getState().error,/暂未载入/);assert.equal(crowd.getState().playing,false);
 fail=false;await crowd.start(audioContext);assert(crowd.getState().playing);crowd.beginSeating(()=>1);assert.equal(crowd.getState().stage,'silent');await flush();assert.equal(crowd.getState().playing,false);
});
test('人群素材及请坐时间标记绑定当前迎请文件',()=>{
 const bytes=readFileSync('apps/web/public'+arrivalSettings.clip.src);assert.equal(createHash('sha256').update(bytes).digest('hex'),arrivalSettings.clip.sha256);
 const manifest=JSON.parse(readFileSync('apps/web/public/voices/ceremony/manifest.json','utf8'));const cue=arrivalSettings.seatingCue,voice=manifest.entries[cue.stepId];
 assert.equal(voice.sha256,cue.voiceSha256);assert(voice.text.includes(cue.phrase));assert(cue.timeSeconds>0&&cue.timeSeconds<voice.durationMs/1000);
 assert(arrivalSettings.clip.durationSeconds>15&&arrivalSettings.clip.durationSeconds<21);
});
