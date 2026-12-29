import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {presenceStore,PRESENCE_TTL} from '../scripts/presence-store.mjs';
import {drawCompanionLabels,listenerPosition,visibleListeners,randomCompanionCount,MAX_VISIBLE_LISTENERS} from '../packages/dialogue-runtime/presence.ts';
const person=()=>({id:randomUUID(),session:randomUUID(),proof:randomBytes(32).toString('hex'),state:'listening'});
test('同听编号与座席全局一致，同浏览器多窗口只计一人',()=>{
 const store=presenceStore(),a=person(),b=person();store.join(a);const snapshot=store.join(b);assert.equal(snapshot.people.length,2);assert.notEqual(snapshot.people[0].seat,snapshot.people[1].seat);assert.notEqual(snapshot.people[0].label,snapshot.people[1].label);
 const tab={...a,session:randomUUID(),state:'paused'};assert.equal(store.join(tab).people.length,2);assert.equal(store.view().people.find(p=>p.id===a.id).state,'listening');
 assert.equal(store.leave(a).people.length,2);assert.equal(store.view().people.find(p=>p.id===a.id).state,'paused');assert.equal(store.leave(tab).people.length,1);
 assert.equal(JSON.stringify(store.view()).includes(b.proof),false);
});
test('离开释放座席，断线心跳过期清除，错误凭证不能冒充或移除',()=>{
 let clock=0;const store=presenceStore({now:()=>clock}),a=person(),b=person();store.join(a);store.join(b);
 assert.throws(()=>store.join({...a,session:randomUUID(),proof:'0'.repeat(64)}),/凭证/);assert.throws(()=>store.leave({...a,proof:'0'.repeat(64)}),/凭证/);
 store.leave(a);const c=person(),joined=store.join(c);assert.equal(joined.people.find(p=>p.id===c.id).seat,0);
 clock=PRESENCE_TTL-1;store.join(b);clock=PRESENCE_TTL+1;assert.deepEqual(store.view().people.map(p=>p.id),[b.id]);clock+=PRESENCE_TTL;assert.deepEqual(store.view().people,[]);
});
test('真实同听人数超过六十三仍计数，画面包含陪伴会众最多六十三位',()=>{
 const store=presenceStore();for(let i=0;i<150;i++)store.join(person());const data=store.view();assert.equal(data.people.length,150);assert.equal(data.capacity,null);assert.equal(new Set(data.people.map(p=>p.seat)).size,150);
 for(const companions of[1,5,10]){const visible=visibleListeners(data.people,data.people[90].id,companions);assert.equal(visible.length+companions,MAX_VISIBLE_LISTENERS);assert(!visible.some(p=>p.id===data.people[90].id));assert.deepEqual(visible,visibleListeners([...data.people].reverse(),data.people[90].id,companions));}
});
test('天宫席位在佛前且不重叠，后排空中莲座，故事留出中央讲述通道',()=>{
 const positions=Array.from({length:64},(_,i)=>listenerPosition(i));assert.equal(new Set(positions.map(p=>p.join(','))).size,64);
 for(const[x,y,z]of positions){assert(z>-7&&z<32);assert(y>=0&&y<16);assert(Math.abs(x)<22);}
 assert(positions.slice(35).every(p=>p[1]>0));assert(positions.slice(1,11).every(p=>p[1]===0&&Math.abs(p[0])>3));
 for(const environment of['home','courtyard','temple','sea','hell'])for(let i=1;i<=20;i++){const[x,y,z]=listenerPosition(i,environment);assert(Math.abs(x)>=3.6&&Math.abs(x)<=7);assert(z>5&&z<16);assert.equal(y,environment==='sea'?5.35:environment==='hell'?.1:.02);}
});
test('陪伴人数每次重新抽取一至十位，所有十种数量都可到达',()=>{
 assert.deepEqual(Array.from({length:10},(_,i)=>randomCompanionCount(()=>(i+.1)/10)),[1,2,3,4,5,6,7,8,9,10]);assert.equal(randomCompanionCount(()=>0),1);assert.equal(randomCompanionCount(()=>.999999),10);
});
test('同听道友头顶的临时编号不重号，重新入席避开上一轮，碰撞时顺延',()=>{
 const first=drawCompanionLabels(10,[],()=>.99999);
 const next=drawCompanionLabels(10,first,()=>.99999);
 assert.equal(new Set([...first,...next]).size,20);
 assert([...first,...next].every(label=>/^同听道友·\d{4}$/.test(label)));
 assert.deepEqual(first.slice(0,2),['同听道友·9999','同听道友·1000']);
});
test('在线道友的临时编号在心跳和多窗口间共享，完全离席后重抽',()=>{
 const store=presenceStore(),a=person(),tab={...a,session:randomUUID()};
 const initial=store.join(a).people[0].label;
 assert.equal(store.join(tab).people[0].label,initial);
 assert.equal(store.leave(a).people[0].label,initial);
 assert.equal(store.join({...tab,state:'paused'}).people[0].label,initial);
 store.leave(tab);
 assert.notEqual(store.join(a).people[0].label,initial);
});
