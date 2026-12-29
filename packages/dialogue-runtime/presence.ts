export type Listener={id:string;label:string;seat:number;state:'listening'|'paused'};
export type PresenceSnapshot={available:boolean;localOnly:boolean;capacity:null;people:Listener[]};
export const MAX_VISIBLE_LISTENERS=63;
export const listeningDais={steps:18,rise:.20,tread:.31,halfWidth:15.9,halfDepth:8.65,z:25};
export const daisHeight=listeningDais.steps*listeningDais.rise;
export function randomCompanionCount(random:()=>number=Math.random){return 1+Math.min(9,Math.max(0,Math.floor(random()*10)));}
/** Allocate once on entry. Four digits keep local names separate from live seat IDs. */
export function drawCompanionLabels(count:number,previous:readonly string[]=[],random=Math.random){
 const used=new Set(previous);
 return Array.from({length:count},()=>{
  let number=1000+Math.floor(random()*9000);
  while(used.has('同听道友·'+number))number=number===9999?1000:number+1;
  const label='同听道友·'+number;
  used.add(label);
  return label;
 });
}
/** Global online identities; only their local illustration is bounded. */
export function visibleListeners(people:Listener[],self:string,companions:number,limit=MAX_VISIBLE_LISTENERS){
 return people.filter(p=>p.id!==self).sort((a,b)=>a.seat-b.seat||a.id.localeCompare(b.id)).slice(0,Math.max(0,limit-companions));
}
/** Display slots, not service seat numbers. Slot zero is the viewer's cushion. */
export function listenerPosition(slot:number,environment='heaven'):[number,number,number]{
 if(slot===0)return environment==='heaven'?[0,daisHeight,23]:[0,environment==='sea'?5.35:environment==='hell'?.1:.02,environment==='hell'?17:11];
 const i=slot-1,side=i%2?1:-1;
 if(environment!=='heaven'){
  const lane=Math.floor(i/2)%3,row=Math.floor(i/6);
  return [side*(3.6+lane*1.7),environment==='sea'?5.35:environment==='hell'?.1:.02,(environment==='hell'?8:5.6)+row*2.1];
 }
 if(i<10)return [side*(3.15+(Math.floor(i/2)%2)*.12),0,4.5+Math.floor(i/2)*2.2];
 if(i<34){const n=i-10;return [[-9.1,-6.5,-3.9,-1.3,1.3,3.9,6.5,9.1][n%8],n<8?0:daisHeight,[15.85,24.6,27][Math.floor(n/8)]];}
 const n=i-34,pair=Math.floor((n%10)/2);return [(n%2?1:-1)*(8.5+pair*3),5+Math.floor(n/10)*3.6,10-pair*2];
}
