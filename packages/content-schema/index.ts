export type Vector = [number, number, number];
export type Speaker = 'narrator'|'shakyamuni'|'manjushri'|'elder'|'lion-buddha'|'brahmin'|'flower-buddha'|'wudu';
export interface Segment {id:string;sentenceId:string;paragraphId:string;start:number;end:number;sourceLocation:{startLine:string;endLine:string};text:string;speakerId:string;sectionId:string;sceneId:string;eventId:string;cameraId:string;speakerLabel?:string;quotedRole?:string;speechContext?:string;}
export interface Section {id:string;name:string;sceneId:string;past:boolean;startIndex:number;endIndex:number;}
export interface Actor {id:string;kind:string;position:Vector;rotation?:number;scale?:number;assetId:string;}
export interface SceneSpec {id:string;name:string;environment:string;artwork?:string;description?:string;artistic?:string;actors:Actor[];cameras:Record<string,{position:Vector;target:Vector}>;}
export interface Chapter {id:string;title:string;chapter:string;segments:Segment[];sections:Section[];events?:{id:string;radiance:number}[];}
