import type {Chapter,SceneSpec} from '../../../packages/content-schema/index.ts';
export type ChapterBundle={number:number;chapter:Chapter;scenes:SceneSpec[];explanations:{entries:Record<string,string>}};
const scriptures=import.meta.glob('../../../content/sutras/dizang-jing/chapters/*/scripture.json',{eager:true,import:'default'});
const events=import.meta.glob('../../../content/sutras/dizang-jing/chapters/*/events.json',{eager:true,import:'default'});
const scenes=import.meta.glob('../../../content/sutras/dizang-jing/chapters/*/scenes.json',{eager:true,import:'default'});
const explanations=import.meta.glob('../../../content/sutras/dizang-jing/chapters/*/explanations.json',{eager:true,import:'default'});
export const chapters:ChapterBundle[]=Object.entries(scriptures).flatMap(([path,data])=>{
 const base=path.replace('scripture.json',''),number=Number(path.match(/chapters\/(\d+)/)?.[1]);
 if(!scenes[base+'scenes.json']||!explanations[base+'explanations.json']||!events[base+'events.json'])return [];
 return [{number,chapter:{...(data as Chapter),events:events[base+'events.json'] as Chapter['events']},scenes:scenes[base+'scenes.json'] as SceneSpec[],explanations:explanations[base+'explanations.json'] as ChapterBundle['explanations']}];
}).sort((a,b)=>a.number-b.number);
export const allScenes=chapters.flatMap(c=>c.scenes);
