import {chromium} from '@playwright/test';
import fs from 'node:fs';
const target=process.argv[2];if(!target)throw new Error('请提供试听音频保存路径');
const base=process.env.TEST_URL??'http://127.0.0.1:5173/';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage();await page.goto(base+'voices/ceremony/manifest.json');
 const result=await page.evaluate(async()=>{
  const {HeadphoneSpace}=await import('/src/headphone-space.ts');
  const manifest=await (await fetch('/voices/ceremony/manifest.json')).json();
  const {arrivalSettings}=await import('/src/arrival-crowd.ts');
  const ids=['welcome-a','welcome-b','welcome-c'];
  const duration=2+ids.reduce((sum,id)=>sum+manifest.entries[id].durationMs/1000+.45,0),rate=32000;
  const ctx=new OfflineAudioContext(2,Math.ceil(duration*rate),rate),space=new HeadphoneSpace();
  space.bind(()=>({sceneId:'heaven',position:[0,0,0],forward:[0,0,-1],up:[0,1,0],speakers:{}}));space.setEnabled(true);
  const buffer=async src=>ctx.decodeAudioData(await (await fetch(src)).arrayBuffer());
  const sources=await Promise.all([...ids.map(id=>manifest.entries[id].src),arrivalSettings.clip.src].map(buffer));
  const routes=[];let offset=1;
  for(const [i,id] of ids.entries()){
   const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=sources[i];gain.gain.value=.72;source.connect(gain);
   routes.push(space.createRoute(ctx,gain,ctx.destination,{kind:'welcome',id}));source.start(offset);offset+=source.buffer.duration+.45;
  }
  const crowd=ctx.createBufferSource(),volume=ctx.createGain();crowd.buffer=sources[3];crowd.loop=true;crowd.connect(volume);
  routes.push(space.createRoute(ctx,volume,ctx.destination,{kind:'crowd',id:'arrival'}));
  const cue=1+arrivalSettings.seatingCue.timeSeconds;
  volume.gain.setValueAtTime(0,0);volume.gain.linearRampToValueAtTime(.4,.4);volume.gain.setValueAtTime(.4,cue);
  const curve=new Float32Array(100);for(let i=0;i<curve.length;i++)curve[i]=.4*(1-i/(curve.length-1))**2;
  volume.gain.setValueCurveAtTime(curve,cue,4);crowd.start();crowd.stop(cue+4);
  const output=await ctx.startRendering();routes.forEach(route=>route.dispose());
  const left=output.getChannelData(0),right=output.getChannelData(1),bytes=new Uint8Array(44+output.length*4),view=new DataView(bytes.buffer);
  const text=(at,value)=>{for(let i=0;i<value.length;i++)bytes[at+i]=value.charCodeAt(i);};
  text(0,'RIFF');view.setUint32(4,bytes.length-8,true);text(8,'WAVE');text(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,2,true);view.setUint32(24,rate,true);view.setUint32(28,rate*4,true);view.setUint16(32,4,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,bytes.length-44,true);
  let peak=0,difference=0;
  for(let i=0;i<left.length;i++){peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));difference+=(left[i]-right[i])**2;view.setInt16(44+i*4,Math.round(Math.max(-1,Math.min(1,left[i]))*32767),true);view.setInt16(46+i*4,Math.round(Math.max(-1,Math.min(1,right[i]))*32767),true);}
  let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  return {audio:btoa(binary),duration:output.duration,peak,stereoDifference:Math.sqrt(difference/left.length),seatingCue:cue,sampleRate:rate};
 });
 if(!(result.peak>0&&result.peak<1&&result.stereoDifference>0))throw new Error('试听信号检查未通过');
 fs.writeFileSync(target,Buffer.from(result.audio,'base64'));delete result.audio;
 fs.writeFileSync('work/headphone-space/demo-report.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await browser.close();}
