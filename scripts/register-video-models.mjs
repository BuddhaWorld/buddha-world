import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const registryPath='packages/shared-assets/registry.json';
const registry=JSON.parse(readFileSync(registryPath,'utf8'));
const roles=['ksitigarbha','shakyamuni','manjushri','guanyin','ksitigarbha-crowned','virudhaka'];
const files=['apps/web/character-study.html','apps/web/src/character-study.ts','apps/web/src/character-study.css','content/art-reference/video-character-manifest.json','docs/VIDEO_CHARACTER_MODELS.json',...roles.map(role=>`archive/character-studies/public/models/video-cast/${role}-reviewed.glb`),...roles.flatMap(role=>['source','detail'].map(kind=>`archive/character-studies/public/models/video-cast/reference-faces/${role}-${kind}.png`))];
const entry={id:'video-reference-character-models-v1',version:3,source:'用户提供的两段视频与青蓝地藏图片；服务生成网格与本地修整试验，后续补充用户认可的二维面容供对照。',license:'用户提供参考用于本地项目；参考素材未声明额外授权。生成结果依相应服务条款使用。',creator:'OpenAI 图像生成；fal 上的 Hunyuan3D 3.1 与 Rodin 2.5；本地 Blender 试制',artistic:'历史试制：用户明确不认可侧面和五官网格质量，现已停止。观察页保留用于回溯，模型未接入主法会；未交付为认可的三维成品。已确认面容仅是二维目标，不能说明这些网格达到目标。',file:'apps/web/character-study.html',files,usedBy:['character-study'],promptRecord:'docs/VIDEO_CHARACTER_MODELS.json',placeholder:false,sha256:Object.fromEntries(files.map(file=>[file,createHash('sha256').update(readFileSync(file)).digest('hex')]))};
const i=registry.findIndex(a=>a.id===entry.id);if(i<0)registry.push(entry);else registry[i]=entry;
writeFileSync(registryPath,JSON.stringify(registry,null,2)+'\n');console.log(`登记 ${roles.length} 个已停止的人物模型试验及历史观察页。`);
