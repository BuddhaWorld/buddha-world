import karma from '../../content/art-reference/chapter-three-karma.json' with {type:'json'};
export type EmanationPhase = 'gather'|'unite'|'none';
export const karmaCases=karma.cases;
export function karmaForSegment(id:string){return karmaCases.filter(c=>c.segments.includes(id));}
export function emanationPhase(sceneId:string,index:number):EmanationPhase{
  if(sceneId!=='ch02-heaven')return 'none';
  return index<8?'gather':index===8?'unite':'none';
}
