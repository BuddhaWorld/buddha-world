import raw from '../../content/world-atlas/catalog.json';
export type AtlasScene = typeof raw.scenes[number];
export const catalog = raw;
export const sceneById = new Map(raw.scenes.map(s=>[s.id,s]));
export const evidenceById = new Map(raw.evidence.map(s=>[s.id,s]));
export const sourceById = new Map(raw.sources.map(s=>[s.id,s]));
export const groupColors:Record<string,string>={'须弥山海':'#d9b676','人间道场':'#89bda5','欲界诸天':'#e8bf79','色界诸天':'#bdb2e4','无色界':'#adbedb','幽冥诸趣':'#df8b74','十方佛国':'#9cd6d0','华严游历':'#b4c798','譬喻之境':'#8eaec5'};
export const featured=['sumeru','trayastrimsa','jetavana','sukhavati','vulture-peak','iron-ring','karma-ocean','tushita','vaidurya','huazang','potalaka','suffering-sea'];
export function searchScenes(query:string,group='全部诸境'){
 const q=query.trim().toLocaleLowerCase();return catalog.scenes.filter(s=>(group==='全部诸境'||s.group===group)&&(!q||[s.name,...s.aliases,s.description,...s.assemblies.map(a=>a.title)].join(' ').toLocaleLowerCase().includes(q)));
}
