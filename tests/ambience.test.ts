import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Ambience,sacredSounds} from '../apps/web/src/audio.ts';

class Parameter{
 value=0;
 cancelScheduledValues(){} cancelAndHoldAtTime(){}
 setValueAtTime(value:number){this.value=value;}
 setTargetAtTime(value:number){this.value=value;}
 linearRampToValueAtTime(value:number){this.value=value;}
}
class Gain{gain=new Parameter();connect(){}disconnect(){}}
class Source{buffer?:{duration:number};onended?:()=>void;connect(){}disconnect(){}start(){}stop(){this.onended?.();}}
class Context{
 state='suspended';currentTime=0;destination={};
 createGain(){return new Gain();}createBufferSource(){return new Source();}
 async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
 async decodeAudioData(){return {duration:30};}
}
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
function setup(t:any,fetcher=async()=>new Response(new Uint8Array([1]))){
 const original=Object.getOwnPropertyDescriptor(globalThis,'AudioContext');
 Object.defineProperty(globalThis,'AudioContext',{value:Context,configurable:true});
 t.mock.method(globalThis,'fetch',fetcher);
 const audio=new Ambience();
 t.after(()=>{audio.dispose();if(original)Object.defineProperty(globalThis,'AudioContext',original);else Reflect.deleteProperty(globalThis,'AudioContext');});
 return audio;
}

test('每种经文音声都有独立、完整、可校验的音频',()=>{
 const manifest=JSON.parse(readFileSync('apps/web/public/soundscapes/manifest.json','utf8'));
 assert.equal(sacredSounds.length,16);assert.equal(new Set(sacredSounds.map(s=>s.sha256)).size,16);
 const chapter=JSON.parse(readFileSync(manifest.source.file,'utf8'));
 assert(manifest.source.segmentIds.every((id:string)=>chapter.segments.some((s:any)=>s.id===id)));
 assert.deepEqual(sacredSounds.map(s=>s.name),['檀波罗蜜音','尸波罗蜜音','羼提波罗蜜音','毘离耶波罗蜜音','禅波罗蜜音','般若波罗蜜音','慈悲音','喜舍音','解脱音','无漏音','智慧音','大智慧音','师子吼音','大师子吼音','云雷音','大云雷音']);
 for(const clip of [...manifest.tracks,manifest.bed]){
  const bytes=readFileSync('apps/web/public'+clip.src);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),clip.sha256);
  assert(clip.durationSeconds>=30&&bytes.length>100000);
 }
});

test('配音与共诵分别压低背景，一方结束不会覆盖另一方',async t=>{
 const audio=setup(t);assert.equal(audio.getState().context,'uninitialized');await audio.setEnabled(true);
 const full=audio.getState().targetGain;audio.setVoicePlaying(true);audio.setForegroundPlaying('ceremony',true);
 assert(audio.getState().targetGain<full*.4);audio.setVoicePlaying(false);assert.equal(audio.getState().ducked,true);
 audio.setForegroundPlaying('ceremony',false);assert.equal(audio.getState().targetGain,full);
 audio.setVolume(0);assert.equal(audio.getState().targetGain,0);
});

test('加载中关闭，延迟返回的音频不会突然播放',async t=>{
 const responses:Array<()=>void>=[];
 const audio=setup(t,()=>new Promise<Response>(resolve=>responses.push(()=>resolve(new Response(new Uint8Array([1]))))));
 const opening=audio.setEnabled(true);await flush();assert.equal(responses.length,2);await audio.setEnabled(false);
 responses.forEach(resolve=>resolve());await opening;assert.deepEqual(audio.getState().active,[]);assert.equal(audio.getState().scheduled,0);
});

test('快速切换试听只播放最后选择，结束恢复原开关且缓存有界',async t=>{
 const audio=setup(t);const first=audio.preview('lion'),second=audio.preview('thunder');await Promise.all([first,second]);
 assert.deepEqual(audio.getState().active,['thunder']);assert.equal(audio.getState().scheduled,0);
 for(const clip of sacredSounds)await audio.preview(clip.id);
 assert(audio.getState().cached<=4);audio.stopPreview();await flush();assert.equal(audio.getState().enabled,false);
 await audio.setEnabled(true);await audio.preview('compassion');audio.stopPreview();await flush();assert.equal(audio.getState().enabled,true);assert.equal(audio.getState().active.length,2);
});

test('隐藏页面停止调度，返回恢复；重复同句不重启音声',async t=>{
 const audio=setup(t);await audio.setEnabled(true);audio.setPassage('师子吼音、大师子吼音、云雷音、大云雷音。');await flush();
 assert(audio.getState().active.includes('lion'));const before=audio.getState().active;audio.setPassage('师子吼音、大师子吼音、云雷音、大云雷音。');assert.deepEqual(audio.getState().active,before);
 audio.visibility(true);assert.equal(audio.getState().context,'suspended');assert.equal(audio.getState().scheduled,0);assert.deepEqual(audio.getState().active,[]);
 audio.visibility(false);await flush();assert.equal(audio.getState().context,'running');assert.equal(audio.getState().active.length,2);
});

test('音频缺失有明确状态，停止半套背景并可再次开启',async t=>{
 let fail=true;const audio=setup(t,async()=>new Response(new Uint8Array([1]),{status:fail?404:200}));
 await assert.rejects(audio.setEnabled(true),/背景音暂未加载/);assert.equal(audio.getState().scheduled,0);assert.deepEqual(audio.getState().active,[]);
 fail=false;await audio.setEnabled(true);assert.equal(audio.getState().error,'');assert.equal(audio.getState().active.length,2);
});

test('主题自动流转，关闭后旧计时器不能再创建声音',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const audio=setup(t);await audio.setEnabled(true);
 assert(audio.getState().active.includes('giving'));t.mock.timers.tick(26000);await flush();
 assert(audio.getState().active.includes('discipline'));assert.equal(audio.getState().scheduled,2);
 await audio.setEnabled(false);t.mock.timers.tick(120000);await flush();assert.deepEqual(audio.getState().active,[]);assert.equal(audio.getState().scheduled,0);
});
