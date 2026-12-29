import test from 'node:test';
import assert from 'node:assert/strict';
import {displayRatio,nextScale} from '../packages/scene-runtime/display-quality.ts';

test('细致模式按窗口比例渲染，慢帧保持清晰，较大窗口保留原尺寸',()=>{
 for(const [w,h,expectedWidth,expectedHeight] of [[1600,900,2560,1440],[1440,900,2560,1600],[390,844,1182,2560],[3840,2160,3840,2160]]){
  for(const scale of [1,.85,.7]){
   const ratio=displayRatio(w,h,true,scale);
   assert.deepEqual([Math.floor(w*ratio),Math.floor(h*ratio)],[expectedWidth,expectedHeight]);
  }
 }
 for(let width=320;width<=2560;width++)assert.equal(Math.floor(width*displayRatio(width,320,true,1)),2560);
});
test('持续卡顿降低光效，负载恢复后回升，轻盈模式保留分辨率下限',()=>{
 const slow=Array(45).fill(35),fast=Array(45).fill(16);
 let scale=nextScale(1,slow);assert.equal(scale,.85);
 scale=nextScale(scale,slow);assert.equal(scale,.7);
 assert.equal(displayRatio(1280,720,false,scale),.8);
 assert.equal(nextScale(scale,[...slow.slice(0,6),...fast.slice(6)]),scale);
 assert.equal(nextScale(nextScale(scale,fast),fast),1);
});
