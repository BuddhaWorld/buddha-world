import {createHash,timingSafeEqual,randomInt} from 'node:crypto';
const validId=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s);
const digest=s=>createHash('sha256').update(s).digest();
export const PRESENCE_TTL=45000;
/** Ephemeral presence only. No recordings, account names, IPs or listening history. */
export function presenceStore({now=Date.now,ttl=PRESENCE_TTL}={}){
 const people=new Map();let lastNumber=-1;
 const prune=()=>{for(const [id,p]of people){for(const [sid,s]of p.sessions)if(now()-s.seen>ttl)p.sessions.delete(sid);if(!p.sessions.size)people.delete(id);}};
 const view=()=>{prune();return {available:true,localOnly:true,capacity:null,people:[...people.values()].sort((a,b)=>a.seat-b.seat).map(p=>({id:p.id,label:p.label,seat:p.seat,state:[...p.sessions.values()].some(s=>s.state==='listening')?'listening':'paused'}))};};
 function validate(data){if(!data||!validId(data.id)||!validId(data.session)||typeof data.proof!=='string'||!/^[a-f0-9]{64}$/.test(data.proof))throw Error('同听凭证无效，请重新入席。');}
 return {
  view,
  join(data){
   validate(data);prune();let p=people.get(data.id);
   if(!p){const occupied=new Set([...people.values()].map(p=>p.seat));let seat=0;while(occupied.has(seat))seat++;
    const names=new Set([...people.values()].map(p=>p.label));
    let number=randomInt(1000000);
    while(number===lastNumber||names.has('听法人·'+String(number).padStart(6,'0')))number++;
    lastNumber=number;
    p={id:data.id,label:'听法人·'+String(number).padStart(6,'0'),seat,hash:digest(data.proof),sessions:new Map()};people.set(data.id,p);
   }
   if(!timingSafeEqual(p.hash,digest(data.proof)))throw Error('同听凭证不匹配。');
   const session=p.sessions.get(data.session);if(session&&!timingSafeEqual(session.hash,digest(data.proof)))throw Error('同听凭证不匹配。');
   if(!session&&p.sessions.size>=8)throw Error('打开的法会窗口较多，请关闭一些再入席。');
   p.sessions.set(data.session,{hash:digest(data.proof),seen:now(),state:data.state==='listening'?'listening':'paused'});return view();
  },
  leave(data){validate(data);const p=people.get(data.id),session=p?.sessions.get(data.session);if(session){if(!timingSafeEqual(session.hash,digest(data.proof)))throw Error('同听凭证不匹配。');p.sessions.delete(data.session);}return view();},
 };
}
