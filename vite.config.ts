import { defineConfig } from 'vite';
import {runtimeAssetsPlugin,runtimeAssetCompatibilityPlugin} from './scripts/runtime-assets-plugin.mjs';
import {localChoirPlugin} from './scripts/choir-plugin.mjs';
export default defineConfig(({mode})=>{
 const input:Record<string,string>=mode==='studies'?{buddha:new URL('./apps/web/buddha-study.html',import.meta.url).pathname,characters:new URL('./apps/web/character-study.html',import.meta.url).pathname}:{choir:new URL('./apps/web/choir-admin.html',import.meta.url).pathname,index:new URL('./apps/web/index.html',import.meta.url).pathname};
 return {
 root:'apps/web',base:'./',publicDir:mode==='studies'?'../../archive/character-studies/public':'public',
 plugins:[runtimeAssetsPlugin(),runtimeAssetCompatibilityPlugin(),localChoirPlugin(),{name:'voice-assets-without-page-reset',hotUpdate({file}){
  // Keep Vite's public-file index current while narration is generated.
  // Voice manifests refresh inside the player; publishing a clip must not reset reading.
  if(file.includes('/public/voices/'))return [];
 }}],
 build:{copyPublicDir:false,rollupOptions:{input},outDir:mode==='studies'?'../../dist-studies':'../../dist',emptyOutDir:true,chunkSizeWarningLimit:850},
 server:{fs:{allow:['../..'],deny:['**/*.{crt,pem}','**/.env*','**/.git/**','**/.local-data/**']},watch:{ignored:['**/public/hells/**','**/work/**','**/.local-data/**']}},
};});
