export type Point={x:number;y:number};
export type Rect={left:number;top:number;width:number;height:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(Math.max(a,b),n));
const padded=(r:Rect,pad:number):Rect=>({left:r.left-pad,top:r.top-pad,width:r.width+pad*2,height:r.height+pad*2});
const overlaps=(a:Rect,b:Rect)=>a.left<b.left+b.width&&a.left+a.width>b.left&&a.top<b.top+b.height&&a.top+a.height>b.top;

/** A named message remains readable when the first-person speaker is off screen. */
export function placeSpeakerNotice(size:{width:number;height:number},bounds:Rect,obstacles:Rect[],previous?:Point){
 const {width:w,height:h}=size;if(w>bounds.width||h>bounds.height)return null;
 const blocked=obstacles.map(r=>padded(r,10));
 const xs=[bounds.left,bounds.left+bounds.width-w],ys=[bounds.top+bounds.height-h,bounds.top];
 for(const r of blocked){xs.push(r.left-w-8,r.left+r.width+8);ys.push(r.top-h-8,r.top+r.height+8);}
 const valid=(p:Point)=>p.x>=bounds.left&&p.x+w<=bounds.left+bounds.width&&p.y>=bounds.top&&p.y+h<=bounds.top+bounds.height&&!blocked.some(r=>overlaps({left:p.x,top:p.y,width:w,height:h},r));
 if(previous&&valid(previous))return previous;
 const candidates:Point[]=[];
 for(const x of new Set(xs.map(n=>clamp(n,bounds.left,bounds.left+bounds.width-w))))for(const y of new Set(ys.map(n=>clamp(n,bounds.top,bounds.top+bounds.height-h)))){const p={x,y};if(valid(p))candidates.push(p);}
 return candidates.sort((a,b)=>b.y-a.y||a.x-b.x)[0]??null;
}

// First intersection of a line segment with a rectangle, including its border.
function entryTime(from:Point,to:Point,rect:Rect){
 let first=0,last=1;
 for(const [start,delta,min,max] of [[from.x,to.x-from.x,rect.left,rect.left+rect.width],[from.y,to.y-from.y,rect.top,rect.top+rect.height]]){
  if(Math.abs(delta)<.001){if(start<min||start>max)return null;continue;}
  const a=(min-start)/delta,b=(max-start)/delta;
  first=Math.max(first,Math.min(a,b));last=Math.min(last,Math.max(a,b));
  if(first>last)return null;
 }
 return first;
}

// Keep the whole card clear of faces; only a short tail points towards the speaker.
export function placeSpeech(anchor:Point,size:{width:number;height:number},bounds:Rect,speakerFace:Rect,otherFaces:Rect[]=[],previous?:Point){
 const {width:w,height:h}=size;
 if(w>bounds.width||h>bounds.height)return null;
 const faces=[speakerFace,...otherFaces].map(r=>padded(r,10)),face=faces[0],gap=20;
 const xs=[face.left+face.width+gap,face.left-w-gap,anchor.x-w/2,bounds.left,bounds.left+bounds.width-w];
 const ys=[anchor.y-h*.65,face.top-h-gap,face.top+face.height+gap,bounds.top,bounds.top+bounds.height-h];
 for(const r of faces){xs.push(r.left-w-gap,r.left+r.width+gap);ys.push(r.top-h-gap,r.top+r.height+gap);}
 const candidates:Point[]=[];
 for(const x of new Set(xs.map(n=>clamp(n,bounds.left,bounds.left+bounds.width-w))))for(const y of new Set(ys.map(n=>clamp(n,bounds.top,bounds.top+bounds.height-h)))){
  if(!faces.some(r=>overlaps({left:x,top:y,width:w,height:h},r)))candidates.push({x,y});
 }
 // If there is no safe space, the full text remains in the bottom reading panel.
 if(!candidates.length)return null;
 const score=(r:Point)=>{
  const distance=Math.hypot(Math.max(r.x-anchor.x,0,anchor.x-r.x-w),Math.max(r.y-anchor.y,0,anchor.y-r.y-h));
  const beside=r.x>=face.left+face.width||r.x+w<=face.left;
  const clearance=Math.hypot(Math.max(r.x-face.left-face.width,0,face.left-r.x-w),Math.max(r.y-face.top-face.height,0,face.top-r.y-h));
  // Prefer a side position over covering the body; break symmetric ties consistently.
  return distance+.04*Math.abs(r.y+h*.65-anchor.y)+(beside?0:r.y>=face.top+face.height?90:60)+(r.x+w<=face.left?1:0)+(clearance<14?30:0);
 };
 candidates.sort((a,b)=>score(a)-score(b));
 // Small camera/character movements must not flip between equally good sides.
 const keep=previous&&previous.x>=bounds.left&&previous.y>=bounds.top&&previous.x+w<=bounds.left+bounds.width&&previous.y+h<=bounds.top+bounds.height&&!faces.some(r=>overlaps({left:previous.x,top:previous.y,width:w,height:h},r))&&score(previous)<score(candidates[0])+80;
 const card=keep?previous!:candidates[0];
 const from={x:clamp(anchor.x,card.x+12,card.x+w-12),y:clamp(anchor.y,card.y+10,card.y+h-10)};
 if(anchor.x<card.x)from.x=card.x;else if(anchor.x>card.x+w)from.x=card.x+w;
 else if(anchor.y<card.y)from.y=card.y;else from.y=card.y+h;
 const distance=Math.hypot(anchor.x-from.x,anchor.y-from.y);
 let length=Math.min(20,distance);
 for(const r of faces){const entry=entryTime(from,anchor,r);if(entry!==null)length=Math.min(length,Math.max(0,entry*distance-3));}
 const scale=distance?length/distance:0,to={x:from.x+(anchor.x-from.x)*scale,y:from.y+(anchor.y-from.y)*scale};
 return {card,from,to};
}
