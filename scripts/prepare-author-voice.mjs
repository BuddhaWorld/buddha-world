import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {uploadMiniMax,postMiniMax} from './minimax-direct.mjs';
import {inspectWave} from './choir-store.mjs';
import {validId} from './choir-library.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),id=process.argv[2];
if(!validId(id)||!process.argv.includes('--own-voice'))throw Error('请指定本人录音编号，并明确 --own-voice 授权本人的迎请音色复刻。其他玩家的合声授权不包含复刻。');
const dir=path.join(root,'.local-data/author-voice'),profileFile=path.join(dir,'profile.json');fs.mkdirSync(dir,{recursive:true,mode:0o700});
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const save=value=>{fs.writeFileSync(profileFile+'.tmp',JSON.stringify(value,null,2)+'\n',{mode:0o600});fs.renameSync(profileFile+'.tmp',profileFile);};
const recording=path.join(root,'.local-data/choir',id+'.wav'),meta=read(path.join(root,'.local-data/choir',id+'.json')),info=inspectWave(fs.readFileSync(recording));
if(meta.status==='withdrawn'||info.durationMs<10000)throw Error('本人参考录音必须未撤回且至少十秒。');
let profile=fs.existsSync(profileFile)?read(profileFile):null;
if(profile&&profile.referenceSha256!==info.sha256)throw Error('已有另一份作者音色，请先核对，避免重复创建和计费。');
if(['cloned','active'].includes(profile?.status)){console.log('作者参考音色已就绪，复用现有音色。');process.exit(0);}
if(['uploading','cloning','unknown'].includes(profile?.status))throw Error('上次音色请求结果未确认，请核对后再继续，暂不重复请求。');
const spent=['work/buddha-voice/ledger.json','work/ceremony-audio/ledger.json'].flatMap(p=>read(path.join(root,p))).reduce((n,x)=>n+(x.costEstimateCny??0),0);
if(spent+10.02>55)throw Error('本次作者音色预计超过现有五十五元总预算，尚未发送录音。');
const env=Object.fromEntries(fs.readFileSync(path.join(root,'.env.local'),'utf8').split(/\r?\n/).filter(l=>l.includes('=')&&!l.trim().startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim().replace(/^['"]|['"]$/g,'')]));
if(!env.MINIMAX_API_KEY||!env.MINIMAX_DIRECT_INTERFACE)throw Error('缺少现有语音服务配置。');
profile??={version:1,voiceId:'BuddhaAuthor'+info.sha256.slice(0,20),referenceId:id,referenceSha256:info.sha256,consent:'作者在本聊天明确要求迎请使用本人声线；开经偈使用本人原声与一条合成伴诵。此授权不适用于其他玩家录音。',consentedAt:new Date().toISOString(),activationEstimateCny:9.9,status:'new'};
try{
 if(!profile.fileId){profile.status='uploading';save(profile);const result=await uploadMiniMax(recording,env.MINIMAX_API_KEY,env.MINIMAX_DIRECT_INTERFACE);if(result.base_resp?.status_code!==0)throw Error('上传参考录音未完成，状态 '+result.base_resp?.status_code);profile.fileId=String(result.file.file_id);profile.status='uploaded';save(profile);}
 profile.status='cloning';save(profile);
 const result=await postMiniMax('/v1/voice_clone',{file_id:profile.fileId,voice_id:profile.voiceId,need_noise_reduction:true,need_volume_normalization:true,aigc_watermark:true},env.MINIMAX_API_KEY,env.MINIMAX_DIRECT_INTERFACE);
 if(result.base_resp?.status_code!==0){profile.status='failed';profile.providerCode=result.base_resp?.status_code;save(profile);throw Error('作者音色未完成，语音服务状态 '+profile.providerCode);}
 profile.status='cloned';profile.createdAt=new Date().toISOString();save(profile);console.log('作者音色参考已建立；首次正式合成预计计入九点九元音色费用。');
}catch(error){if(['uploading','cloning'].includes(profile.status)){profile.status='unknown';save(profile);}throw error;}
