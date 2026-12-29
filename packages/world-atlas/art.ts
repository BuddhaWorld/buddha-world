import direction from '../../content/world-atlas/art-direction.json';
export type ArtHotspot={id:string;x:number;y:number};
export type WorldArt={image:string;name:string;description:string;hotspots?:ArtHotspot[];canonical?:string[];artistic?:string[]};
const sumeru:WorldArt={image:'/atlas-art/sumeru-v2.png',name:'须弥世界 · 山海意境',description:'二维意境画卷。宝色巨山、山海环带与云空用于探索美术方向；完整空间关系请结合原典和三维地图阅读。',hotspots:[{id:'sumeru',x:62,y:35},{id:'trayastrimsa',x:62,y:11},{id:'seven-ranges',x:37,y:45},{id:'jambudvipa',x:19,y:73},{id:'iron-ring',x:87,y:19}]};
const human:WorldArt={image:'/atlas-art/jambudvipa-v2.png',name:'南赡部洲 · 山河人间',description:'二维意境画卷。古树、石阶、聚落、河谷与雪山为艺术构想，不作南赡部洲全部地理的实测复原。'};
const iron:WorldArt={image:'/atlas-art/iron-ring-v2.png',name:'铁围山 · 层岩幽境',description:'二维意境画卷。以黑岩、关隘、长路与层层云雾构想铁围幽境，画面没有逐物对应经文的主张。'};
export const artGallery:Record<string,WorldArt>={sumeru,jambudvipa:human,'iron-ring':iron,...Object.fromEntries(direction.scenes.map(p=>[p.id,{image:p.image,name:p.name,description:'依据经文意象生成的二维场景画卷，用于逐步修缮三维环境。',canonical:p.canonical,artistic:p.artistic}]))};
export function artForScene(id:string){return id==='world-system'?sumeru:artGallery[id];}
export const worldArt=sumeru;
