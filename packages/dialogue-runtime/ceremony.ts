export type RitualPiece = {id:string;title:string;text:string;repetitions:number};
export type RitualStep = {id:string;title:string;text:string;round:number;rounds:number};

/** Ritual text is intentionally separate from the immutable sutra segments. */
export function ritualSteps(pieces:RitualPiece[],closing=false):RitualStep[]{
  return pieces.filter(p=>closing?p.id==='dedication':p.id==='opening').flatMap(p=>
    Array.from({length:p.repetitions},(_,i)=>({id:p.id,title:p.title,text:p.text,round:i+1,rounds:p.repetitions})));
}
export function nextReading(chapter:number,index:number,length:number,chapterCount=13){
  if(index+1<length)return {chapter,index:index+1};
  if(chapter<chapterCount)return {chapter:chapter+1,index:0};
  return null;
}
export function isSilentText(text:string){return !/[\p{L}\p{N}]/u.test(text);}
