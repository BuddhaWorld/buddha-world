import type {Chapter, Segment, Section} from '../content-schema/index.ts';
import {emanationPhase} from './scene-presentation.ts';
export const SAVE_KEY = 'buddha-world:reading:v1';
export function resolveIndex(value:unknown, length:number):number {
  const number=typeof value==='number'?value:Number(value);
  return Number.isFinite(number)?Math.max(0,Math.min(length-1,Math.trunc(number))):0;
}
export function stateAt(chapter:Chapter,value:unknown){
  const index=resolveIndex(value,chapter.segments.length);
  const segment:Segment=chapter.segments[index];
  const section:Section=chapter.sections.find(s=>s.id===segment.sectionId)!;
  return {index,segment,segmentId:segment.id,emanations:emanationPhase(segment.sceneId,index),section,sceneId:segment.sceneId,speakerId:segment.speakerId,cameraId:segment.cameraId,eventId:segment.eventId,radiance:chapter.events?.find(e=>e.id===segment.eventId)?.radiance??0.25,past:section.past};
}
export function restoreIndex(chapter:Chapter,raw:string|null){
  try {const save=JSON.parse(raw??'null'); return save?.chapterId===chapter.id?Math.max(0,chapter.segments.findIndex(s=>s.id===save.segmentId)):0;}catch{return 0;}
}
export function saveProgress(chapter:Chapter,index:number){return JSON.stringify({chapterId:chapter.id,segmentId:stateAt(chapter,index).segment.id});}
