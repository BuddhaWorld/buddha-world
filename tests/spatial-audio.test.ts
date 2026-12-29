import test from 'node:test';
import assert from 'node:assert/strict';
import {audioAnchor,emittersFor,DEFAULT_AUDIO_FRAME,type AudioFrame} from '../packages/dialogue-runtime/spatial-audio.ts';
import {HeadphoneSpace} from '../apps/web/src/headphone-space.ts';

test('人物保持场景位置；远处人物保留清晰音量，转身不会把声源带到面前',()=>{
 const frame:AudioFrame={...DEFAULT_AUDIO_FRAME,position:[10,0,20],speakers:{buddha:[-60,100,-200]}};
 const anchor=audioAnchor(frame),place={kind:'speaker' as const,id:'buddha'};
 const original=emittersFor(place,frame,anchor)[0];
 assert.deepEqual(original.position,[-6,10,-20]);assert(original.gain>=.82&&original.gain<=1);
 assert.deepEqual(emittersFor(place,{...frame,forward:[0,0,1]},anchor)[0],original);
});
test('旁白与未出场人物贴近前方，转头和跨场景后不沿用旧人物坐标',()=>{
 const frame:AudioFrame={...DEFAULT_AUDIO_FRAME,position:[10,0,20],forward:[1,0,0]};
 const voice=emittersFor({kind:'speaker',id:'narrator'},frame,audioAnchor(frame))[0];
 assert.deepEqual(voice.position,[3.6,0,2]);assert.equal(voice.gain,1);
 assert.deepEqual(emittersFor({kind:'speaker',id:'buddha'},frame,audioAnchor(frame)),[voice]);
});
test('迎请位置固定在入场附近；环绕背景跟随走动但不随转头旋转',()=>{
 const frame={...DEFAULT_AUDIO_FRAME},anchor=audioAnchor(frame),place={kind:'welcome' as const,id:'welcome-a'};
 assert(emittersFor(place,frame,anchor)[0].position[0]<0);
 assert(emittersFor({kind:'welcome',id:'welcome-b'},frame,anchor)[0].position[0]>0);
 assert(emittersFor({kind:'welcome',id:'welcome-c'},frame,anchor)[0].position[2]>0);
 const moved:AudioFrame={...frame,position:[100,0,0],forward:[0,0,1]};
 assert.deepEqual(emittersFor(place,moved,anchor),emittersFor(place,frame,anchor));
 const before=emittersFor({kind:'crowd',id:'arrival'},frame,anchor),after=emittersFor({kind:'crowd',id:'arrival'},moved,anchor);
 assert.equal(before.length,4);assert.equal(new Set(before.map(e=>e.position[0]>0)).size,2);assert.equal(new Set(before.map(e=>e.position[2]>0)).size,2);
 after.forEach((emitter,i)=>assert.deepEqual(emitter.position,[before[i].position[0]+10,before[i].position[1],before[i].position[2]]));
});
class Param{value=0;cancelScheduledValues(){}setValueAtTime(v:number){this.value=v;}setTargetAtTime(v:number){this.value=v;}}
class Node{edges=new Set<Node>();connect(node:Node){this.edges.add(node);return node;}disconnect(node?:Node){if(node)this.edges.delete(node);else this.edges.clear();}}
class Gain extends Node{gain=new Param();}
class Panner extends Node{positionX=new Param();positionY=new Param();positionZ=new Param();panningModel='equalpower';}
class Context{
 currentTime=0;state='running';destination=new Node();
 listener=Object.fromEntries(['position','forward','up'].flatMap(prefix=>['X','Y','Z'].map(axis=>[prefix+axis,new Param()])));
 createGain(){return new Gain();}createPanner(){return new Panner();}
}
test('开关切回原始立体声，不重播；释放仅移除自己的连接',()=>{
 const space=new HeadphoneSpace(),ctx=new Context(),input=new Node(),other=new Node();input.connect(other);
 const route=space.createRoute(ctx as any,input as any,ctx.destination as any,{kind:'speaker',id:'narrator'});
 assert.equal(route.getState().panning,'HRTF');assert.equal(route.getState().dryGain,0);
 space.setEnabled(false);assert.equal(route.getState().dryGain,1);assert.equal(route.getState().spatialGain,0);
 space.setEnabled(true);assert.equal(route.getState().spatialGain,1);
 route.dispose();route.dispose();assert.deepEqual([...input.edges],[other]);assert.equal(space.getState().routes.length,0);
});
test('缺少空间音效能力时保留普通声音，不残留半套音频图',()=>{
 const space=new HeadphoneSpace(),ctx=new Context(),input=new Node();(ctx as any).createPanner=undefined;
 const route=space.createRoute(ctx as any,input as any,ctx.destination as any,{kind:'speaker',id:'narrator'});
 assert.equal(route.supported,false);assert.deepEqual([...input.edges],[ctx.destination]);
 space.setEnabled(false);space.setEnabled(true);assert.deepEqual([...input.edges],[ctx.destination]);route.dispose();assert.equal(input.edges.size,0);
});
test('场景切换重新设定环境锚点，关闭期间走动再打开仍采用最新视点',()=>{
 const space=new HeadphoneSpace(),ctx=new Context(),input=new Node();let frame:AudioFrame={...DEFAULT_AUDIO_FRAME};space.bind(()=>frame);
 const route=space.createRoute(ctx as any,input as any,ctx.destination as any,{kind:'welcome',id:'welcome-a'});
 const first=route.getState().positions[0];space.setEnabled(false);
 frame={...frame,sceneId:'sea',position:[100,0,0],forward:[1,0,0]};space.setEnabled(true);
 assert.notDeepEqual(route.getState().positions[0],first);assert.deepEqual(space.getState().listener.position,[10,0,0]);assert.equal(ctx.listener.forwardX.value,1);
 route.setActive(false);assert.equal(space.getState().routes[0].active,false);route.dispose();
});
