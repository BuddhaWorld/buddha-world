import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const registryFile='packages/shared-assets/registry.json',registry=read(registryFile);
const manifestFile='apps/web/public/voices/ceremony/manifest.json',manifest=read(manifestFile);
const files=[manifestFile,'content/ceremony/liturgy.json',...Object.values(manifest.entries).map(e=>'apps/web/public'+e.src),'apps/web/public/voices/ceremony/opening-companion.mp3'];
const plants=['packages/scene-runtime/living-plants.ts','packages/scene-runtime/participation-garden.ts'];
const assets=[{
 id:'participatory-ceremony-voices-v1',version:2,source:'依用户提供的五段真言注音图、常见开经偈和回向偈制作；迎请与参与邀请为本项目撰写。仪轨底声采用预设音色；三条迎请使用作者明确授权的本人音色复刻。另保留单独的合成伴诵供后台与真人原声混合。',
 license:'仪轨文本依所引来源记录；合成声音按语音服务条款使用；作者授权仅用于本人迎请音色，不扩大为玩家录音的复刻许可。当前为本地体验。',creator:'本项目合成与混音',artistic:'用户指定的参会仪轨编排，独立于固定经文；公开的十二段仍为合成音频，迎请注明作者授权音色；作者开经偈原声与伴诵从本机私有合声库提供，撤回后停止提供。不是历史声音复原。',file:manifestFile,files,sha256:Object.fromEntries(files.map(f=>[f,hash(f)])),usedBy:['participatory-ceremony'],promptRecord:'docs/CEREMONY_AUDIO.md',placeholder:false,
},{
 id:'living-assembly-plants-v1',version:2,source:'本项目程序化树干、枝根、独立小叶与弯曲草叶。树皮复用已有故事场景材质，近处会众使用八位专门绘制的普通人物，不复用具名主角。',license:'项目生成几何随项目；复用纹理与人物遵循原登记。',creator:'本项目',artistic:'改善近处轮廓与风动，仍为程序化植物。近处人物为彩绘层，非完整三维人。',file:plants[0],files:plants,sha256:Object.fromEntries(plants.map(f=>[f,hash(f)])),usedBy:['heaven','courtyard'],placeholder:false,
}];
for(const asset of assets){const index=registry.findIndex(a=>a.id===asset.id);if(index<0)registry.push(asset);else registry[index]=asset;}
for(const asset of registry){
 const file='packages/scene-runtime/story-v2.ts';
 if(asset.sha256?.[file]&&asset.sha256[file]!==hash(file)){asset.sha256[file]=hash(file);asset.version++;asset.artistic+=' 参会版更新：故事庭院采用分枝古树、实例化小叶和弯曲草叶。';}
}
fs.writeFileSync(registryFile,JSON.stringify(registry,null,2)+'\n');
console.log('已登记共诵音频、参会植被，并更新故事庭院资产版本。');
