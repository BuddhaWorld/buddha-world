import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const file='packages/shared-assets/registry.json',registry=JSON.parse(readFileSync(file));
const files=['apps/web/public/cast/prerendered/shakyamuni.png','apps/web/public/cast/seated-listeners.png','apps/web/public/textures/lotus-botanical.png','content/art-reference/white-gold-20261213/prompts.json','content/art-reference/white-gold-20261213/shakyamuni-before.png','packages/scene-runtime/seated-audience.ts','packages/scene-runtime/botanical-lotuses.ts','packages/scene-runtime/celestial-palace.ts','packages/scene-runtime/participation-garden.ts','packages/scene-runtime/world.ts','packages/scene-runtime/first-person.ts','packages/dialogue-runtime/presence.ts','apps/web/src/presence.ts','apps/web/src/main.ts','apps/web/src/ceremony.css','scripts/presence-store.mjs','scripts/register-white-gold-assets.mjs','docs/PRERENDERED_ASSEMBLY.json'];
const hashes=Object.fromEntries(files.map(f=>[f,hash(f)]));
for(const entry of registry){let changed=false;for(const f of Object.keys(entry.sha256??{}))if(hashes[f]&&entry.sha256[f]!==hashes[f]){entry.sha256[f]=hashes[f];changed=true;}if(changed)entry.version++;}
const entry={id:'white-gold-seated-assembly-v1',version:1,file:'content/art-reference/white-gold-20261213/prompts.json',files,sha256:hashes,
 source:'2026-12-13 用户要求白金柔和主佛、自然莲花与随机坐姿会众，随后认可本轮二维风格。内置 image_gen 编辑既有主佛并生成两张四格透明图集。原主佛备份和完整提示词均保留。',
 license:'生成素材依 OpenAI 服务条款用于当前本地项目；原主佛参考沿用既有来源与许可说明。代码由项目制作。',creator:'OpenAI 内置图像生成；项目本地场景与交互制作',
 artistic:'主佛1254×1254，两张图集均2172×724，保持原始透明度。每次入席随机1–10位陪伴，四种坐姿背影复用；每位有独立三维蒲团或莲台。天宫最多显示63位，故事空间最多20位，超过仍计实际在线人数。此为艺术陪伴与局部呈现，非真实人物外貌；二维图没有完整侧背三维体积。',usedBy:['dizang-jing','heaven'],placeholder:false};
const index=registry.findIndex(a=>a.id===entry.id);if(index<0)registry.push(entry);else{entry.version=registry[index].version;registry[index]=entry;}
writeFileSync(file,JSON.stringify(registry,null,2)+'\n');console.log('白金主佛、花卉和坐姿会众的来源与相关哈希已登记。');
