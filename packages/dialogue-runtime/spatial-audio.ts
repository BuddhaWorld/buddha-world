export type Vec3=[number,number,number];
export type AudioFrame={sceneId:string;position:Vec3;forward:Vec3;up:Vec3;speakers:Record<string,Vec3>};
export type Placement={kind:'speaker'|'welcome'|'ritual'|'ambient'|'crowd';id:string};
export type AudioAnchor={sceneId:string;position:Vec3;forward:Vec3;right:Vec3};
export type Emitter={position:Vec3;gain:number;channel?:number;delay?:number};
export const AUDIO_SCALE=.1;
export const DEFAULT_AUDIO_FRAME:AudioFrame={sceneId:'default',position:[0,0,0],forward:[0,0,-1],up:[0,1,0],speakers:{}};
export function meters(v:Vec3):Vec3{return v.map(n=>n*AUDIO_SCALE) as Vec3;}
function normalized(v:Vec3):Vec3{const length=Math.hypot(...v);return length>1e-6?v.map(n=>n/length) as Vec3:[0,0,-1];}
export function audioAnchor(frame:AudioFrame):AudioAnchor{
 const forward=normalized([frame.forward[0],0,frame.forward[2]]);
 return {sceneId:frame.sceneId,position:meters(frame.position),forward,right:[-forward[2],0,forward[0]]};
}
function offset(origin:Vec3,anchor:AudioAnchor,right:number,up:number,front:number):Vec3{
 return [origin[0]+anchor.right[0]*right+anchor.forward[0]*front,origin[1]+up,origin[2]+anchor.right[2]*right+anchor.forward[2]*front];
}
/** Positions are in metres. Wide environments follow translation, never camera yaw. */
export function emittersFor(place:Placement,frame:AudioFrame,anchor:AudioAnchor):Emitter[]{
 const listener=meters(frame.position);
 if(place.kind==='speaker'){
  const actor=frame.speakers[place.id];
  const position:Vec3=actor?meters(actor):listener.map((n,i)=>n+frame.forward[i]*2.6) as Vec3;
  const distance=Math.hypot(...position.map((n,i)=>n-listener[i]));
  return [{position,gain:actor?.82+.18/(1+distance*.08):1}];
 }
 if(place.kind==='welcome'){
  const locations:Record<string,Vec3>={'welcome-a':[-2.4,.15,3],'welcome-b':[2.8,.25,2.2],'welcome-c':[-1.8,.1,-2.8]};
  return [{position:offset(anchor.position,anchor,...(locations[place.id]??[0,0,3])),gain:1}];
 }
 if(place.kind==='ritual')return [{position:offset(listener,anchor,0,.35,4),gain:1}];
 const crowd=place.kind==='crowd';
 // Fixed, distinct azimuths and short decorrelation delays keep a stereo bed broad.
 const shift=[...place.id].reduce((sum,c)=>sum+c.charCodeAt(0),0)%2===0?1:-1;
 const positions:Vec3[]=crowd?[[-4,0,4],[4,.2,4],[-4,.1,-4],[4,0,-4]]:[[-4*shift,1.8,5],[4*shift,2.8,-4]];
 return positions.map((p,i)=>({position:offset(listener,anchor,...p),gain:1/positions.length,channel:i%2,delay:crowd?[0,.071,.137,.211][i]:[0,.089][i]}));
}
