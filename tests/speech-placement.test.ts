import test from 'node:test';
import assert from 'node:assert/strict';
import {placeSpeech,placeSpeakerNotice} from '../apps/web/src/speech-placement.ts';
const face={left:420,top:260,width:80,height:100},bounds={left:14,top:180,width:972,height:420},size={width:320,height:110};
const overlaps=(a:any,b:any)=>a.left<b.left+b.width&&a.left+a.width>b.left&&a.top<b.top+b.height&&a.top+a.height>b.top;
test('消息框在边界内且不覆盖说话者或另一人物面容',()=>{
 for(const x of[60,460,920]){const f={...face,left:x-40},other={left:660,top:230,width:90,height:140};const p=placeSpeech({x,y:300},size,bounds,f,[other]);assert(p);const r={left:p.card.x,top:p.card.y,...size};assert(r.left>=bounds.left&&r.left+r.width<=bounds.left+bounds.width);assert(r.top>=bounds.top&&r.top+r.height<=bounds.top+bounds.height);assert(!overlaps(r,f));assert(!overlaps(r,other));assert(Math.hypot(p.to.x-p.from.x,p.to.y-p.from.y)<=20.01);}
});
test('细微漂浮不引起消息框左右跳动',()=>{
 const initial=placeSpeech({x:460,y:300},size,bounds,face)!;
 for(let i=0;i<120;i++){const d=Math.sin(i*.11)*.8,p=placeSpeech({x:460+d,y:300+d},size,bounds,{...face,left:face.left+d,top:face.top+d},[],initial.card);assert(p);assert.deepEqual(p.card,initial.card);}
});
test('狭窄区域不足以避开面容时使用底部原文',()=>{assert.equal(placeSpeech({x:150,y:220},{width:260,height:120},{left:10,top:180,width:280,height:130},{left:100,top:180,width:100,height:130}),null);});

test('第一视角场外发言保留带姓名的消息位置，并避让面部和行走控件',()=>{
 const bounds={left:14,top:150,width:362,height:404},size={width:260,height:86},obstacles=[{left:65,top:32,width:260,height:160},{left:14,top:346,width:120,height:83}];
 const p=placeSpeakerNotice(size,bounds,obstacles);assert(p);const card={left:p.x,top:p.y,...size};for(const r of obstacles)assert(!overlaps(card,r));assert(p.y+size.height<=bounds.top+bounds.height);assert.deepEqual(placeSpeakerNotice(size,bounds,obstacles,p),p);
 assert.equal(placeSpeakerNotice(size,{left:14,top:150,width:362,height:20},obstacles),null);
});
